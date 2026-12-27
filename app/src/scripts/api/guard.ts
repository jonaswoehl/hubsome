import type { API, APIConfigPermission, APIUpdate, Field, Resource, ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import hook from "@src/scripts/hook/index.js";
import core from "@src/scripts/core/index.js";
import { StatusError } from "@src/scripts/shared/status.js";
import { isSensitive } from "@src/scripts/hook/event/shared.js";
import { filterByQuery } from "@src/scripts/shared/filter.js";
import { withoutEditorCardMarkData } from "@src/scripts/editor/card-asset.js";
import { isMemberTemplate } from "@src/scripts/session/member-template.js";
import { isPublished } from "@src/scripts/shared/visibility.js";
import { recordMetaProperty, recordTimestampProperty } from "@src/scripts/hook/utility/filter-internal-property.js";
import type { ApiNativeAction, ApiNativeResource } from "./native.js";

/**
 * the rules that keep an api key within its rights while it manages the administration of the instance.
 * what an api key changes is recorded with it as the issuer, like any write
 */

/** 
 * throws unless the api key may run the action on the native resource 
 */
export function assertApiNativeAccess(apiData: API, native: ApiNativeResource, action: ApiNativeAction): void {
    if (!native.action.includes(action)) {
        throw new StatusError(405, "action_not_offered", `${native.code} can not be ${getActionPast(action)} through the api`);
    }
    if (native.admin && !apiData.config.access.admin) {
        throw new StatusError(403, "admin_required", `${native.code} is open to admin api keys only - set in the backend`);
    }
    assertApiResourceAccess(apiData, native.code, action);
}

/** 
 * throws unless the resource is switched on for the api key and the key has the permission of the action, globally
 * and on the resource 
 */
export function assertApiResourceAccess(apiData: API, code: string, action: ApiNativeAction): void {
    const resourceConfig = apiData.config.resource[code];
    if (!resourceConfig?.active) {
        throw new StatusError(403, "resource_not_active", `permission to resource ${code} denied`);
    }
    if (!apiData.config.access.permission[action] || !resourceConfig.permission[action]) {
        throw new StatusError(403, "permission_missing", `permission for action '${action}' on resource '${code}' not found`);
    }
}

/** 
 * whether the api key reaches the items that are not published - see `access.unpublished` of its config 
 */
export function isApiUnpublishedReachable(apiData: Pick<API, "config"> | null | undefined): boolean {
    return apiData?.config?.access?.unpublished === true;
}

/** 
 * the items of a resource within the reach of the api key: published (unless it reaches the others), its entity scope
 * and its filter query 
 */
export function filterApiReachable<T extends Record<string, unknown>>(apiData: API, code: ResourceIdentifier, items: T[]): T[] {
    let result = items;
    if (!isApiUnpublishedReachable(apiData)) {
        result = result.filter(item => isPublished(code, item));
    }
    const scope = getApiScope(apiData)[code] ?? [];
    if (scope.length > 0) {
        result = result.filter(item => scope.includes(item.uuid as ResourceUUID));
    }
    const query = apiData.config.resource[code]?.filter?.query;
    if (query) {
        result = filterByQuery<T>(result, query) ?? [];
    }
    return result;
}

/**
 * whether one item of a resource is within the reach of the api key (`filterApiReachable`)
 */
export function isApiReachable(apiData: API, code: ResourceIdentifier, item: object): boolean {
    return filterApiReachable(apiData, code, [item as Record<string, unknown>]).length > 0;
}

/**
 * the item of a resource by its uuid, if it is there and the api key reaches it - else null
 */
export function findApiReachable<T extends object>(apiData: API, code: ResourceIdentifier, uuid: string): T | null {
    const item = core.cache.core.findResourceByKey<T>(code, "uuid", uuid);
    return item && isApiReachable(apiData, code, item) ? item : null;
}

/**
 * throws (404) for an item of a resource the api key does not reach - one `api/route/resource/list` does not list. no
 * key (a request of the website) reaches what the list gives it
 */
export async function assertResourceListed(apiData: API | null, code: ResourceIdentifier, uuid: ResourceUUID, name: string = uuid): Promise<void> {
    const available = await hook["api/route/resource/list"](apiData, code);
    if (!available?.includes(uuid)) {
        throw new StatusError(404, "not_found", `${code} ${name} not found`);
    }
}

// ----------
// a key acting for a member
// ----------

/**
 * the member an api key acts for (`resource`, `resource_uuid` - set in the backend): it reaches what the member access
 * rules open to that member, and of that only what the key itself is allowed. null
 * for a key that acts for nobody
 */
export function getApiMember(apiData: Pick<API, "resource" | "resource_uuid">): { resource: ResourceIdentifier; uuid: ResourceUUID } | null {
    return apiData.resource && apiData.resource_uuid
        ? { resource: apiData.resource, uuid: apiData.resource_uuid }
        : null;
}

/** 
 * throws unless the member an api key is to act for can be acted for - one of a resource on the member template, and
 * never by an admin key, whose rights are not the member's to narrow 
 */
export function assertApiMember(apiData: {
    resource?: API["resource"] | undefined;
    resource_uuid?: API["resource_uuid"] | undefined;
    config?: Pick<API["config"], "access"> | undefined;
}): void {
    if (!apiData.resource && !apiData.resource_uuid) {
        return;
    }
    if (!apiData.resource || !apiData.resource_uuid) {
        throw new StatusError(422, "member_incomplete", "an api key acts for a member with its resource and its uuid");
    }
    if (!isMemberTemplate(apiData.resource)) {
        throw new StatusError(422, "member_resource_invalid", `an api key can not act for an item of ${apiData.resource} - only for a member`);
    }
    if (apiData.config?.access.admin) {
        throw new StatusError(422, "member_admin", "an admin api key can not act for a member");
    }
}

/**
 * 
 */
function getActionPast(action: ApiNativeAction): string {
    return { create: "created", read: "read", update: "changed", delete: "deleted" }[action];
}

/**
 * a copy without what holds a secret, on every level: passwords, secrets, token hashes, credentials, keys (see
 * `isSensitive`, which the history of the events redacts by as well) - an encrypted global loses its value in
 * `toApiItem`, which knows the resource
 */
export function stripSecret<T>(data: T): T {
    if (Array.isArray(data)) {
        return data.map(item => stripSecret(item)) as T;
    }
    if (typeof data !== "object" || data === null || data instanceof Date) {
        return data;
    }
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(data)) {
        if (isSensitive(key)) {
            continue;
        }
        result[key] = stripSecret(value);
    }
    return result as T;
}

