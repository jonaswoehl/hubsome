

export default function (method, format, value, options) {
    try {
        let result;
        if (arguments.length === 3) {
            value = arguments[1];
            options = arguments[2];
        }
        const localeStringOptions = {
            minimumFractionDigits: options.hash.decimal ?? 2,
            maximumFractionDigits: options.hash.decimal ?? 2
        }
        switch (method) {
            case "number":
                if (typeof value !== "number") {
                    value = parseFloat(value)
                }
                return value.toLocaleString("de-DE", localeStringOptions)
            case "currency":
                if (typeof value !== "number") {
                    value = parseFloat(value)
                }
                switch (format) {
                    case "eur":
                        localeStringOptions.style = "currency";
                        localeStringOptions.currency = "EUR";
                        return value.toLocaleString("de-DE", localeStringOptions);
                }
            case "date":
                // convert to date object
                let date;
                switch (typeof value) {
                    case "string":
                        switch (value) {
                            case "now":
                                date = new Date();
                                break;
                            case "month":
                                const monthDate = new Date(options.hash.year, parseInt(options.hash.month) - 1, "01");
                                const monthCurrentDayCount = new Date(monthDate.getFullYear(), monthDate.getMonth() - 1, 0).getDate();
                                const resultArray = [];
                                let i = 1;
                                while (i <= monthCurrentDayCount) {
                                    resultArray.push(new Date(monthDate.getFullYear(), monthDate.getMonth() - 1, i))
                                    i++;
                                }
                                return resultArray;
                            default:
                                date = new Date(value);
                                break;
                        };
                        break;
                    case "object":
                        date = new Date(value);
                        break;
                    case "undefined":
                        throw "invalid input"
                }
                // extract the individual information
                let year = date.getFullYear();
                let month = ("0" + (date.getMonth() + 1)).slice(-2);
                let day = ("0" + date.getDate()).slice(-2);
                let hour = ("0" + date.getHours()).slice(-2);
                let minute = ("0" + date.getMinutes()).slice(-2);
                let second = ("0" + date.getSeconds()).slice(-2);

                switch (format) {
                    case "dd":
                        result = day;
                    case "dd.mm.":
                        result = `${day}.${month}.`;
                    case "dd.mm.yyyy":
                        result = `${day}.${month}.${year}`;
                    case "dd.mm.yyyy hh:mm":
                        result = `${day}.${month}.${year} ${hour}:${minute}`;
                    case "yyyy-mm-dd":
                        result = `${year}-${month}-${day}`;
                    case "yy-mm-dd_hh-mm-ss":
                        result = `${year}-${month}-${day}_${hour}-${minute}-${second}`;
                    case "hh-mm-ss":
                        result = `${hour}-${minute}-${second}`;
                    case "hh:mm:ss":
                        result = `${hour}:${minute}:${second}`;
                    case "hh-mm":
                        result = `${hour}-${minute}`;
                    case "hh:mm":
                        result = `${hour}:${minute}`;
                    case "day_name":
                        const localeString = "locale" in options.hash ? options.hash.locale : "de-DE"
                        result = date.toLocaleDateString(localeString, {
                            weekday: "long"
                        })
                    case "original":
                        result = date;
                    default:
                        result = `${day}.${month}.${year}, ${hour}:${minute}:${second}`;
                };
                break;
            }
            return result
        } catch (error) {
            return error
        }
    }

function decimalDotToComma(value) {
    if (typeof value === "number") {
        value = value.toString()
    }
    return value.replace(/\.|\,/gm, function (match) {
        switch (match) {
            case ".":
                return ",";
            case ",":
                return ".";
        }
    });
}