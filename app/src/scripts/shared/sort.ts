import { format } from "@src/scripts/helper/index.js";

/** 
 * puts the items without a value last - null when both have one 
 */
function compareEmpty(a: unknown, b: unknown): number | null {
    const emptyA = a === null || a === undefined;
    const emptyB = b === null || b === undefined;
    if (!emptyA && !emptyB) {
        return null;
    }
    return emptyA === emptyB ? 0 : emptyA ? 1 : -1;
}

function getSortProperty(item: Record<string, any>, selector: string): any {
    if (!item) {
        return 0;
    }
    if (/\./gm.test(selector)) {
        let result = item;
        const split = selector.split(".");
        for (const item of split) {
            result = (result as any)?.[item];
        }
        return result;
    }
    return item[selector];
}

/**
 * a copy of the list sorted by a property (`key:ascending`, `key:descending`) - items without a value (null, undefined)
 * last in either direction, items with the same value as they were
 */
export function sortByQuery(array: any[], query: string): any[] {
    array = [...array];
    if (/:/gm.test(query)) {
        const [sortKey, sortMethod] = query.split(":");
        if (!sortKey || !sortMethod) {
            throw `can not detect sort key and/or method from ${query}`;
        }
        switch (sortMethod) {
            case "descending":
                array.sort(function (a, b) {
                    a = getSortProperty(a, sortKey);
                    b = getSortProperty(b, sortKey);
                    const empty = compareEmpty(a, b);
                    if (empty !== null) {
                        return empty;
                    }
                    if (a > b) {
                        return -1;
                    }
                    if (a < b) {
                        return 1;
                    }
                    return 0;
                });
                break;
            case "ascending":
                array.sort(function (a, b) {
                    a = getSortProperty(a, sortKey);
                    b = getSortProperty(b, sortKey);
                    const empty = compareEmpty(a, b);
                    if (empty !== null) {
                        return empty;
                    }
                    if (a > b) {
                        return 1;
                    }
                    if (a < b) {
                        return -1;
                    }
                    return 0;
                });
                break;
            default:
                throw "invalid sorting method provided";
        }
    } else {
        array.sort(function (a, b) {
            if (a > b) {
                return -1;
            }
            if (a < b) {
                return 1;
            }
            return 0;
        });
    }
    return array;
}

export function sortByDate(
    array: any[],
    method: "by_day" | "past_days_by_day" | "full_month_by_day",
    key: string
): any[] | Record<string, any> {
    if (!Array.isArray(array)) {
        throw "input must be of type array";
    }
    switch (method) {
        case "by_day": {
            const dayObject: Record<string, any[]> = {};
            for (const item of array) {
                // construct the string that will be the name of the date
                const dateString = format("date", "yyyy-mm-dd", item[key]);
                if (!dayObject[dateString]) {
                    dayObject[dateString] = [];
                }
                // push the current event item to the object
                dayObject[dateString].push(item);
            }
            return dayObject;
        }
        case "past_days_by_day": {
            const dayObject: Record<string, any[]> = {};
            const dateToday = new Date();
            const dateNextStep = new Date(
                new Date().setMonth(dateToday.getMonth() - 1)
            );
            while (dateNextStep <= dateToday) {
                const dateString = format(
                    "date",
                    "yyyy-mm-dd",
                    dateNextStep.toDateString()
                );
                dayObject[dateString] = [];
                dateNextStep.setDate(dateNextStep.getDate() + 1);
            }
            for (const item of array) {
                // construct the string that will be the name of the date
                const dateString = format("date", "yyyy-mm-dd", item[key]);
                if (!dayObject[dateString]) {
                    continue;
                }
                // push the current event item to the object
                dayObject[dateString].push(item);
            }
            return dayObject;
        }
        case "full_month_by_day": {
            const dayObject: Record<string, any[]> = {};
            function getDaysInMonth(year: number, month: number) {
                return new Date(year, month, 0).getDate();
            }
            // extract the first entry of the results and set it as the basis for the sorting
            const rootDate = new Date(array.at(0)[key]);
            const rootYear = rootDate.getFullYear();
            const rootMonth = rootDate.getMonth() + 1;
            const rootMonthDayCount = getDaysInMonth(rootYear, rootMonth);
            // write all days of the current month into the object and initialize the array that will hold the events of each day
            let index = 0;
            while (index < rootMonthDayCount) {
                const dateString = format(
                    "date",
                    "yyyy-mm-dd",
                    `${rootYear}-${rootMonth}-${index + 1}`
                );
                dayObject[dateString] = [];
                index++;
            }
            for (const item of array) {
                // construct the string that will be the name of the date
                const dateString = format("date", "yyyy-mm-dd", item[key]);
                if (!dayObject[dateString]) {
                    continue;
                }
                // push the current event item to the object
                dayObject[dateString].push(item);
            }
            return dayObject;
        }
    }
}
