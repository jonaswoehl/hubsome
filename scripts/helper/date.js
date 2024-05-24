import { group, sortToDate, getDateSteps } from "../shared/date.js";

export default function (method, value, options) {
    let date;
    switch (method) {
        case "group":
            date = group(value, options.hash.by ?? "day");
            break;
        case "sort":
            date = sortToDate(value, getDateSteps(options.hash.from, options.hash.to, options.hash.by ?? "day"));
            break;
        case "new":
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
            break;
    }
    return date
}