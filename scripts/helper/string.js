import Handlebars from "handlebars";

export default function(method, string, options) {
    try {
        let result = "";
        if (!method) {
            throw "no method provided"
        }
        if (!string || string === "") {
            return result
        }
        switch (method) {
            case "substring":
                if ("start" in options.hash && "end" in options.hash) {
                    result = string.substring(options.hash.start, options.hash.end)
                } else {
                    throw "no start and end provided"
                }
                break;
            case "replace":
                if (!options.hash.replacement) {
                    throw 'missing "replacement" hash'
                }
                result = string.replace(new RegExp(options.hash.selector, "gm"), options.hash.replacement)
                break;
            case "split":
                if (!options.hash.substring) {
                    throw 'missing "substring" hash'
                }
                result = string.split(options.hash.substring)
                break;
            case "encode":
                if (!options.hash.format) {
                    throw 'missing "format" hash'
                }
                switch (options.hash.format) {
                    case "base64":
                        result = Buffer.from(string).toString("base64");
                        break;
                }
            case "slice":
                if (!options.hash.from) {
                    throw 'missing "from" hash'
                }
                if (!options.hash.to) {
                    throw 'missing "to" hash'
                }
                result = string.slice(options.hash.from, options.hash.to)
                break;
            case "uppercase":
                result = string.toUpperCase();
                break;
            case "lowercase":
                result = string.toLowerCase();
                break;
        }
        return options.hash.safe_string ? new Handlebars.SafeString(result) : result;
    } catch(error) {
        return error
    }
}