import type { HelperScope } from "@types";
/**
 * the extended filters of the resource list, stored in the query parameter "extended" - see partial resource-list and
 * the partials resource-list/extended-filter-*
 *
 * the query holds groups separated by `;`, each of a property:
 * - `published=true|false` - the property is one of the values, compared as text (`null` for an empty one)
 * - `updated_at>7` - the date of the property lies within the last days
 * properties and values are URI encoded, so they may hold any character
 * a property may name alternatives separated by `,` - the first one an item holds a value for counts, e.g.
 * `updated_at,created_at` for the last change of an item that may never have been updated
 *
 * the groups are combined with AND, the values of a group with OR
 *
 * {{extendedFilter "apply" list query}} - the matching items, an empty array without a match
 * {{extendedFilter "has" query property value}} - whether the value of the property is selected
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
        const inValue = /^([^=>]+)=(.*)$/.exec(part);
        if (inValue?.[1] && inValue[2]) {
            const value = inValue[2].split("|").filter(Boolean).map(decodeURIComponent);
            if (value.length > 0) {
                result.set(decodeURIComponent(inValue[1]), { kind: "in", value });
            }
        }
    }
    return result;
}

export function stringifyExtendedFilter(group: Map<string, ExtendedFilterGroup>): string {
    return [...group.entries()]
        .map(function ([property, item]) {
            const key = encodeURIComponent(property);
            return item.kind === "within"
                ? `${key}>${item.days}`
                : `${key}=${item.value.map(encodeURIComponent).join("|")}`;
        })
        .join(";");
}

function matches(item: Record<string, unknown>, group: Map<string, ExtendedFilterGroup>, now: number): boolean {
    for (const [property, filter] of group) {
        const value = property
            .split(",")
            .map(key => item?.[key.trim()])
            .find(candidate => candidate !== null && candidate !== undefined && candidate !== "");
        if (filter.kind === "within") {
            const date = value instanceof Date ? value : typeof value === "string" || typeof value === "number" ? new Date(value) : null;
            if (!date || Number.isNaN(date.getTime()) || date.getTime() < now - filter.days * dayMs) {
                return false;
            }
            continue;
        }
        const text = value === null || value === undefined || value === "" ? "null" : String(value);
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
            if (filter?.kind === "in") {
                const rest = filter.value.filter(item => item !== String(value));
                if (rest.length > 0) {
                    group.set(key, { kind: "in", value: rest });
                } else {
                    group.delete(key);
                }
            } else {
                group.delete(key);
            }
            return stringifyExtendedFilter(group);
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
