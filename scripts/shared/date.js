/**
 * @typedef {object} GroupInput
 * @property {string} created_at
 * @property {Object.<string,any>} [additionalProperties]
 */

/**
 *
 * @param {object[]} results a collection of resource datasets
 * @param {"day"} groupBy
 * @returns
 */
function group(results, groupBy) {
    switch (groupBy) {
        case "day":
            // initialize the necessary variables
            const dayObject = {};

            /**
             * gets the amount of days in a given year and month
             * @param {number} year
             * @param {number} month
             * @returns {number} the amount of days
             */
            function getDaysInMonth(year, month) {
                return new Date(year, month, 0).getDate();
            }
            // extract the first entry of the results and set it as the basis for the sorting
            const rootDate = new Date(results[0].created_at);
            const rootYear = rootDate.getFullYear();
            const rootMonth = rootDate.getMonth() + 1;
            const rootMonthDayCount = getDaysInMonth(rootYear, rootMonth);
            // write all days of the current month into the object and initialize the array that will hold the events of each day
            for (let i = 0; i < rootMonthDayCount; i++) {
                dayObject[
                    format(
                        rootYear + "-" + rootMonth + "-" + (i + 1),
                        "yyyy-mm-dd"
                    )
                ] = [];
            }
            for (const resultItem of results) {
                // construct the string that will be the name of the date
                let dateString = format(resultItem.created_at, "yyyy-mm-dd");
                if (dayObject[dateString]) {
                    // push the current event item to the object
                    dayObject[dateString].push(resultItem);
                }
            }
            return dayObject;
            break;
    }
}

/**
 * @typedef {object} SortToDateInput
 * @property {number} [total]
 * @property {number} [value]
 * @property {string} created_at
 * @property {Object.<string,any>} [additionalProperties]
 */

/**
 * @typedef {object} SortToDateDataset
 * @property {Date} date
 * @property {number} value
 * @property {number} value_average
 * @property {number} amount
 */

/**
 * calculates sums and averages of the resource dataset input per date of the given date list
 * @param {SortToDateInput[]} results
 * @param {(Date|string)[]} dateArray
 * @returns {SortToDateDataset[]}
 */
function sortToDate(results, dateArray) {
    const result = [];
    for (const date of dateArray) {
        const resultItem = {
            date: date,
            value: 0,
            value_average: 0,
            amount: 0
        };
        for (const item of results) {
            if (!item.total) {
                continue;
            }
            if (
                new Date(date).toDateString() ===
                new Date(item.created_at).toDateString()
            ) {
                resultItem.value += item.total;
                resultItem.amount++;
            }
        }
        result.push(resultItem);
    }
    for (const resultItem of result) {
        (resultItem.value = parseFloat(resultItem.value.toFixed(2))),
            (resultItem.value_average = parseFloat(
                (resultItem.value / resultItem.amount).toFixed(2)
            ));
    }
    sortAscending(result);

    /**
     *
     * @param {SortToDateDataset[]} result
     */
    function sortAscending(result) {
        // sort by date ascending
        result.sort(function (a, b) {
            if (new Date(a.date) > new Date(b.date)) {
                return 1;
            } else {
                return -1;
            }
        });
    }
    return result;
}

/**
 * gets all dates between a start and end date by the defined granularity
 * @param {Date|string} dateStart
 * @param {Date|string} dateEnd
 * @param {"day"} [granularity] defaults to day
 * @returns {Date[]}
 */
function getDateSteps(dateStart, dateEnd, granularity) {
    const label = [];
    switch (granularity) {
        case "day":
        default:
            getDays(new Date(dateStart), new Date(dateEnd));

            /**
             * iterates one step for every day between the start and end date and fills the label array
             * @param {Date|string} dateStart
             * @param {Date|string} dateEnd
             */
            function getDays(dateStart, dateEnd) {
                let currentDate = dateStart;
                while (currentDate <= dateEnd) {
                    label.push(currentDate);
                    currentDate = new Date(currentDate);
                    currentDate = new Date(
                        currentDate.setDate(currentDate.getDate() + 1)
                    );
                }
            }
            break;
    }
    return label;
}

