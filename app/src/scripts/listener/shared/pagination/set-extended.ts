import type { Context, ListenerTarget } from "@src/types/index.js";

import {
    parseExtendedFilter,
    parseFilterCondition,
    stringifyExtendedFilter,
    stringifyFilterCondition,
    type ExtendedFilterGroup
} from "@src/scripts/helper/extended-filter.js";

type ListenerOptions = {
    /** an extended filter query to set as it is, e.g. by the chip of an active filter - see helper extendedFilter "without" */
    query?: string | null;
    /** a filter query of free conditions to set as it is, e.g. by the chip of a condition - see "conditions-without" */
    filter?: string | null;
    /** removes all extended filters and conditions */
    reset?: boolean | string;
};

/**
 * the names of the fields of a free condition in the form, see partial resource-list
 */
const conditionField = ["filter_property", "filter_operand", "filter_value"];

/**
 * sets the extended filters (query parameter "extended") and the free conditions of any property ("filter") of the
 * resource list, see the partials resource-list/extended-filter-* and the helper extendedFilter
 *
 * from the form of the filters: a checked checkbox adds its value to the group of its name (one of the values), a
 * select its value - as a period (`data-kind="period"`, within the last days) or as a value, the hidden input of a
 * multi select (`data-kind="all"`) its uuids - all of them must be held by an item. the fields of a
 * condition (filter_property, filter_operand, filter_value) follow each other, one row after the other - a row
 * without a value is left out
 */
export default async function (target: ListenerTarget[] | ListenerTarget, options: ListenerOptions | null, utility: Context) {
    const { client } = utility;
    function setParam(key: string, value: string) {
        if (value) {
            client.setParam(key, value);
        } else {
            client.deleteParam(key);
        }
    }
    try {
        // the current page may not exist anymore in the filtered list
        client.deleteParam("page");
        if (options?.reset === true || options?.reset === "true") {
            client.deleteParam("extended");
            client.deleteParam("filter");
            return await client.refresh();
        }
        if (typeof options?.query === "string") {
            // passed through the parser, so only a well formed query is set
            setParam("extended", stringifyExtendedFilter(parseExtendedFilter(options.query)));
            return await client.refresh();
        }
        if (typeof options?.filter === "string") {
            setParam("filter", stringifyFilterCondition(parseFilterCondition(options.filter)));
            return await client.refresh();
        }
        if (!Array.isArray(target)) {
            return;
        }
        const groupIn = new Map<string, string[]>();
        const groupWithin = new Map<string, number>();
        const groupAll = new Map<string, string[]>();
        const condition: { property: string; operand: string; value: string }[] = [];
        let conditionRow: Partial<Record<string, string>> = {};
        for (const item of target) {
            const name = item.attributes.name;
            if (!name) {
                continue;
            }
            if (conditionField.includes(name)) {
                const value = typeof item.value === "string" ? item.value : item.value === null ? "" : String(item.value);
                conditionRow[name] = value;
                if (name === "filter_value") {
                    const { filter_property: property, filter_operand: operand } = conditionRow;
                    if (property && operand && value) {
                        condition.push({ property, operand, value });
                    }
                    conditionRow = {};
                }
                continue;
            }
            if (item.type === "checkbox") {
                const value = item.attributes.value;
                if (item.value === true && value) {
                    groupIn.set(name, [...(groupIn.get(name) ?? []), value]);
                }
                continue;
            }
            // only the fields of a group - not e.g. the search input of a multi select
            const kind = item.attributes["data-kind"];
            if (!kind || typeof item.value !== "string" || !item.value) {
                continue;
            }
            if (kind === "all") {
                // the hidden input of a multi select - the chosen uuids separated by `,`
                const value = item.value.split(",").map(entry => entry.trim()).filter(Boolean);
                if (value.length > 0) {
                    groupAll.set(name, value);
                }
                continue;
            }
            if (kind === "period") {
                const days = parseInt(item.value, 10);
                if (Number.isInteger(days) && days > 0) {
                    groupWithin.set(name, days);
                }
                continue;
            }
            groupIn.set(name, [...(groupIn.get(name) ?? []), item.value]);
        }
        const group = new Map<string, ExtendedFilterGroup>();
        for (const [property, value] of groupIn) {
            group.set(property, { kind: "in", value });
        }
        for (const [property, days] of groupWithin) {
            group.set(property, { kind: "within", days });
        }
        for (const [property, value] of groupAll) {
            group.set(property, { kind: "all", value });
        }
        setParam("extended", stringifyExtendedFilter(group));
        setParam("filter", stringifyFilterCondition(condition));
        await client.refresh();
    } catch (error) {
        console.log("[shared/pagination/set-extended]", error);
    }
}
