import type { HelperScope } from "@types";

export const scope: HelperScope = "shared";

/**
 * returns the items of a list containing a search term, case insensitive
 * it always returns an array, so the result can be paginated also when nothing matches
 * {{search page "about"}} - searches all string and number values of the first level of an item
 * {{search page "about" fields="title,url,issuer.first_name"}} - searches only these properties, dots for nested ones
 */
export default function (list: unknown, term: unknown, options?: { hash?: { fields?: string } }): unknown[] {
    if (!Array.isArray(list)) {
        return [];
    }
    // without a term the last argument is the handlebars options object
    if (typeof term !== "string" && typeof term !== "number") {
        return list;
    }
    const needle = String(term).trim().toLowerCase();
    if (!needle) {
        return list;
    }
    const fields = typeof options?.hash?.fields === "string"
        ? options.hash.fields.split(",").map((item) => item.trim()).filter(Boolean)
        : null;
    return list.filter(function (item) {
        if (!item || typeof item !== "object") {
            return false;
        }
        const values = fields
            ? fields.map((field) => field.split(".").reduce<any>((value, key) => value?.[key], item))
            : Object.values(item);
        return values.some(function (value) {
            return (typeof value === "string" || typeof value === "number") && String(value).toLowerCase().includes(needle);
        });
    });
}
