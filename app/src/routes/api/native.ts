import type { API, APIUpdate, HTTPRequest, HTTPResponse, ResourceUUID } from "@src/types/index.js";
import type { NextFunction } from "express";

import express from "express";
import bodyParser from "body-parser";

import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import shared from "@src/scripts/shared/index.js";
import { removeCircularReferences } from "@src/scripts/shared/filter.js";
import { StatusError } from "@src/scripts/shared/status.js";
import { InitConfig, mergeAllResourcesDefault } from "@src/scripts/database/api/data.js";
import { getApiNativeResource, getApiNativeResourceDefault, type ApiNativeAction, type ApiNativeResource } from "@src/scripts/api/native.js";
import {
    assertApiNativeAccess,
    assertApiTarget,
    assertApiWithin,
    filterApiReachable,
    getApiScope,
    stripSecret,
    toApiItem,
    assertApiFieldWritable,
    toUserCreate,
    toUserUpdate,
    assertMemberEmailKept,
    toWritable
} from "@src/scripts/api/guard.js";
import { extendExtensionData, sendError, sendResponse, toRequestOfVersion } from "./shared.js";
import * as config from "@src/config.js";

/**
 * the resources of the instance for regular api requests - `/api/<code>` for every resource in `apiNativeResource`, 
 * with the permissions of the key per resource and action. settings and themes have routes of their own
 *
 * - `GET /` the uuids of the items, with `?include=data` the items (`offset`, `limit`) - `?locale=` translates them
 * - `GET /:uuid`, `POST /`, `PATCH /:uuid` (only the fields given), `DELETE /:uuid`
 * - `article` also: `GET /:reference_number`, its variants come with the article they belong to, and the data
 *   extensions add to an article (`setting.core.api.extend.article`)
 * - `api` also: `GET|POST /:uuid/token`, `DELETE /:uuid/token/:token`
 */
const router = express.Router({ mergeParams: true });

type Locals = { api: API; native: ApiNativeResource };

/** the api key and the resource of each request - set by the first handler */
const requestLocals = new WeakMap<HTTPResponse, Locals>();

function getLocals(res: HTTPResponse): Locals {
    const locals = requestLocals.get(res);
    if (!locals) {
        throw new StatusError(500, "no_locals", "the request was not prepared");
    }
    return locals;
}

router.use(function (req: HTTPRequest<{ resource: string }>, res: HTTPResponse, next: NextFunction): void {
    const native = getApiNativeResource(req.params.resource);
    // member tokens and the instance's own pages are answered by the member api and the extensions
    if (!native || !res.locals.session.api || ["setting", "theme"].includes(native.code)) {
        next("router");
        return;
    }
    requestLocals.set(res, { api: res.locals.session.api, native });
    next();
});

/** 
 * runs the handler of a route for the given action, after checking the permission of the api key 
 */
function handle(action: ApiNativeAction, handler: (req: HTTPRequest<any>, locals: Locals) => Promise<unknown> | unknown) {
    return async (req: HTTPRequest<any>, res: HTTPResponse): Promise<HTTPResponse> => {
        try {
            const locals = getLocals(res);
            assertApiNativeAccess(locals.api, locals.native, action);
            toRequestOfVersion(req, res);
            const result = await handler(req, locals);
            return sendResponse(req, res, result);
        } catch (error) {
            return sendError(res, error);
        }
    };
}

// ----------
// read
// ----------

/** 
 * extracts the requested locale
 */
function getLocale(req: HTTPRequest<any>): string | null {
    return typeof req.query.locale === "string" && req.query.locale ? req.query.locale : null;
}

/**
 * the items of the resource the api key reaches: within its entity scope and its filter query
 */
