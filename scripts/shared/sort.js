import { format } from "../helper/index.js";

/**
 *
 * @param {object} item
 * @param {string} selector
 * @returns
 */
function getSortProperty(item, selector) {
    if (!item) {
        return 0;
    }
    if (/\./gm.test(selector)) {
        let result = item;
        const split = selector.split(".");
        for (const item of split) {
            result = result[item];
        }
        return result;
    }
    return item[selector];
}

/**
 *
 * @param {any[]} array
 * @param {string} query
 * @returns {any[]} the sorted input array
 */
function sortByQuery(array, query) {
    try {
        if (/:/gm.test(query)) {
            const [sortKey, sortMethod] = query.split(":");
            switch (sortMethod) {
                case "descending":
                    array.sort(function (a, b) {
                        a = getSortProperty(a, sortKey);
                        b = getSortProperty(b, sortKey);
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
    } catch (error) {
        console.trace(error);
        throw error;
    }
}

/**
 *
 * @param {any[]} array
 * @param {"by_day" | "past_days_by_day" | "full_month_by_day"} method
 * @param {string} key e.g. created_at or updated_at
 * @returns {any[] | object} the sorted input
 */
function sortByDate(array, method, key) {
    try {
        if (!Array.isArray(array)) {
            throw "input must be of type array";
        }
        switch (method) {
            case "by_day": {
                const dayObject = {};
                for (const item of array) {
                    // construct the string that will be the name of the date
                    const dateString = format(
                        "date",
                        "yyyy-mm-dd",
                        item[key],
                        {}
                    );
                    if (!dayObject[dateString]) {
                        dayObject[dateString] = [];
                    }
                    // push the current event item to the object
                    dayObject[dateString].push(item);
                }
                return dayObject;
            }
            case "past_days_by_day": {
                const dayObject = {};
                const dateToday = new Date();
                const dateNextStep = new Date(
                    new Date().setMonth(dateToday.getMonth() - 1)
                );
                while (dateNextStep <= dateToday) {
                    dayObject[
                        format(
                            "date",
                            "yyyy-mm-dd",
                            dateNextStep.toDateString(),
                            {}
                        )
                    ] = [];
                    dateNextStep.setDate(dateNextStep.getDate() + 1);
                }
                for (const item of array) {
                    // construct the string that will be the name of the date
                    const dateString = format(
                        "date",
                        "yyyy-mm-dd",
                        item[key],
                        {}
                    );
                    if (!dayObject[dateString]) {
                        continue;
                    }
                    // push the current event item to the object
                    dayObject[dateString].push(item);
                }
                return dayObject;
            }
            case "full_month_by_day": {
                const dayObject = {};
                function getDaysInMonth(year, month) {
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
                        `${rootYear}-${rootMonth}-${index + 1}`,
                        {}
                    );
                    dayObject[dateString] = [];
                    index++;
                }
                for (const item of array) {
                    // construct the string that will be the name of the date
                    const dateString = format(
                        "date",
                        "yyyy-mm-dd",
                        item[key],
                        {}
                    );
                    if (!dayObject[dateString]) {
                        continue;
                    }
                    // push the current event item to the object
                    dayObject[dateString].push(item);
                }
                return dayObject;
            }
        }
    } catch (error) {
        throw error;
    }
}

export { sortByDate, sortByQuery };
