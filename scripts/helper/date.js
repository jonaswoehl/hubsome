import { group, sortToDate, getDateSteps } from "../shared/date.js";

/**
 *
 * @param {string} method
 * @param {string | Date | (string | Date | object)[] | import("../shared/date.js").SortToDateInput} value
 * @param {import("@hubsome/types").HelperOptions} options
 * @returns {string | object | Date}
 */
export default function (method, value, options) {
    switch (method) {
        case "group":
            if (!Array.isArray(value)) {
                throw "date input must be of type array";
            }
            return group(value, options.hash.by ?? "day");
        case "sort":
            if (!Array.isArray(value)) {
                throw "date input must be of type array";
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
            }
            return date;
        default:
            throw "unsupported method";
    }
}
