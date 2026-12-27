import type { API, APIConfigProperty, ResourceIdentifier } from "@src/types/index.js";

/** what identifies a record to the core scripts: its row id and the resource they mark it with */
const recordCoreProperty = ["id", "_resource", "_resource_alias"];

/** who created and changed a record */
export const recordIssuerProperty: ReadonlySet<string> = new Set([
    "created_by",
    "created_by_resource",
    "updated_by",
    "updated_by_resource"
]);

/** when a record was created and changed - set by the database, never by who writes it */
export const recordTimestampProperty: ReadonlySet<string> = new Set([
    "created_at",
    "updated_at"
]);

/**
 * what no reader of a record gets - api keys, members alike: it is no data of the record, but what the core scripts
 * add to it
 */
export const recordInternalProperty: ReadonlySet<string> = new Set([
    ...recordCoreProperty,
    "field",
    "_inject",
    "has_password",
    "has_two_factor"
]);

/**
 * the bookkeeping every record carries: its row id, who created and changed it and the resource the core scripts
 * mark it with - also left out of the changes the event history records
 */
export const recordMetaProperty: ReadonlySet<string> = new Set([
    ...recordCoreProperty,
    ...recordIssuerProperty
]);

/** what an api key does not get: the internal properties, who wrote the record, and how its page is rendered */
const internalProperty = new Set([
    ...recordInternalProperty,
    ...recordIssuerProperty,
    "sitemap_exclude",
    "page_uuid"
]);

/**
 * returns a copy of the given resource data without internal properties and
 * filtered by the property settings of the api key - the settings of the given resource
 * (`apiData.config.resource[resource].property`) if it has a mode, otherwise the global
 * ones (`apiData.config.property`)
 * - works recursively, so extended resources (e.g. tags, collections, authors or
 *   extension data) nested in objects or arrays are filtered as well
 * - internal properties are removed from the root and every nested resource
 *   (object carrying a `uuid`)
 * - mode `exclude`: the listed keys are removed on every level, with `<x>_html` also `<x>_css` and `<x>_js`
 * - mode `include`: only the listed keys of the returned resources are kept - the passed
 *   object or, if an array is passed, each of its items - their values are kept as a whole
 * - the passed data is not modified, so cache references can be passed safely
 * - `apiData` is optional, without it only the internal properties are removed
 */
export default function <T>(
    resourceData: T,
    apiData?: API | null,
    options?: {
        /** the resource or custom endpoint key, whose property settings apply */
        resource?: ResourceIdentifier | null;
        /** wether the internal properties are removed, defaults to `true` */
        internal?: boolean;
    }
): T {
    const { mode, key } = getPropertyConfig() ?? {};
    const removeInternal = options?.internal ?? true;
    // the css and js of a description go with its html
    const exclude = new Set(mode === "exclude" ? (key ?? []).flatMap(item => (
        item.endsWith("_html") ? [item, item.replace(/html$/, "css"), item.replace(/html$/, "js")] : [item]
    )) : []);
    const include = mode === "include" && key && key.length > 0 ? new Set(key) : null;
    // the filtered copy of every object, as a root and nested - an object the data holds twice (the same author of
    // two items) is filtered for each, a cycle points at the copy
    const filtered = { root: new WeakMap<object, Record<string, unknown>>(), nested: new WeakMap<object, Record<string, unknown>>() };
    return (
        Array.isArray(resourceData)
            ? resourceData.map(item => filter(item, true))
            : filter(resourceData, true)
    ) as T;

    function filter(item: unknown, isRoot = false): unknown {
        if (Array.isArray(item)) {
            return item.map(entry => filter(entry));
        }
        if (!isPlainObject(item)) {
            return item;
        }
        const cache = isRoot ? filtered.root : filtered.nested;
        const known = cache.get(item);
        if (known) {
            return known;
        }
        const isResource = isRoot || typeof item.uuid === "string";
        const result: Record<string, unknown> = {};
        cache.set(item, result);
        for (const [property, value] of Object.entries(item)) {
            if (isRoot && include && !include.has(property)) {
                continue;
            }
            if (exclude.has(property)) {
                continue;
            }
            if (removeInternal && isResource && internalProperty.has(property)) {
                continue;
            }
            result[property] = filter(value);
        }
        return result;
    }

    function getPropertyConfig(): Partial<APIConfigProperty> | null {
        if (!apiData) {
            return null;
        }
        const resourceProperty = options?.resource
            ? apiData.config.resource[options.resource]?.property
            : null;
        if (resourceProperty?.mode) {
            return {
                mode: resourceProperty.mode,
                key: resourceProperty.key
            };
        }
        return apiData.config.property ?? null;
    }

    function isPlainObject(item: unknown): item is Record<string, unknown> {
        if (item === null || typeof item !== "object") {
            return false;
        }
        const prototype = Object.getPrototypeOf(item);
        return prototype === Object.prototype || prototype === null;
    }
}
