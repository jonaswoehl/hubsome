/**
 *
 * @param {any[]} array
 * @param {string} key
 * @param {*} value
 * @param {import("@hubsome/types").HelperOptions} options
 * @returns
 */
export default function (array, key, value, options) {
    try {
        if (!Array.isArray(array)) {
            throw "expecting array as input";
        }
        if (Array.isArray(array)) {
            const result = array.find(function (item) {
                if (typeof item !== "object") {
                    return false;
                }
                return item[key] === value;
            });
            if (!result) {
                return "";
            }
            if (options.fn) {
                return options.fn(result);
            }
            return result;
        }
    } catch (error) {
        return "";
    }
}
