import type { HelperScope } from "@types";
import type { HelperOptions } from "@types";

import Handlebars, { type SafeString } from "handlebars";

export const scope: HelperScope = "shared";

export default function (
    method:
        | "substring"
        | "replace"
        | "split"
        | "encode"
        | "slice"
        | "uppercase"
        | "lowercase"
        | "limit"
        | "raw",
    string: string,
    options: HelperOptions<{
        limit?: number;
        prefix?: string;
        suffix?: string;
        start?: number;
        end?: number;
        selector?: string;
        replacement?: string;
        substring?: string;
        from?: number;
        to?: number;
        length?: number;
        type?: string;
        safe_string?: boolean;
    }>
): string | string[] | SafeString {
    if (!method) {
        throw "no method provided";
    }

    let result: string | string[] = "";

    if (!string || string === "") {
        return result;
    }

    switch (method) {
        case "substring":
            if ("start" in options.hash === false) {
                throw 'missing "start" hash';
            }
            if ("end" in options.hash === false) {
                throw 'missing "end" hash';
            }
            result = string.substring(options.hash.start, options.hash.end);
            break;
        case "replace":
            if ("replacement" in options.hash === false) {
                throw 'missing "replacement" hash';
            }
            if (!options.hash.selector) {
                throw 'missing "selector" hash';
            }
            result = string.replace(
                new RegExp(options.hash.selector, "gm"),
                options.hash.replacement
            );
            break;
        case "split":
            if ("substring" in options.hash === false) {
                throw 'missing "substring" hash';
            }
            result = string.split(options.hash.substring);
            break;
        case "encode":
            if ("format" in options.hash === false) {
                throw 'missing "format" hash';
            }
            switch (options.hash.format) {
                case "base64":
                    result = Buffer.from(string).toString("base64");
                    break;
            }
        case "slice":
            if ("from" in options.hash === false) {
                throw 'missing "from" hash';
            }
            result = string.slice(options.hash.from, options.hash.to);
            break;
        case "uppercase":
            result = string.toUpperCase();
            break;
        case "lowercase":
            result = string.toLowerCase();
            break;
        case "limit":
                if (!options.hash.length) {
                    throw 'missing "length" hash';
                }
            if (string.length <= options.hash.length) {
                result = string;
                break;
            }
            switch (options.hash.type) {
                case "word":
                    if (!options.hash.length) {
                        throw 'missing "length" hash';
                    }
                    for (const item of string.split(" ")) {
                        if (
                            result.length + item.length + 1 <=
                            options.hash.length
                        ) {
                            result += ` ${item}`;
                        }
                    }
                    break;
                default:
                    result = string.slice(0, options.hash.length);
                    break;
            }
            if (options.hash.prefix) {
                result = `${options.hash.prefix} ${result}`;
            }
            if (options.hash.suffix) {
                result += ` ${options.hash.suffix}`;
            }
            break;
        case "raw":
            return Handlebars.Utils.escapeExpression(string).replace(/\r?\n/g, '&#10;')
        default:
            throw "invalid method";
    }
    return typeof string === "string" && options.hash.safe_string
        ? new Handlebars.SafeString(result as string)
        : result;
}
