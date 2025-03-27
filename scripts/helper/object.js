/**
 *
 * @param {"keys"} method
 * @param {object} object
 * @param {import("@hubsome/types").HelperOptions} options
 * @returns {*}
 */
export default function (method, object, options) {
    try {
        if (!object) {
            throw "no object provided";
        }
        if (typeof object !== "object") {
            throw "invalid object provided";
        }
        switch (method) {
            case "keys":
                if (options.hash.output) {
                    switch (options.hash.output) {
                        case "length":
                            return Object.keys(object).length;
                    }
                }
                return Object.keys(object);
            default:
                throw "unsupported method";
        }
    } catch (error) {
        return "";
    }
}