/**
 * an item of a resource as an api key gets it - through the api and the mcp alike: filtered by the property settings
 * of the key (see `utility/filter-internal-property`), without internal properties, secrets and the fields excluded
 * from the api - an encrypted global without its value, which can be set but not read. its html comes without the marks
 * of its cards
 */
export function toApiItem<T = unknown>(apiData: API, code: string, item: T): T {
    const excluded = getApiExcludedProperty(code);
    const toEntry = (entry: unknown): unknown => {
        if (typeof entry !== "object" || entry === null) {
            return entry;
        }
        const encrypted = code === "global" && Boolean((entry as { encrypt?: unknown }).encrypt);
        if (!encrypted && excluded.size === 0) {
            return entry;
        }
        const result: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(entry)) {
            if (excluded.has(key) || (encrypted && key === "value")) {
                continue;
            }
            result[key] = value;
        }
        return result;
    };
    const filtered = stripSecret(hook["utility/filter-internal-property"](withoutEditorCardMarkData(item), apiData, { resource: code }));
    return (Array.isArray(filtered) ? filtered.map(toEntry) : toEntry(filtered)) as T;
}

// ----------
// fields excluded from the api
// ----------

/**
 * the properties of an item that the fields of its resource marked as excluded from the api hold: the field, and the
 * html, css and js of a field of type editor (`<code>_html`, `<code>_css`, `<code>_js`)
 */
