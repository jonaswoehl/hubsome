import type { HelperScope } from "@types";
import type { HelperOptions } from "@types";
import type {
    GroupByValid,
    SortToDateInput
} from "@src/scripts/shared/date.js";

import { group, sortToDate, getDateSteps } from "@src/scripts/shared/date.js";

function isSortToDateInput(item: any): item is SortToDateInput {
    return (
        item !== null &&
        typeof item === "object" &&
        Array.isArray(item) &&
        item.every((item) => {
            return item.created_at;
        })
    );
}

function isRecord(item: any): item is Record<string, any> {
    return (
        item !== null &&
        typeof item === "object" &&
        !Array.isArray(item) &&
        !(item instanceof Date)
    );
}

export const scope: HelperScope = "shared";

export default function (
    method: "sort",
    value: SortToDateInput[],
    options: HelperOptions & {
        hash: { by?: GroupByValid; from: Date; to: Date };
    }
): Record<string, any>;
export default function (
    method: "group",
    value: Record<string, any>[] | SortToDateInput,
    options: HelperOptions & { hash: { by?: GroupByValid } }
): Record<string, any>;
export default function (
    method: "relative" | "group" | "sort" | "new",
    value:
        | string
        | Date
        | (string | Date | Record<string, any>)[]
        | SortToDateInput,
    options: HelperOptions
): string | Record<string, any> | Date | number {
    switch (method) {
        case "relative":
            options = arguments[4];
            const startDateTimestamp = new Date(arguments[1]).getTime();
            const endDateTimestamp = new Date(arguments[2]).getTime();
            const targetDateTimestamp = new Date(arguments[3]).getTime();
            if (startDateTimestamp >= endDateTimestamp) {
                throw "Invalid date range: The start date must be before the end date.";
            }
            return (
                (targetDateTimestamp - startDateTimestamp) /
                (endDateTimestamp - startDateTimestamp)
            );
        case "group":
            if (!Array.isArray(value)) {
                throw "date input must be of type array";
            }
            if (!value.every(isRecord)) {
                throw "all elements in the array must be objects";
            }
            return group(value, options.hash.by ?? "day");
        case "sort":
            if (!Array.isArray(value)) {
                throw "date input must be of type array";
            }
            if (isRecord(value)) {
                throw "element must be sort to date input but is record";
            }
            if (!isSortToDateInput(value)) {
                throw "every item needs a created_at element";
            }
            return sortToDate(
                value,
                getDateSteps(
                    options.hash.from,
                    options.hash.to,
                    options.hash.by ?? "day"
                )
            );
        case "new":
            let date;
            switch (value) {
                case "now":
                    date = new Date();
                    break;
                case "last_month":
                    date = new Date();
                    date.setMonth(date.getMonth() - 1);
                    break;
                case "next_month":
                    date = new Date();
                    date.setMonth(date.getMonth() + 1);
                    break;
                default:
                    throw "invalid new option";
            }
            return date;
        default:
            throw "unsupported method";
    }
}