function getReachable(api: API, code: string, locale: string | null = null): Record<string, unknown>[] {
    const all = core.cache.core.get<Record<string, unknown>>(code, locale);
    const allItems = Array.isArray(all) ? all : [];
    const items = filterApiReachable(api, code, allItems);
    if (code !== "article" || items === allItems) {
        return items;
    }
    const reachable = new Set<unknown>();
    for (const item of items) {
        reachable.add(item.uuid);
        for (const child of (item.child as { uuid: ResourceUUID }[] | null | undefined) ?? []) {
            reachable.add(child.uuid);
        }
    }
    return allItems.filter(item => reachable.has(item.uuid));
}

/** 
 * an item the api key reaches, by its uuid - an article by its reference number too 
 */
function getReachableItem(api: API, code: string, identifier: string, locale: string | null = null): Record<string, unknown> {
    const key = code === "article" && !shared.uuid.verify(identifier) ? "reference_number" : "uuid";
    const item = getReachable(api, code, locale).find(entry => String(entry[key]) === identifier);
    if (!item) {
        throw new StatusError(404, "not_found", `${code} ${identifier} not found`);
    }
    return item;
}

/** 
 * an item as the api is allowed to query it
 */
function toItem(api: API, code: string, item: unknown): unknown {
    const flat = typeof item === "object" && item !== null ? removeCircularReferences(item as Record<string, unknown>) : item;
    return toApiItem(api, code, flat);
}

router.get("/", handle("read", (req, { api, native }) => {
    const items = getReachable(api, native.code, getLocale(req));
    if (req.query.include !== "data") {
        return items.map(item => item.uuid);
    }
    const offset = Math.max(0, Number(req.query.offset ?? 0) || 0);
    const limit = Math.min(1000, Math.max(1, Number(req.query.limit ?? 100) || 100));
    return {
        items: items.slice(offset, offset + limit).map(item => toItem(api, native.code, item)),
        total: items.length,
        more: offset + limit < items.length
    };
}));

router.get("/:uuid", handle("read", async (req, { api, native }) => {
    const item = getReachableItem(api, native.code, req.params.uuid, getLocale(req));
    if (native.code !== "article") {
        return toItem(api, native.code, item);
    }
    // what extensions add to an article, on a copy - the item is the one in the cache
    const article = structuredClone(item);
    await extendExtensionData(article, "article", req.query, api.uuid, "api");
    return toItem(api, "article", article);
}));

// ----------
// write
// ----------

type HookWrite = (...args: unknown[]) => Promise<unknown>;

function getHook(name: string): HookWrite {
    const found = (hook as unknown as Record<string, HookWrite | undefined>)[name];
    if (!found) {
        throw new StatusError(405, "action_not_offered", `${name} is not available`);
    }
    return found;
}

router.post("/", bodyParser.json({ limit: config.app.body_limit }), handle("create", async (req, { api, native }) => {
    const body = toWritable(req.body);
    assertApiFieldWritable(native.code, body);
    const created_by = api.uuid;
    switch (native.code) {
        case "api":
            return toItem(api, "api", await createApi(api, body));
        case "user":
            return toItem(api, "user", await getHook("user/create")({ ...toUserCreate(body), created_by }));
        case "section": {
            // a section belongs to a navigation
            const { navigation_uuid, ...section } = body;
            if (typeof navigation_uuid !== "string" || !shared.uuid.verify(navigation_uuid)) {
                throw new StatusError(422, "navigation_missing", "a section needs the uuid of its navigation as navigation_uuid");
            }
            getReachableItem(api, "navigation", navigation_uuid);
            return toItem(api, "section", await getHook("section/create")({ ...section, created_by }, navigation_uuid));
        }
        default:
            return toItem(api, native.code, await getHook(`${native.code}/create`)({ ...body, created_by }));
    }
}));

