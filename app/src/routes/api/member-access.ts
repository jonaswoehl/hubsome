import type { API, HTTPMethod, HTTPRequest, HTTPResponse, Me, ResourceUUID } from "@src/types/index.js";
import type { NextFunction } from "express";

import express from "express";
import bodyParser from "body-parser";
import crypto from "crypto";

import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import shared from "@src/scripts/shared/index.js";
import { isMemberExportAllowed } from "@src/scripts/hook/member/export.js";
import { StatusError, toStatus } from "@src/scripts/shared/status.js";
import { runWithDeferredRebuild } from "@src/scripts/core/cache/session.js";
import { getExecutionTime, sendJson } from "@src/routes/api/shared.js";
import { createMemberAccessContext, evaluateAction, type MemberAccessContext } from "@src/scripts/member-access/evaluate.js";
import { getMemberAccess, getMemberAccessResources, isCustomResource, isFieldAllowed, isMemberAccessResource, isMemberAccessWritable } from "@src/scripts/member-access/rules.js";
import { getChangedKeys } from "@src/scripts/member-access/enforce.js";
import { routeApiOnly } from "@src/routes/api/shared.js";
import { getMediaTimeByItem, getReferencedUuids, getRelationFields, isKeyWritable, toMemberItem, toRelationUuids } from "@src/scripts/member-access/item.js";
import { runMemberAccessValidator, runMemberAccessValidatorDelete } from "@src/scripts/member-access/validator.js";
import { matchApiCustomEndpoint } from "@src/scripts/theme/active.js";
import * as config from "@src/config.js";
import { assertApiResourceAccess, filterApiReachable, isApiReachable, toApiItem } from "@src/scripts/api/guard.js";
import type { ApiNativeAction } from "@src/scripts/api/native.js";

const router = express.Router();

/** a resource the member api answers - one with rules, unless its path belongs to api keys only (`routeApiOnly`) */
export function isMemberApiResource(resource: string): boolean {
    return isMemberAccessResource(resource) && !routeApiOnly.includes(resource);
}

/**
 * the resource api for member tokens - every route evaluates the member access rules of the resource
 * for the member of the token: what they read, create, change and delete, which fields, and
 * that every relation they write points at something they may read. answers in the envelope of the api, errors with
 * a status of 4xx and a `code`
 *
 * an api key acting for a member (`res.locals.api_member`, see `getApiMember`) is signed in
 * as that member like a member token - and of what the member may, it gets only what the key is allowed as well: the
 * resource switched on with the permission of the action, the items within its entity scope and filter query, the
 * fields after its property settings
 */

function getMe(res: HTTPResponse): Me {
    const member = res.locals.member_access;
    if (!member) {
        throw new StatusError(401, "no_member_token", "a member token is required");
    }
    return { 
        resource: member.resource, 
        uuid: member.uuid 
    };
}

/** 
 * the api key of a request that acts for a member - null for a member token 
 */
function getKey(res: HTTPResponse): API | null {
    return res.locals.api_member ? res.locals.session.api ?? null : null;
}

/** 
 * whether the key may run the action on the resource 
 */
function isKeyAllowed(key: API, resource: string, action: ApiNativeAction): boolean {
    try {
        assertApiResourceAccess(key, resource, action);
        return true;
    } catch (error) {
        return false;
    }
}

/** 
 * whether an item is within the reach of the key - always for a member token 
 */
function isKeyReachable(key: API | null, resource: string, item: Record<string, unknown>): boolean {
    return !key || isApiReachable(key, resource, item);
}

/** 
 * an item as the key may get it, after its property settings - as it is for a member token 
 */
function toKeyItem(key: API | null, resource: string, item: unknown): unknown {
    return key ? toApiItem(key, resource, item) : item;
}

/**
 * the hook a resource of hubsome is created or deleted with (`article/create`, `tag/delete`, …) - as the api route of
 * a key does. a custom resource goes through `shared/*`
 */
