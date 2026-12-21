import type { HelperScope } from "@types";
import type { HelperOptions, TimeUnit, FileUnit } from "@types";
import type { DateFormat } from "@src/scripts/shared/date.js";

import * as date from "@src/scripts/shared/date.js";
import hook from "@src/scripts/hook/index.js";

interface Options extends HelperOptions {
    hash: {
        raw?: boolean;
        decimal?: number;
    };
}

export const scope: HelperScope = "shared";

export default function (
    method: "file_size",
    format: FileUnit,
    value: number,
    options: Options | { hash: { raw: true }; decimal?: number }
): number;
export default function (
    method: "file_size",
    format: FileUnit,
    value: number,
    options?: Options
): string;
export default function (
    method: "time",
    format: TimeUnit,
    value: number,
    options: Options | { hash: { raw: true }; decimal?: number }
): number;
export default function (
    method: "time",
    format: TimeUnit,
    value: number,
    options: Options | { hash: { raw: true }; decimal?: number }
): number;
export default function (
    method: "time",
    format: TimeUnit,
    value: number,
    options?: Options
): string;
export default function (
    method: "date",
    format: DateFormat,
    value: Date | string,
    options?: Options
): string;
export default function (
    method: "number",
    format: undefined,
    value: number | string,
    options?: Options | { hash: { decimal?: number } }
): string;
export default function (
    method: "currency",
    format: DateFormat,
    value: number | string,
    options?: Options
): string;
export default function (
    method: "color",
    format: "hex" | "rgb",
    value: string,
    options?: Options
): string;
export default function (
    method:
        | "currency"
        | "number"
        | "file_size"
        | "date"
        | "time"
        | "uri"
        | "barcode"
        | "percent"
        | "color"
        | "json",
    format: FileUnit | string | undefined,
    value: Date | string | number,
    options?: Options | Record<string, any>
): string | number {
    try {
        let result;
        // a direct 3-argument call like format("file_size", "mb", value) has a plain
        // value (or nothing) in the third slot and must not be shifted
        const thirdArgument = arguments[2];
        const isHandlebarsShorthandCall =
            arguments.length === 3 &&
            Boolean(thirdArgument) &&
            typeof thirdArgument === "object" &&
            "hash" in thirdArgument;
        if (isHandlebarsShorthandCall) {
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
                    if (value instanceof Date) {
                        value = value.toString();
                    }
                    value = parseFloat(value);
                }
                return value.toLocaleString("de-DE", localeStringOptions);
            case "currency":
                if (typeof value !== "number") {
                    if (value instanceof Date) {
                        value = value.toString();
                    }
                    value = parseFloat(value);
                }
                // the iso code of the currency, e.g. eur or USD
                if (typeof format !== "string" || !/^[a-z]{3}$/i.test(format)) {
                    throw "invalid currency format";
                }
                return value.toLocaleString("de-DE", {
                    ...localeStringOptions,
                    style: "currency",
                    currency: format.toUpperCase()
                });
            case "file_size":
                if (typeof value !== "number") {
                    if (value instanceof Date) {
                        value = value.toString();
                    }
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
                    case "auto":
                    default:
                        unit = "mb";
                        if (megaByte > 1024) {
                            fileSizeConverted = megaByte / 1024;
                            unit = "gb";
                        } else if (megaByte < 1) {
                            fileSizeConverted = megaByte * 1024;
                            unit = "kb";
                        }
                        break;
                }
                return options?.hash?.raw
                    ? parseFloat(fileSizeConverted.toFixed(2))
                    : `${fileSizeConverted.toFixed(2)} ${unit}`;
            case "date":
                // convert to date object
                for (const item of ["month", "year"]) {
                    if (
                        !options?.hash?.[item] ||
                        typeof options.hash[item] === "number"
                    ) {
                        continue;
                    }
                    options.hash[item] = parseInt(options.hash[item]);
                }
                if (!format) {
                    throw "no date format provided";
                }
                // shown in the time zone of the visitor unless one is given: `timezone="Europe/Berlin"`
                result = date.format(
                    new Date(value),
                    format as DateFormat,
                    {
                        ...options?.hash,
                        timezone: options?.hash?.timezone
                            ?? options?.data?.root?.session?.timezone
                            ?? null
                    }
                );
                break;
            case "time":
                let timeConverted;
                if (typeof value !== "string") {
                    value = value.toString();
                }
                switch (format) {
                    case "ms":
                        result = value;
                        break;
                    case "s":
                        timeConverted = parseFloat(
                            (parseInt(value) / 1000).toFixed(2)
                        );
                        break;
                    case "min":
                        timeConverted = parseFloat(
                            (parseInt(value) / (1000 * 60)).toFixed(2)
                        );
                        break;
                    case "h":
                        timeConverted = parseFloat(
                            (parseInt(value) / (1000 * 60 * 60)).toFixed(2)
                        );
                        break;
                    default:
                        throw "invalid time format";
                }
                result = options?.hash?.raw
                    ? timeConverted
                    : `${timeConverted} ${format}`;
                break;
            case "uri":
                if (typeof value !== "string") {
                    value = value.toString();
                }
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
                    default:
                        throw `invalid uri method ${format}`;
                }
                break;
            case "barcode":
                if (!format) {
                    throw "missing barcode format";
                }
                if (typeof value !== "string") {
                    value = value.toString();
                }
                result = hook["render/barcode"](format, value, options?.hash);
                if (Buffer.isBuffer(result)) {
                    throw "can not use buffer as helper output";
                }
                break;
            case "json":
                result = JSON.stringify(value, null, 2);
                break;
            case "percent":
                if (typeof value !== "string") {
                    value = value.toString();
                }
                result = `${parseFloat((parseFloat(value) * 100).toFixed(2))} %`;
                break;
            case "color":
                function hexToRgb(hex: string) {
                    // Expand shorthand form (e.g. "03F") to full form (e.g. "0033FF")
                    const shorthandRegex = /^#?([a-f\d])([a-f\d])([a-f\d])$/i;
                    hex = hex.replace(shorthandRegex, function (m, r, g, b) {
                        return r + r + g + g + b + b;
                    });

                    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
                    return result ? {
                        r: parseInt(result[1]!, 16),
                        g: parseInt(result[2]!, 16),
                        b: parseInt(result[3]!, 16)
                    } : null;
                }
                switch (format) {
                    case "rgb":
                        if (typeof value !== "string") {
                            throw "hex must be of type string"
                        }
                        const components = hexToRgb(value);
                        return `rgb(${components?.r}, ${components?.g}, ${components?.b})`
                }
                break;
            default:
                throw `unsupported method ${method}`;
        }
        if (!result) {
            throw "no result found";
        }
        return result;
    } catch (error) {
        return "";
    }
}

/**
 * converts a number or string in the format 1.000,00 to 1,000.00
 */
function decimalDotToComma(value: string | number): string {
    if (typeof value === "number") {
        value = value.toString();
    }
    return value.replace(/\.|\,/gm, function (match: string): string {
        switch (match) {
            case ".":
                return ",";
            case ",":
                return ".";
            default:
                throw `invalid character match ${match}`;
        }
    });
}