export function getApiExcludedProperty(code: string): Set<string> {
    const excluded = new Set<string>();
    const fields = getResourceField(code);
    for (const field of fields) {
        if (!field.api_exclude) {
            continue;
        }
        excluded.add(field.code);
        if (field.type === "editor") {
            excluded.add(`${field.code}_html`);
            for (const property of [`${field.code}_css`, `${field.code}_js`]) {
                // a field of its own with the name decides for itself
                if (!fields.some(item => item.code === property)) {
                    excluded.add(property);
                }
            }
        }
    }
    return excluded;
}

/**
 * throws unless a write of an api key leaves the fields excluded from the api out
 */
export function assertApiFieldWritable(code: string, body: Record<string, unknown>): void {
    const excluded = getApiExcludedProperty(code);
    for (const key of Object.keys(body)) {
        if (excluded.has(key)) {
            throw new StatusError(422, "field_not_writable", `the field ${key} of ${code} is excluded from the api`);
        }
    }
}

/**
 * the fields of a resource - of a custom resource from its definition, of a resource of hubsome (e.g. the custom
 * fields of a page) from the fields
 */
function getResourceField(code: string): Field[] {
    const definition = core.cache.core.findResourceByKey<Resource>("resource", "code", code);
    if (definition?.field) {
        return definition.field;
    }
    return (core.cache.core.get<Field>("field") ?? []).filter(field => field.resource === code);
}

/**
 * the properties of a write nobody sends - the bookkeeping of the record:
 * who wrote it and when is the instance's to note
 */
const propertySystem: ReadonlySet<string> = new Set([...recordMetaProperty, ...recordTimestampProperty]);

/**
 * the body of a write without the bookkeeping of the record
 */
export function toWritable(body: unknown): Record<string, unknown> {
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
        throw new StatusError(400, "invalid_body", "the body must be a json object");
    }
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(body)) {
        if (!propertySystem.has(key)) {
            result[key] = value;
        }
    }
    return result;
}

// ----------
// users
// ----------

/** what an api key writes of a user - never a password or a second factor, and the email only when it creates one */
const userWritable = ["first_name", "last_name", "gender_uuid", "business_uuid", "role_uuid", "active", "config"];

/**
 * the user an api key creates has no password: it signs in through the email sent on its request (signin), so the
 * instance never hands out a password it did not see set
 */
export function toUserCreate(body: Record<string, unknown>): Record<string, unknown> {
    assertUserKeys(body, [...userWritable, "uuid", "email"]);
    if (typeof body.email !== "string" || !body.email.includes("@")) {
        throw new StatusError(422, "invalid_email", "a user needs an email");
    }
    if (typeof body.role_uuid !== "string") {
        throw new StatusError(422, "role_missing", "a user needs a role (role_uuid)");
    }
    return body;
}

/**
 * the email of a user stays: whoever changes it can take the account over through a reset of its password
 */
export function toUserUpdate(body: Record<string, unknown>): Record<string, unknown> {
    assertUserKeys(body, [...userWritable, "uuid"]);
    return body;
}

/**
 * the email of a member (or a member of a custom resource on the member template) only changes through a key with
 * admin rights or the backend - whoever changes it takes the account over through a reset of its password, as
 * `toUserUpdate` keeps it for a user. a member changes their own through the member api
 */
export function assertMemberEmailKept(
    apiData: API,
    resource: string,
    uuid: string,
    body: Record<string, unknown>
): void {
    if (apiData.config?.access?.admin || !("email" in body) || !isMemberTemplate(resource)) {
        return;
    }
    const current = core.cache.core.getResourceByKey<{ email?: string | null }>(resource, "uuid", uuid);
    if ((body.email ?? null) !== (current?.email ?? null)) {
        throw new StatusError(403, "field_not_writable", "the email of a member is changed by an api key with admin rights only");
    }
}

function assertUserKeys(body: Record<string, unknown>, allowed: string[]): void {
    for (const key of Object.keys(body)) {
        if (!allowed.includes(key)) {
            throw new StatusError(422, "field_not_writable", `the field ${key} of a user can not be written through the api`);
        }
    }
}