function getNativeHook(resource: string, action: "create" | "delete"): (...args: unknown[]) => Promise<unknown> {
    const found = (hook as unknown as Record<string, ((...args: unknown[]) => Promise<unknown>) | undefined>)[`${resource}/${action}`];
    if (!found) {
        throw new StatusError(405, "action_not_offered", `${resource} can not be ${action === "create" ? "created" : "deleted"} by a member`);
    }
    return found;
}

/** 
 * the action of a method on a resource of the member api 
 */
const actionByMethod: Record<string, ApiNativeAction> = { 
    GET: "read", 
    POST: "create", 
    PATCH: "update", 
    DELETE: "delete" 
};

function send(res: HTTPResponse, status: number, data: unknown): HTTPResponse {
    return sendJson(res, status, { 
        status: "success", 
        time: getExecutionTime(res.locals.execution_start ?? performance.now()), 
        data 
    });
}

/**
 * 
 */
function sendError(res: HTTPResponse, error: unknown): HTTPResponse {
    const known = toStatus(error);
    if (known.code >= 500) {
        console.trace(error);
    }
    return sendJson(res, known.code, {
        status: "error",
        time: getExecutionTime(res.locals.execution_start ?? performance.now()),
        error: known.message,
        code: known.reason,
        ...(known.data !== undefined ? { data: known.data } : {})
    });
}

/** 
 * the fields of a write a member may send - anything else is refused
 */
function assertWritable(resource: string, data: Record<string, unknown>, action: "create" | "update", current?: Record<string, unknown>): void {
    // a change checks what it changes - a field the member may not change can be sent as it is
    const checked = current ? new Set(getChangedKeys(resource, current, data)) : null;
    for (const key of Object.keys(data)) {
        if (key === "uuid") {
            continue;
        }
        if (checked && !checked.has(key)) {
            continue;
        }
        if (!isKeyWritable(resource, key, action)) {
            throw new StatusError(422, "field_not_writable", `the field ${key} of ${resource} can not be written`);
        }
    }
}

/** 
 * every relation of a write points at something the member may read 
 */
function assertReferencesVisible(resource: string, data: Record<string, unknown>, context: MemberAccessContext): void {
    for (const [ code, field ] of getRelationFields(resource)) {
        if (!(code in data)) {
            continue;
        }
        for (const uuid of getReferencedUuids(data[code])) {
            const target = core.cache.core.findResourceByKey<Record<string, unknown>>(field.source_resource, "uuid", uuid);
            if (!target || !evaluateAction(field.source_resource, "read", target, context)) {
                throw new StatusError(422, "reference_not_visible", `${resource}.${code} points at an item that does not exist or can not be read`);
            }
        }
    }
}

/** 
 * refuses a change of an item that was changed since the client last saw it 
 */
function assertUnmodified(item: Record<string, unknown>, since: unknown, resource: string, rule: ReturnType<typeof getMemberAccess>["rule"]): void {
    if (typeof since !== "string" || !since) {
        return;
    }
    const sinceTime = new Date(since).getTime();
    const changed = new Date(String(item.updated_at ?? item.created_at ?? 0)).getTime();
    if (Number.isFinite(sinceTime) && changed > sinceTime) {
        throw new StatusError(409, "modified", "the item was changed meanwhile", { 
            current: toMemberItem(resource, item, rule) 
        });
    }
}

/**
 * 
 */
async function list(resource: string, me: Me, query: Record<string, unknown>, key: API | null) {
    const context = createMemberAccessContext(me);
    const { rule } = getMemberAccess(resource);
    if (!rule?.read) {
        throw new StatusError(403, "not_readable", `${resource} can not be read with a member token`);
    }
    let items = (core.cache.core.get<Record<string, unknown>>(resource) ?? []).filter(item => evaluateAction(resource, "read", item, context));
    if (key) {
        items = filterApiReachable(key, resource, items);
    }
    if (typeof query.updated_since === "string") {
        const since = new Date(query.updated_since).getTime();
        items = items.filter(item => new Date(String(item.updated_at ?? item.created_at ?? 0)).getTime() >= since);
    }
    if (query.include !== "data") {
        return items.map(item => item.uuid);
    }
    const offset = Math.max(0, Number(query.offset ?? 0) || 0);
    const limit = Math.min(1000, Math.max(1, Number(query.limit ?? 500) || 500));
    return {
        items: items.slice(offset, offset + limit).map(item => toKeyItem(key, resource, toMemberItem(resource, item, rule))),
        total: items.length,
        more: offset + limit < items.length
    };
}

