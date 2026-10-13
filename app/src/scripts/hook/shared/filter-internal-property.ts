import type { API } from "@src/types/index.js";

// properties that are not part of the database structure but are created from core scripts
const internalProperty = new Set([
    "id",
    "_resource",
    "field",
    "updated_by",
    "created_by"
]);

/**
 * returns a copy of the given resource data without internal properties and
 * without the properties excluded via `apiData.config.property.exclude`
 * - works recursively, so extended resources (e.g. tags, collections, authors or
 *   extension data) nested in objects or arrays are filtered as well
 * - internal properties are removed from the root and every nested resource
 *   (object carrying a `uuid`), excluded properties are removed on every level
 * - the passed data is not modified, so cache references can be passed safely
 * - `apiData` is optional, without it only the internal properties are removed
 */
export default function <T>(
    resourceData: T,
    apiData?: API | null
): T {
    const exclude = new Set(apiData?.config.property.exclude ?? []);
    const seen = new WeakSet<object>();
    return filter(resourceData, true) as T;

    function filter(item: unknown, isRoot = false): unknown {
        if (Array.isArray(item)) {
            return item.map(entry => filter(entry));
        }
        if (!isPlainObject(item) || seen.has(item)) {
            return item;
        }
        seen.add(item);
        const isResource = isRoot || typeof item.uuid === "string";
        const result: Record<string, unknown> = {};
        for (const [property, value] of Object.entries(item)) {
            if (exclude.has(property)) {
                continue;
            }
            if (isResource && internalProperty.has(property)) {
                continue;
            }
            result[property] = filter(value);
        }
        return result;
    }

    function isPlainObject(item: unknown): item is Record<string, unknown> {
        if (item === null || typeof item !== "object") {
            return false;
        }
        const prototype = Object.getPrototypeOf(item);
        return prototype === Object.prototype || prototype === null;
    }
}
