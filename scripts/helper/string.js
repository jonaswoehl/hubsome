export default function(method, string, options) {
    try {
        let result;
        if (!method) {
            throw "no method provided"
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
                if ("replacement" in options.hash) {
                    result = string.replace(new RegExp(options.hash.selector, "gm"), options.hash.replacement)
                }
                break;
            case "split":
                result = string.split(options.hash.substring)
                break;
            case "encode":
                switch (options.hash.format) {
                    case "base64":
                        result = Buffer.from(string).toString("base64");
                        break;
                }
        }
        return result;
    } catch(error) {
        return error
    }
}