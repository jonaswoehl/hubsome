import Handlebars from "handlebars";

/**
 *
 * @param {"substring" | "replace" | "split" | "encode" | "slice" | "uppercase" | "lowercase" | "limit"} method
 * @param {string} string
 * @param {import("@hubsome/types").HelperOptions} options
 * @returns {string | string[] | import("handlebars/runtime").SafeString}
 */
export default function (method, string, options) {
    try {
        if (!method) {
            throw "no method provided";
        }

        /** @type {string | string[]} */
        let result = "";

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
                if (string.length <= options.hash.length) {
                    result = string;
                    break;
                }
                switch (options.hash.type) {
                    case "word":
                        for (const item of string.split(" ")) {
                            if ((result.length + item.length + 1) <= options.hash.length) {
                                result += ` ${item}`
                            }
                        }
                        result += ` ${options.hash.suffix}`
                        break;
                    default:
                        result = string.slice(0, options.hash.length);
                        break;
                }
                break;
        }
        return typeof string === "string" && options.hash.safe_string
            ? new Handlebars.SafeString(result)
            : result;
    } catch (error) {
        return error;
    }
}