router.patch("/:uuid", bodyParser.json({ limit: config.app.body_limit }), handle("update", async (req, { api, native }) => {
    const { uuid } = req.params as { uuid: ResourceUUID };
    getReachableItem(api, native.code, uuid);
    const { uuid: _uuid, ...body } = toWritable(req.body);
    assertApiFieldWritable(native.code, body);
    switch (native.code) {
        case "api":
            return toItem(api, "api", await updateApi(api, uuid, body));
        case "locale": {
            // one translation of a term at a time
            if (typeof body.locale !== "string" || typeof body.value !== "string") {
                throw new StatusError(422, "invalid_body", "a translation needs locale and value");
            }
            await getHook("locale/update")({ uuid, locale: body.locale, value: body.value });
            return toItem(api, "locale", core.cache.core.findResourceByKey("locale", "uuid", uuid));
        }
        case "ai_instance": {
            // not through shared/patch: it carries the stored row over, with the key encrypted and the temperature as
            // stored - the hook of the instance keeps what is left out on its own
            const current = getReachableItem(api, "ai_instance", uuid);
            return toItem(api, "ai_instance", await getHook("ai_instance/update")({
                type: current.type,
                code: current.code,
                name: current.name,
                ...body,
                uuid,
                updated_by: api.uuid
            }));
        }
        default: {
            const patch = native.code === "user" ? toUserUpdate(body) : body;
            assertMemberEmailKept(api, native.code, uuid, patch);
            const updated = await hook["shared/patch"](uuid, native.code, patch, { updated_by: api.uuid });
            return toItem(api, native.code, updated);
        }
    }
}));

router.delete("/:uuid", handle("delete", async (req, { api, native }) => {
    const { uuid } = req.params as { uuid: ResourceUUID };
    getReachableItem(api, native.code, uuid);
    if (native.code === "api") {
        assertApiTarget(api, getApi(uuid));
    }
    await getHook(`${native.code}/delete`)(uuid);
    return null;
}));

// ----------
// api keys
// ----------

function getApi(uuid: ResourceUUID): API | null {
    return core.cache.core.findResourceByKey<API>("api", "uuid", uuid) ?? null;
}

/** 
 * the config of a key the api creates: every resource off, then what is asked for - see `assertApiWithin` 
 */
function getApiConfigOff(): API["config"] {
    const config = new InitConfig();
    mergeAllResourcesDefault(config.resource);
    for (const code of Object.keys(config.resource)) {
        config.resource[code] = getApiNativeResourceDefault();
    }
    config.access.permission = { create: false, read: false, update: false, delete: false };
    return config;
}

/** 
 * the requested config laid over the given one - resource by resource, never the admin flag 
 */
function mergeApiConfig(base: API["config"], requested: unknown): API["config"] {
    const config = structuredClone(base);
    if (typeof requested !== "object" || requested === null) {
        return config;
    }
    const { access, property, resource } = requested as Partial<API["config"]>;
    // set in the backend only - asked for here, it is refused rather than left out unnoticed
    if (access?.admin) {
        throw new StatusError(403, "rights_exceeded", "an api key can not make another an admin api key");
    }
    if (access?.permission) {
        config.access.permission = { ...config.access.permission, ...access.permission };
    }
    if (typeof access?.unpublished === "boolean") {
        config.access.unpublished = access.unpublished;
    }
    if (property) {
        config.property = { ...config.property, ...property };
    }
    for (const [code, entry] of Object.entries(resource ?? {})) {
        const current = config.resource[code] ?? getApiNativeResourceDefault();
        config.resource[code] = {
            active: entry.active ?? current.active,
            filter: { ...current.filter, ...entry.filter },
            property: { ...current.property, ...entry.property },
            permission: { ...current.permission, ...entry.permission }
        };
    }
    config.access.admin = base.access.admin ?? false;
    return config;
}

/** 
 * the entity scopes of a key as an update takes them - the stored ones, replaced by those given 
 */
function toApiUpdate(uuid: ResourceUUID, base: API | null, body: Record<string, unknown>, config: API["config"], updatedBy: ResourceUUID): APIUpdate {
    const scope = base ? getApiScope(base) : {};
    const given = getApiScope(body);
    for (const code of Object.keys(given)) {
        if (code in body) {
            scope[code] = given[code] ?? [];
        }
    }
    return {
        ...scope,
        uuid,
        name: typeof body.name === "string" ? body.name : base?.name ?? "",
        description: "description" in body ? (body.description as string | null) : base?.description ?? null,
        rate_limit: "rate_limit" in body ? (body.rate_limit as number | null) : base?.rate_limit ?? null,
        resource: base?.resource ?? null,
        resource_uuid: base?.resource_uuid ?? null,
        active: typeof body.active === "boolean" ? body.active : base?.active ?? false,
        config,
        updated_by: updatedBy
    };
}