/**
 * 
 */
function read(resource: string, uuid: string, me: Me, key: API | null) {
    const item = core.cache.core.findResourceByKey<Record<string, unknown>>(resource, "uuid", uuid);
    const context = createMemberAccessContext(me);
    if (!item || !evaluateAction(resource, "read", item, context) || !isKeyReachable(key, resource, item)) {
        throw new StatusError(404, "not_found", `${resource} ${uuid} not found`);
    }
    return toKeyItem(key, resource, toMemberItem(resource, item, getMemberAccess(resource).rule));
}

/**
 * 
 */
async function create(resource: string, body: Record<string, unknown>, me: Me, key: API | null) {
    if (!isMemberAccessWritable(resource, "create")) {
        throw new StatusError(403, "not_creatable", `${resource} can not be created with a member token`);
    }
    const uuid = body.uuid === undefined ? crypto.randomUUID() : body.uuid;
    if (!shared.uuid.verify(uuid)) {
        throw new StatusError(422, "invalid_uuid", "uuid must be a uuid");
    }
    const context = createMemberAccessContext(me);
    const { rule } = getMemberAccess(resource);
    // sent again, e.g. by the outbox of an app after a dropped connection - answered with what exists
    const existing = core.cache.core.findResourceByKey<Record<string, unknown>>(resource, "uuid", uuid);
    if (existing) {
        if (!evaluateAction(resource, "read", existing, context) || !isKeyReachable(key, resource, existing)) {
            throw new StatusError(409, "uuid_taken", "an item with this uuid exists");
        }
        return toKeyItem(key, resource, toMemberItem(resource, existing, rule));
    }
    const data = { ...body, uuid };
    assertWritable(resource, data, "create");
    if (!evaluateAction(resource, "create", data, context)) {
        throw new StatusError(403, "not_allowed", `this ${resource} can not be created`);
    }
    assertReferencesVisible(resource, data, context);
    const validated = await runMemberAccessValidator(resource, "create", me, null, data);
    const created = isCustomResource(resource)
        ? await hook["shared/create"]({ 
            published: true, 
            ...validated, 
            uuid, 
            created_by: me.uuid 
        }, resource)
        : await getNativeHook(resource, "create")({ ...validated, uuid, created_by: me.uuid });
    return toKeyItem(key, resource, toMemberItem(resource, created as unknown as Record<string, unknown>, rule));
}

/**
 * 
 */
async function update(resource: string, uuid: string, body: Record<string, unknown>, me: Me, key: API | null, unmodifiedSince?: unknown) {
    if (!isMemberAccessWritable(resource, "update")) {
        throw new StatusError(403, "not_writable", `${resource} can not be changed with a member token`);
    }
    const item = core.cache.core.findResourceByKey<Record<string, unknown>>(resource, "uuid", uuid);
    const context = createMemberAccessContext(me);
    if (!item || !evaluateAction(resource, "read", item, context) || !isKeyReachable(key, resource, item)) {
        throw new StatusError(404, "not_found", `${resource} ${uuid} not found`);
    }
    const { rule } = getMemberAccess(resource);
    assertUnmodified(item, unmodifiedSince, resource, rule);
    const { uuid: _uuid, ...patch } = body;
    assertWritable(resource, patch, "update", item);
    if (!evaluateAction(resource, "update", item, context)) {
        throw new StatusError(403, "not_allowed", `this ${resource} can not be changed`);
    }
    // as it would be afterwards - nobody moves an item to where they could not change it
    if (!evaluateAction(resource, "update", { ...toRelationUuids(resource, item), ...patch }, context)) {
        throw new StatusError(403, "not_allowed", `this ${resource} can not be changed like that`);
    }
    assertReferencesVisible(resource, patch, context);
    const validated = await runMemberAccessValidator(resource, "update", me, item, patch);
    const updated = await hook["shared/patch"](uuid, resource, validated, { updated_by: me.uuid });
    return toKeyItem(key, resource, toMemberItem(resource, updated as unknown as Record<string, unknown>, rule));
}

