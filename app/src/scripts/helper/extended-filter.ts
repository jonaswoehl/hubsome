import type { HelperScope } from "@types";
/**
 * the extended filters of the resource list, stored in the query parameter "extended" - see partial resource-list and
 * the partials resource-list/extended-filter-*
 *
 * the query holds groups separated by `;`, each of a property:
 * - `published=true|false` - the property is one of the values, compared as text (`null` for an empty one) - a list
 *   property (e.g. the linked collections or tags) holds one of the values, its linked resources compared by their uuid
 * - `tag&=a|b` - a list property holds all of the values (e.g. a page with both tags), compared like above
 * - `updated_at>7` - the date of the property lies within the last days
 * properties and values are URI encoded, so they may hold any character
 * a property may name alternatives separated by `,` - the first one an item holds a value for counts, e.g.
 * `updated_at,created_at` for the last change of an item that may never have been updated
 *
 * the groups are combined with AND, the values of a group with OR - those of a group `&=` with AND
 *
 * {{extendedFilter "apply" list query}} - the matching items, an empty array without a match
 * {{extendedFilter "has" query property value}} - whether the value of the property is selected
 * {{extendedFilter "selected" list query property}} - the items of the list (e.g. the tags) whose uuid is selected
 * for the property, e.g. for the results of a multi select
 * {{extendedFilter "without" query property value}} - the query without that value, e.g. for the button of a chip
 * {{extendedFilter "count" query filter}} - the number of selected values, and of the conditions of the filter query
 * when one is given
 *
 * the free conditions of any property (query parameter "filter", see filterByQuery) are shown in the same panel:
 * {{extendedFilter "conditions" filter}} - the conditions as { property, operand, value, index }
 * {{extendedFilter "conditions-without" filter index}} - the filter query without the condition at the index
 */

/** 
 * the operands of filterByQuery, in the order it detects them 
 */
const conditionOperand = [":REGEX:", "<:", "<", ">:", ">", "!::", "!:", "::", ":"];

export type ExtendedFilterCondition = {
    property: string;
    operand: string;
    value: string;
    index: number;
};

/** 
 * the conditions of a filter query - split as filterByQuery does it 
 */
export function parseFilterCondition(query: unknown): ExtendedFilterCondition[] {
    if (typeof query !== "string" || !query) {
        return [];
    }
    const result: ExtendedFilterCondition[] = [];
    for (const part of query.split(/,(?=[^,].*:)/gm)) {
        const operand = conditionOperand.find(item => part.includes(item));
        if (!operand) {
            continue;
        }
        const position = part.indexOf(operand);
        result.push({
            property: part.slice(0, position),
            operand,
            value: part.slice(position + operand.length),
            index: result.length
        });
    }
    return result;
}

export function stringifyFilterCondition(condition: Pick<ExtendedFilterCondition, "property" | "operand" | "value">[]): string {
    return condition.map(item => `${item.property}${item.operand}${item.value}`).join(",");
}

export type ExtendedFilterGroup =
    | { kind: "in"; value: string[] }
    | { kind: "all"; value: string[] }
    | { kind: "within"; days: number };

const dayMs = 24 * 60 * 60 * 1000;

/**
 * the groups of a query by their property, invalid parts are left out
 */
export function parseExtendedFilter(query: unknown): Map<string, ExtendedFilterGroup> {
    const result = new Map<string, ExtendedFilterGroup>();
    if (typeof query !== "string" || !query) {
        return result;
    }
    for (const part of query.split(";")) {
        const within = /^([^=>]+)>(\d+)$/.exec(part);
        if (within?.[1] && within[2]) {
            result.set(decodeURIComponent(within[1]), { kind: "within", days: parseInt(within[2], 10) });
            continue;
        }
        // before the group of one of the values - its pattern would read the `&` as part of the property
        const allValue = /^([^=>&]+)&=(.*)$/.exec(part);
        const inValue = allValue ? null : /^([^=>]+)=(.*)$/.exec(part);
        const match = allValue ?? inValue;
        if (match?.[1] && match[2]) {
            const value = [...new Set(match[2].split("|").filter(Boolean).map(decodeURIComponent))];
            if (value.length > 0) {
                result.set(decodeURIComponent(match[1]), { kind: allValue ? "all" : "in", value });
            }
        }
    }
    return result;
}