/**
 *
 * @param {Date | string} value
 * @param {"dd" | "mm" | "yyyy" | "dd.mm." | "dd.mm.yyyy" | "dd.mm.yyyy hh:mm" | "yyyy-mm-dd" | "yy-mm-dd_hh-mm-ss" | "yyyy-mm-dd hh:mm:ss" | "hh-mm-ss" | "hh:mm:ss" | "hh-mm" | "hh:mm" | "day_name" | "original"} [format]
 * @param {object} [options]
 * @param {number} [options.year]
 * @param {number} [options.month]
 * @param {"word"} [options.output]
 * @returns
 */
function format(value, format, options) {
    let result;
    let date;
    switch (typeof value) {
        case "string":
            switch (value) {
                case "now":
                    date = new Date();
                    break;
                case "month":
                    if (!options?.year) {
                        throw "missing year option";
                    }
                    if (!options?.month) {
                        throw "missing month option";
                    }
                    const monthDate = new Date(
                        options.year,
                        options.month - 1,
                        1
                    );
                    const monthCurrentDayCount = new Date(
                        monthDate.getFullYear(),
                        monthDate.getMonth() - 1,
                        0
                    ).getDate();
                    const resultArray = [];
                    let i = 1;
                    while (i <= monthCurrentDayCount) {
                        resultArray.push(
                            new Date(
                                monthDate.getFullYear(),
                                monthDate.getMonth() - 1,
                                i
                            )
                        );
                        i++;
                    }
                    return resultArray;
                default:
                    date = new Date(value);
                    break;
            }
            break;
        case "object":
            date = new Date(value);
            break;
        default:
            throw `invalid input format ${typeof value}`;
    }
    // extract the individual information
    const year = date.getFullYear();
    let month = ("0" + (date.getMonth() + 1)).slice(-2);
    const day = ("0" + date.getDate()).slice(-2);
    const hour = ("0" + date.getHours()).slice(-2);
    const minute = ("0" + date.getMinutes()).slice(-2);
    const second = ("0" + date.getSeconds()).slice(-2);

    switch (options?.output) {
        case "word":
            month = date.toLocaleString("default", {
                month: "short"
            });
            break;
    }

    switch (format) {
        case "dd":
            result = day;
            break;
        case "mm":
            result = month;
            break;
        case "yyyy":
            result = year;
            break;
        case "dd.mm.":
            result = `${day}.${month}.`;
            break;
        case "dd.mm.yyyy":
            result = `${day}.${month}.${year}`;
            break;
        case "dd.mm.yyyy hh:mm":
            result = `${day}.${month}.${year} ${hour}:${minute}`;
            break;
        case "yyyy-mm-dd":
            result = `${year}-${month}-${day}`;
            break;
        case "yy-mm-dd_hh-mm-ss":
            result = `${year}-${month}-${day}_${hour}-${minute}-${second}`;
            break;
        case "yyyy-mm-dd hh:mm:ss":
            result = `${year}-${month}-${day} ${hour}:${minute}:${second}`;
            break;
        case "hh-mm-ss":
            result = `${hour}-${minute}-${second}`;
            break;
        case "hh:mm:ss":
            result = `${hour}:${minute}:${second}`;
            break;
        case "hh-mm":
            result = `${hour}-${minute}`;
            break;
        case "hh:mm":
            result = `${hour}:${minute}`;
            break;
        case "day_name":
            const localeString = options?.locale ?? "de-DE";
            result = date.toLocaleDateString(localeString, {
                weekday: "long"
            });
            break;
        case "original":
            result = date;
            break;
        default:
            result = `${day}.${month}.${year}, ${hour}:${minute}:${second}`;
            break;
    }
    return result;
}

export { format, group, sortToDate, getDateSteps };