/**
 * 
 */
async function remove(resource: string, uuid: string, me: Me, key: API | null, unmodifiedSince?: unknown) {
    if (!isMemberAccessWritable(resource, "delete")) {
        throw new StatusError(403, "not_deletable", `${resource} can not be deleted with a member token`);
    }
    const item = core.cache.core.findResourceByKey<Record<string, unknown>>(resource, "uuid", uuid);
    const context = createMemberAccessContext(me);
    if (!item || !evaluateAction(resource, "read", item, context) || !isKeyReachable(key, resource, item)) {
        throw new StatusError(404, "not_found", `${resource} ${uuid} not found`);
    }
    assertUnmodified(item, unmodifiedSince, resource, getMemberAccess(resource).rule);
    if (!evaluateAction(resource, "delete", item, context)) {
        throw new StatusError(403, "not_allowed", `this ${resource} can not be deleted`);
    }
    await runMemberAccessValidatorDelete(resource, me, item);
    if (isCustomResource(resource)) {
        await hook["shared/delete"](uuid, resource, { event: { created_by: me.uuid } });
    } else {
        await getNativeHook(resource, "delete")(uuid);
    }
    return null;
}

/** 
 what changed since the cursor, among everything the member may read, with count and hash of the uuids per resource 
 */
function changes(me: Me, query: Record<string, unknown>, key: API | null) {
    const now = new Date().toISOString();
    const since = typeof query.since === "string" && query.since ? new Date(query.since).getTime() : null;
    const requested = typeof query.resources === "string" && query.resources
        ? query.resources.split(",").map(item => item.trim()).filter(Boolean)
        : Array.isArray(query.resources) ? query.resources.map(String) : null;
    const resourceAll = requested ?? getMemberAccessResources().filter(isMemberApiResource);
    const context = createMemberAccessContext(me);
    const changed: { resource: string; uuid: unknown; updated_at: unknown; data: Record<string, unknown> }[] = [];
    const present: Record<string, { count: number; hash: string }> = {};
    for (const resource of resourceAll) {
        if (!isMemberApiResource(resource)) {
            continue;
        }
        const { rule } = getMemberAccess(resource);
        if (!rule?.read || (key && !isKeyAllowed(key, resource, "read"))) {
            continue;
        }
        let readable = (core.cache.core.get<Record<string, unknown>>(resource) ?? []).filter(item => evaluateAction(resource, "read", item, context));
        if (key) {
            readable = filterApiReachable(key, resource, readable);
        }
        const uuids = readable.map(item => String(item.uuid)).sort();
        present[resource] = {
            count: uuids.length,
            hash: crypto.createHash("sha256").update(uuids.join("\n")).digest("hex")
        };
        // a new image changes the media of an item, not the item - it counts as a change all the same
        const mediaTime = since !== null ? getMediaTimeByItem(resource) : null;
        for (const item of readable) {
            const time = new Date(String(item.updated_at ?? item.created_at ?? "")).getTime();
            const changedAt = Math.max(Number.isFinite(time) ? time : 0, mediaTime?.get(String(item.uuid)) ?? 0);
            if (since !== null && changedAt < since) {
                continue;
            }
            changed.push({ resource, uuid: item.uuid, updated_at: item.updated_at ?? item.created_at ?? null, data: toKeyItem(key, resource, toMemberItem(resource, item, rule)) as Record<string, unknown> });
        }
    }
    const offset = Math.max(0, Number(query.offset ?? 0) || 0);
    const limit = Math.min(2000, Math.max(1, Number(query.limit ?? 1000) || 1000));
    const more = offset + limit < changed.length;
    return {
        // the next request starts here - an item changed in the same moment comes once more, which does no harm
        cursor: now,
        more,
        next_offset: more ? offset + limit : null,
        changes: changed.slice(offset, offset + limit),
        present
    };
}

/** 
 * one operation of a path below /api, for the routes and the batch alike - null when the path is no resource 
 */
