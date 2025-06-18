import * as date from "../shared/date.js";
import hook from "../hook/index.js";

/**
 *
 * @param {string} method
 * @param {string} format
 * @param {string | number} value
 * @param {object} options
 * @returns
 */
export default function (method, format, value, options) {
    try {
        let result;
        if (arguments.length === 3) {
            value = arguments[1];
            options = arguments[2];
        }
        if (value === undefined || value === null) {
            throw `invalid value ${value}`;
        }
        const localeStringOptions = {
            minimumFractionDigits: options?.hash?.decimal ?? 2,
            maximumFractionDigits: options?.hash?.decimal ?? 2
        };
        switch (method) {
            case "number":
                if (typeof value !== "number") {
                    value = parseFloat(value);
                }
                return value.toLocaleString("de-DE", localeStringOptions);
            case "currency":
                if (typeof value !== "number") {
                    value = parseFloat(value);
                }
                switch (format) {
                    case "eur":
                        localeStringOptions.style = "currency";
                        localeStringOptions.currency = "EUR";
                        return value.toLocaleString(
                            "de-DE",
                            localeStringOptions
                        );
                }
            case "file_size":
                if (typeof value !== "number") {
                    value = parseFloat(value);
                }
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
                        } else if (megaByte < 1) {
                            fileSizeConverted = megaByte * 1024;
                            unit = "kb";
                        }
                        break;
                }
                return options.hash?.raw ? parseFloat(fileSizeConverted.toFixed(2)) : `${fileSizeConverted.toFixed(2)} ${unit}`;
            case "date":
                // convert to date object
                for (const item of ["month", "year"]) {
                    if (
                        !options.hash?.[item] ||
                        typeof options.hash[item] === "number"
                    ) {
                        continue;
                    }
                    options.hash[item] = parseInt(options.hash[item]);
                }
                result = date.format(new Date(value), format, options.hash);
                break;
            case "time": 
                let timeConverted;
                switch (format) {
                    case "ms":
                        result = value;
                        break;
                    case "s":
                        timeConverted = parseFloat((parseInt(value) / 1000).toFixed(2));
                        break;
                    case "min":
                        timeConverted = parseFloat((parseInt(value) / (1000 * 60)).toFixed(2));
                        break;
                    case "h":
                        timeConverted = parseFloat((parseInt(value) / (1000 * 60 * 60)).toFixed(2));
                        break;
                }
                result = options.hash?.raw ? timeConverted : `${timeConverted} ${format}`
                break;
            case "uri":
                switch (format) {
                    case "encode":
                        result = encodeURI(value.toString());
                        break;
                    case "decode":
                        result = decodeURI(value.toString());
                        break;
                    case "encode_component":
                        result = encodeURIComponent(value);
                        break;
                    case "decode_component":
                        result = decodeURIComponent(value.toString());
                        break;
                }
                break;
            case "barcode":
                result = hook["render/barcode"](format, value, options.hash);
                break;
            case "percent":
                result = `${parseFloat((parseFloat(value) * 100).toFixed(2))} %`
                break;
            default:
                throw `unsupported method ${method}`;
        }
        return result;
    } catch (error) {
        return "";
    }
}

function decimalDotToComma(value) {
    if (typeof value === "number") {
        value = value.toString();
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