// ----------
// api keys
// ----------

/**
 * throws unless the api key may change the other: never itself (it would widen its own rights) and never an admin
 * key (those are set in the backend only)
 */
export function assertApiTarget(apiData: API, target: API | null): asserts target is API {
    if (!target) {
        throw new StatusError(404, "not_found", "api not found");
    }
    if (target.uuid === apiData.uuid) {
        throw new StatusError(403, "own_api", "an api key can not change itself or its tokens");
    }
    if (target.config.access.admin) {
        throw new StatusError(403, "admin_api", "an admin api key is managed in the backend only");
    }
}

/** 
 * the entity scopes of an api key, by the resource they scope: the uuids it is limited to (empty: not limited) 
 */
export function getApiScope(apiData: API | Record<string, unknown>): Record<string, ResourceUUID[]> {
    const scope: Record<string, ResourceUUID[]> = {};
    for (const { code } of database.api.shared.getExtendableResources()) {
        const value = (apiData as Record<string, unknown>)[code];
        scope[code] = Array.isArray(value)
            ? value.map(item => typeof item === "string" ? item : (item as { uuid?: ResourceUUID } | null)?.uuid).filter((uuid): uuid is ResourceUUID => Boolean(uuid))
            : [];
    }
    return scope;
}

/**
 * throws unless the api key `requested` is allowed at most what `own` is: no resource switched on that is off for
 * it, no permission it lacks, no filter, property setting, entity scope or rate limit it is bound to left out -
 * and never admin
 */
export function assertApiWithin(own: API, requested: APIUpdate): void {
    const deny = (message: string) => {
        throw new StatusError(403, "rights_exceeded", message);
    };
    const { access, property, resource } = requested.config;
    if (access.admin) {
        deny("an api key can not create an admin api key");
    }
    if (!isApiUnpublishedReachable(own) && isApiUnpublishedReachable(requested)) {
        deny("the api key reaches published items only - a key it creates can not reach the others (access.unpublished)");
    }
    for (const action of Object.keys(access.permission) as (keyof APIConfigPermission)[]) {
        if (access.permission[action] && !own.config.access.permission[action]) {
            deny(`the api key has no global permission '${action}' to hand on`);
        }
    }
    // the properties the key is kept from (or kept to) bind every key it creates
    if (own.config.property.key?.length && JSON.stringify(property) !== JSON.stringify(own.config.property)) {
        deny("the global property setting of the api key must be handed on as it is");
    }
    for (const [code, config] of Object.entries(resource)) {
        if (!config.active && !Object.values(config.permission).some(Boolean)) {
            continue;
        }
        const ownConfig = own.config.resource[code];
        if (!ownConfig?.active) {
            deny(`the api key has no access to ${code} to hand on`);
            continue;
        }
        for (const action of Object.keys(config.permission) as (keyof APIConfigPermission)[]) {
            if (config.permission[action] && !ownConfig.permission[action]) {
                deny(`the api key has no permission '${action}' on ${code} to hand on`);
            }
        }
        if (ownConfig.filter.query && config.filter.query !== ownConfig.filter.query) {
            deny(`the filter query of ${code} must be handed on as it is`);
        }
        if (ownConfig.property?.mode && JSON.stringify(config.property) !== JSON.stringify(ownConfig.property)) {
            deny(`the property setting of ${code} must be handed on as it is`);
        }
    }
    const ownScope = getApiScope(own);
    const requestedScope = getApiScope(requested);
    for (const [code, uuids] of Object.entries(ownScope)) {
        if (uuids.length === 0) {
            continue;
        }
        const scoped = requestedScope[code] ?? [];
        if (scoped.length === 0 || scoped.some(uuid => !uuids.includes(uuid))) {
            deny(`the api key is limited to some ${code} items - a key it creates must be limited to those or fewer`);
        }
    }
    if (own.rate_limit !== null && (requested.rate_limit === null || requested.rate_limit === undefined || requested.rate_limit > own.rate_limit)) {
        deny(`the rate limit can not be above the one of the api key (${own.rate_limit})`);
    }
}