async function dispatch(method: string, path: string, body: Record<string, unknown>, query: Record<string, unknown>, me: Me, key: API | null, unmodifiedSince?: unknown): Promise<{ handled: boolean; status: number; data: unknown }> {
    const [resource, uuid, ...rest] = path.split("/").filter(Boolean);
    if (resource === "changes" && method === "GET" && !uuid) {
        return { handled: true, status: 200, data: changes(me, query, key) };
    }
    if (!resource || !isMemberApiResource(resource) || rest.length > 0 || (uuid !== undefined && !shared.uuid.verify(uuid))) {
        return { handled: false, status: 404, data: null };
    }
    const action = actionByMethod[method];
    if (key && action) {
        assertApiResourceAccess(key, resource, action);
    }
    switch (`${method} ${uuid ? "item" : "list"}`) {
        case "GET list":
            return { handled: true, status: 200, data: await list(resource, me, query, key) };
        case "POST list":
            return { handled: true, status: 201, data: await create(resource, body, me, key) };
        case "GET item":
            return { handled: true, status: 200, data: read(resource, uuid!, me, key) };
        case "PATCH item":
            return { handled: true, status: 200, data: await update(resource, uuid!, body, me, key, unmodifiedSince) };
        case "DELETE item":
            return { handled: true, status: 200, data: await remove(resource, uuid!, me, key, unmodifiedSince) };
    }
    throw new StatusError(405, "method_not_allowed", `${method} is not answered for /${resource}${uuid ? "/<uuid>" : ""}`);
}

router.use(function (req: HTTPRequest, res: HTTPResponse, next: NextFunction) {
    // only for member tokens and api keys acting for a member - other api keys keep their own routes
    if (!res.locals.member_access) {
        next("router");
        return;
    }
    next();
});

router.post("/batch", bodyParser.json({ limit: config.app.body_limit }), async (req: HTTPRequest<{}, {}, { operations?: unknown }>, res: HTTPResponse) => {
    try {
        const me = getMe(res);
        const key = getKey(res);
        const operations = Array.isArray(req.body?.operations) ? req.body.operations : null;
        if (!operations || operations.length > 500) {
            throw new StatusError(422, "invalid_batch", "operations is a list of at most 500");
        }
        const member = res.locals.member_access!;
        const results = await runWithDeferredRebuild(async () => {
            const done: unknown[] = [];
            for (const operation of operations as Record<string, unknown>[]) {
                const id = operation?.id ?? null;
                const method = String(operation?.method ?? "").toUpperCase();
                const path = String(operation?.path ?? "");
                const body = (operation?.body && typeof operation.body === "object" ? operation.body : {}) as Record<string, unknown>;
                try {
                    const result = await dispatch(method, path, body, {}, me, key, operation?.if_unmodified_since);
                    if (result.handled) {
                        done.push({ id, status: result.status, data: result.data });
                        continue;
                    }
                    // an action of an extension, e.g. /project/<uuid>/duplicate - answered as the member, for a key acting for
                    // a member within the rights of the key as well
                    if (matchApiCustomEndpoint(method.toLowerCase() as HTTPMethod, path)) {
                        const data = await hook["api/route/registered"](key, member.session_key, path, body, method.toLowerCase() as HTTPMethod, true, true);
                        done.push({ id, status: 200, data });
                        continue;
                    }
                    done.push({ id, status: 404, error: `no endpoint ${method} ${path}`, code: "not_found" });
                } catch (error) {
                    // a delete of what is gone already is done - the outbox may send it twice
                    if (error instanceof StatusError && error.code === 404 && method === "DELETE") {
                        done.push({ id, status: 200, data: null });
                        continue;
                    }
                    const known = toStatus(error);
                    if (known.code >= 500) {
                        console.trace(error);
                    }
                    done.push({
                        id,
                        status: known.code,
                        error: known.message,
                        code: known.reason,
                        ...(known.data !== undefined ? { data: known.data } : {})
                    });
                }
            }
            return done;
        });
        return send(res, 200, { results });
    } catch (error) {
        return sendError(res, error);
    }
});

/** 
 * the signed-in devices of the member - their member tokens 
 */