/**
 * 
 */
async function createApi(api: API, body: Record<string, unknown>): Promise<API> {
    if (typeof body.name !== "string" || !body.name) {
        throw new StatusError(422, "name_missing", "an api key needs a name");
    }
    const config = mergeApiConfig(getApiConfigOff(), body.config);
    // checked before it is written: nothing is created that would exceed the key creating it
    assertApiWithin(api, toApiUpdate(shared.uuid.create(), null, body, config, api.uuid));
    const created = await hook["api/create"]({ name: body.name, created_by: api.uuid });
    // `api/create` writes the default config - replaced by the one checked above
    return await hook["api/update"](toApiUpdate(created.uuid, null, body, config, api.uuid));
}

/**
 * 
 */
async function updateApi(api: API, uuid: ResourceUUID, body: Record<string, unknown>): Promise<API> {
    const target = getApi(uuid);
    assertApiTarget(api, target);
    const config = mergeApiConfig(target.config, body.config);
    const update = toApiUpdate(uuid, target, body, config, api.uuid);
    assertApiWithin(api, update);
    return await hook["api/update"](update);
}

/** the tokens of a key, without their hashes */
router.get("/:uuid/token", async function (req: HTTPRequest<{ uuid: ResourceUUID }>, res: HTTPResponse): Promise<HTTPResponse> {
    try {
        const { api, native } = getLocals(res);
        if (native.code !== "api") {
            throw new StatusError(404, "not_found", "no such endpoint");
        }
        assertApiNativeAccess(api, native, "read");
        getReachableItem(api, "api", req.params.uuid);
        return sendResponse(req, res, hook["token/access/get-by-resource"](req.params.uuid, "api").map(token => stripSecret(token)));
    } catch (error) {
        return sendError(res, error);
    }
});

/** a token for another key - the only time it is shown in plain text */
router.post("/:uuid/token", bodyParser.json({ limit: config.app.body_limit }), async function (req: HTTPRequest<{ uuid: ResourceUUID }>, res: HTTPResponse): Promise<HTTPResponse> {
    try {
        const { api, native } = getLocals(res);
        if (native.code !== "api") {
            throw new StatusError(404, "not_found", "no such endpoint");
        }
        assertApiNativeAccess(api, native, "create");
        toRequestOfVersion(req, res);
        getReachableItem(api, "api", req.params.uuid);
        assertApiTarget(api, getApi(req.params.uuid));
        const name = typeof req.body?.name === "string" ? req.body.name : null;
        const { token, data } = await hook["token/access/create"]({ api_uuid: req.params.uuid, name });
        return sendResponse(req, res, { token, data: stripSecret(data) });
    } catch (error) {
        return sendError(res, error);
    }
});

router.delete("/:uuid/token/:token", async function (req: HTTPRequest<{ uuid: ResourceUUID; token: ResourceUUID }>, res: HTTPResponse): Promise<HTTPResponse> {
    try {
        const { api, native } = getLocals(res);
        if (native.code !== "api") {
            throw new StatusError(404, "not_found", "no such endpoint");
        }
        assertApiNativeAccess(api, native, "delete");
        getReachableItem(api, "api", req.params.uuid);
        assertApiTarget(api, getApi(req.params.uuid));
        const own = hook["token/access/get-by-resource"](req.params.uuid, "api").some(token => token.uuid === req.params.token);
        if (!own) {
            throw new StatusError(404, "not_found", "token not found");
        }
        await hook["token/delete"](req.params.token);
        return sendResponse(req, res, null);
    } catch (error) {
        return sendError(res, error);
    }
});

export default router;
