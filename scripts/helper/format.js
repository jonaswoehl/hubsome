

export default function (method, format, value, options) {
    try {
        let result;
        if (arguments.length === 3) {
            value = arguments[1];
            options = arguments[2];
        }
        if (!value) {
            throw `invalid value ${value}`
        }
        const localeStringOptions = {
            minimumFractionDigits: options?.hash?.decimal ?? 2,
            maximumFractionDigits: options?.hash?.decimal ?? 2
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
            case "file_size":
                const megaByte = value / (1024 * 1024);
                // default
                let fileSizeConverted = megaByte;
                let unit = format ?? "mb";
                switch (format) {
                    case "mb":
                        break;
                    case "gb":
                        fileSizeConverted = megaByte / 1024;
                        unit = "gb";
                        break;
                    case "kb":
                        fileSizeConverted = megaByte * 1024;
                        unit = "kb";
                        break;
                    default:
                        if (megaByte > 1024) {
                          fileSizeConverted = megaByte / 1024;
                          unit = "gb";
                        } else if (megaByte < 1 ) {
                          fileSizeConverted = megaByte * 1024;
                          unit = "kb";
                        }
                        break;
                }
                return fileSizeConverted.toFixed(2) + " " + unit;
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
                const year = date.getFullYear();
                const month = ("0" + (date.getMonth() + 1)).slice(-2);
                const day = ("0" + date.getDate()).slice(-2);
                const hour = ("0" + date.getHours()).slice(-2);
                const minute = ("0" + date.getMinutes()).slice(-2);
                const second = ("0" + date.getSeconds()).slice(-2);

                switch (format) {
                    case "dd":
                        result = day;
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
                        const localeString = options?.hash?.locale ?? "de-DE"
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
                };
                break;
            }
            return result
        } catch (error) {
            console.log(error)
            return ""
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