router.get("/member/:uuid/device", (req: HTTPRequest<{ uuid: string }>, res: HTTPResponse) => {
    try {
        const me = getMe(res);
        if (req.params.uuid !== me.uuid) {
            throw new StatusError(404, "not_found", "member not found");
        }
        const device = hook["token/access/get-by-resource"](me.uuid, me.resource).map(token => ({
            uuid: token.uuid,
            name: token.name,
            hint: token.hint,
            created_at: token.created_at,
            last_used_at: token.last_used_at ?? null,
            current: token.uuid === res.locals.member_access?.token_uuid
        }));
        return send(res, 200, device);
    } catch (error) {
        return sendError(res, error);
    }
});

router.delete("/member/:uuid/device/:token", async (req: HTTPRequest<{ uuid: string; token: string }>, res: HTTPResponse) => {
    try {
        const me = getMe(res);
        const own = req.params.uuid === me.uuid && hook["token/access/get-by-resource"](me.uuid, me.resource).some(token => token.uuid === req.params.token);
        if (!own) {
            throw new StatusError(404, "not_found", "device not found");
        }
        await hook["token/delete"](req.params.token);
        return send(res, 200, null);
    } catch (error) {
        return sendError(res, error);
    }
});

/**
 * everything the instance keeps of the member (hook `member/export`), only with a member token and a few times per hour
 */
router.get("/member/:uuid/export", async (req: HTTPRequest<{ uuid: string }>, res: HTTPResponse) => {
    try {
        const me = getMe(res);
        if (getKey(res)) {
            throw new StatusError(403, "member_token_required", "the data of an account is exported with a member token only");
        }
        if (req.params.uuid !== me.uuid) {
            throw new StatusError(404, "not_found", "member not found");
        }
        if (!isMemberExportAllowed(me.uuid)) {
            throw new StatusError(429, "too_many_requests", "the data was exported several times already, try again later");
        }
        return send(res, 200, await hook["member/export"](me.uuid, me.resource));
    } catch (error) {
        return sendError(res, error);
    }
});

/**
 * the member deletes their own account with everything that belongs to it
 * only with a member token, not with an api key acting for the member and only with `confirm: "delete"` in the body or the query, so a stray `DELETE` deletes nothing. the token of the
 * request ends with it
 */
router.delete("/member/:uuid", bodyParser.json({ limit: config.app.body_limit }), async (req: HTTPRequest<{ uuid: string }, {}, Record<string, unknown>>, res: HTTPResponse) => {
    try {
        const me = getMe(res);
        if (getKey(res)) {
            throw new StatusError(403, "member_token_required", "an account is deleted with a member token only");
        }
        if (req.params.uuid !== me.uuid) {
            throw new StatusError(404, "not_found", "member not found");
        }
        const confirm = (req.body && typeof req.body === "object" ? req.body.confirm : undefined) ?? req.query.confirm;
        if (confirm !== "delete") {
            throw new StatusError(422, "confirmation_missing", "the deletion of the account was not confirmed");
        }
        const requested = typeof req.query.locale === "string" ? req.query.locale : String(req.headers["accept-language"] ?? "").split(/[,;-]/)[0];
        await hook["member/delete"](me.uuid, me.resource, { issuer: me.uuid, by: "self", locale: requested || null });
        return send(res, 200, null);
    } catch (error) {
        return sendError(res, error);
    }
});