export function stringifyExtendedFilter(group: Map<string, ExtendedFilterGroup>): string {
    return [...group.entries()]
        .map(function ([property, item]) {
            const key = encodeURIComponent(property);
            if (item.kind === "within") {
                return `${key}>${item.days}`;
            }
            return `${key}${item.kind === "all" ? "&=" : "="}${item.value.map(encodeURIComponent).join("|")}`;
        })
        .join(";");
}

function isEmpty(value: unknown): boolean {
    return value === null || value === undefined || value === "" || (Array.isArray(value) && value.length === 0);
}

/**
 * the text of an entry of a list property - a linked resource (e.g. the collections or tags of a page) by its uuid
 */
function entryText(entry: unknown): string {
    if (entry && typeof entry === "object" && "uuid" in entry) {
        return String((entry as { uuid: unknown }).uuid);
    }
    return String(entry);
}

function matches(item: Record<string, unknown>, group: Map<string, ExtendedFilterGroup>, now: number): boolean {
    for (const [property, filter] of group) {
        const value = property
            .split(",")
            .map(key => item?.[key.trim()])
            .find(candidate => !isEmpty(candidate));
        if (filter.kind === "within") {
            const date = value instanceof Date ? value : typeof value === "string" || typeof value === "number" ? new Date(value) : null;
            if (!date || Number.isNaN(date.getTime()) || date.getTime() < now - filter.days * dayMs) {
                return false;
            }
            continue;
        }
        if (filter.kind === "all") {
            // every value is one of the entries of the list - an item without a list holds none of them
            const entries = Array.isArray(value) ? value.map(entryText) : isEmpty(value) ? [] : [String(value)];
            if (!filter.value.every(text => entries.includes(text))) {
                return false;
            }
            continue;
        }
        // a list (e.g. the linked collections or tags) matches when one of its entries is one of the values
        if (Array.isArray(value)) {
            if (!value.some(entry => filter.value.includes(entryText(entry)))) {
                return false;
            }
            continue;
        }
        const text = isEmpty(value) ? "null" : String(value);
        if (!filter.value.includes(text)) {
            return false;
        }
    }
    return true;
}

export const scope: HelperScope = "backend";

export default function (mode: string, ...parameter: unknown[]): unknown {
    // the last argument is the options object of handlebars
    const argument = parameter.slice(0, -1);
    switch (mode) {
        case "apply": {
            const [list, query] = argument;
            if (!Array.isArray(list)) {
                return [];
            }
            const group = parseExtendedFilter(query);
            if (group.size === 0) {
                return list;
            }
            const now = Date.now();
            return list.filter(item => matches(item, group, now));
        }
        case "has": {
            const [query, property, value] = argument;
            const filter = parseExtendedFilter(query).get(String(property));
            if (!filter) {
                return false;
            }
            return filter.kind === "within"
                ? String(filter.days) === String(value)
                : filter.value.includes(String(value));
        }
        case "without": {
            const [query, property, value] = argument;
            const group = parseExtendedFilter(query);
            const key = String(property);
            const filter = group.get(key);
            if (filter && filter.kind !== "within") {
                const rest = filter.value.filter(item => item !== String(value));
                if (rest.length > 0) {
                    group.set(key, { kind: filter.kind, value: rest });
                } else {
                    group.delete(key);
                }
            } else {
                group.delete(key);
            }
            return stringifyExtendedFilter(group);
        }
        case "selected": {
            const [list, query, property] = argument;
            const filter = parseExtendedFilter(query).get(String(property));
            if (!Array.isArray(list) || !filter || filter.kind === "within") {
                return [];
            }
            // in the order of the query, so the results of a multi select keep the order they were chosen in
            return filter.value
                .map(uuid => list.find(item => item?.uuid === uuid))
                .filter(Boolean);
        }
        case "count": {
            const [query, filter] = argument;
            let count = parseFilterCondition(filter).length;
            for (const filter of parseExtendedFilter(query).values()) {
                count += filter.kind === "within" ? 1 : filter.value.length;
            }
            return count;
        }
        case "conditions": {
            const [query] = argument;
            return parseFilterCondition(query);
        }
        case "conditions-without": {
            const [query, index] = argument;
            return stringifyFilterCondition(parseFilterCondition(query).filter(item => item.index !== Number(index)));
        }
        default:
            throw `unknown mode ${mode} of the helper extendedFilter`;
    }
}