/** an image of an item: the title image (`avatar`) or one of a `multi_media` field - the body is the image itself */
router.post(
    "/:resource/:uuid/media/:type",
    express.raw({ type: ["image/jpeg", "image/png", "image/webp"], limit: config.app.body_limit }),
    async (req: HTTPRequest<{ resource: string; uuid: string; type: string }>, res: HTTPResponse, next: NextFunction) => {
        const { resource, uuid, type } = req.params;
        if (!isMemberApiResource(resource) || !shared.uuid.verify(uuid)) {
            return next();
        }
        try {
            const me = getMe(res);
            const key = getKey(res);
            if (key) {
                assertApiResourceAccess(key, resource, "update");
            }
            const item = core.cache.core.findResourceByKey<Record<string, unknown>>(resource, "uuid", uuid);
            const context = createMemberAccessContext(me);
            if (!item || !evaluateAction(resource, "read", item, context) || !isKeyReachable(key, resource, item)) {
                throw new StatusError(404, "not_found", `${resource} ${uuid} not found`);
            }
            if (!evaluateAction(resource, "update", item, context)) {
                throw new StatusError(403, "not_allowed", `the images of this ${resource} can not be changed`);
            }
            const extension = { 
                "image/jpeg": "jpg", 
                "image/png": "png", 
                "image/webp": "webp" 
            }[String(req.headers["content-type"]).split(";")[0]!.trim()];
            if (!extension || !Buffer.isBuffer(req.body) || req.body.length === 0) {
                throw new StatusError(415, "invalid_image", "send the image as image/jpeg, image/png or image/webp");
            }
            const field = (core.cache.core.get<{ resource: string; code: string; type: string }>("field") ?? [])
                .find(entry => entry.resource === resource && entry.code === type);
            if (field?.type === "multi_media") {
                if (!isFieldAllowed(resource, getMemberAccess(resource).rule, type, "update")) {
                    throw new StatusError(422, "field_not_writable", `the field ${type} of ${resource} can not be written`);
                }
                await hook["field/multi-media/create"](req.body, { resource, resource_uuid: uuid, code: type, extension, created_by: me.uuid });
            } else if (type === "avatar") {
                await hook["file/media/delete-for-resource"](resource, uuid, "avatar", { event: false });
                await hook["file/media/create-file"](req.body, { resource, uuid, type: "avatar", extension, created_by: me.uuid });
            } else {
                throw new StatusError(404, "not_found", `${resource} has no images of the type ${type}`);
            }
            return send(res, 200, read(resource, uuid, me, key));
        } catch (error) {
            return sendError(res, error);
        }
    }
);

/** 
 * removes an image of an item - the title image, or one image of a `multi_media` field by its name 
 */
router.delete("/:resource/:uuid/media/:type{/:name}", async (req: HTTPRequest<{ resource: string; uuid: string; type: string; name?: string }>, res: HTTPResponse, next: NextFunction) => {
    const { resource, uuid, type, name } = req.params;
    if (!isMemberApiResource(resource) || !shared.uuid.verify(uuid)) {
        return next();
    }
    try {
        const me = getMe(res);
        const key = getKey(res);
        if (key) {
            assertApiResourceAccess(key, resource, "update");
        }
        const item = core.cache.core.findResourceByKey<Record<string, unknown>>(resource, "uuid", uuid);
        const context = createMemberAccessContext(me);
        if (!item || !evaluateAction(resource, "read", item, context) || !isKeyReachable(key, resource, item)) {
            throw new StatusError(404, "not_found", `${resource} ${uuid} not found`);
        }
        if (!evaluateAction(resource, "update", item, context)) {
            throw new StatusError(403, "not_allowed", `the images of this ${resource} can not be changed`);
        }
        if (type === "avatar") {
            await hook["file/media/delete-for-resource"](resource, uuid, "avatar", { event: false });
        } else if (name) {
            await hook["field/multi-media/delete"](resource, uuid, type, name);
        } else {
            throw new StatusError(422, "missing_name", "name the image to remove");
        }
        return send(res, 200, read(resource, uuid, me, key));
    } catch (error) {
        return sendError(res, error);
    }
});

router.use(
    bodyParser.json({ limit: config.app.body_limit }),
    async (req: HTTPRequest, res: HTTPResponse, next: NextFunction) => {
        try {
            const me = getMe(res);
            const result = await dispatch(
                req.method,
                req.path,
                (req.body && typeof req.body === "object" ? req.body : {}) as Record<string, unknown>,
                req.query as Record<string, unknown>,
                me,
                getKey(res),
                req.headers["if-unmodified-since"]
            );
            if (!result.handled) {
                return next();
            }
            return send(res, result.status, result.data);
        } catch (error) {
            return sendError(res, error);
        }
    }
);

export default router;

/**
 * what the routes above do with an item, for a member and, acting for them, an api key - the mcp server answers a key
 * acting for a member with the same (see routes/mcp)
 */
export const memberApi = { list, read, create, update, remove };

export type { ResourceUUID };
