export default function (item, resource, options) {
    try {
        if (!resource) {
            throw "missing resource input"
        }
        if (item["_" + resource]) {
            return options.fn ? options.fn(this) : true
        } else {
            return options.inverse ? options.inverse(this) : false
        }
    } catch(error) {
        throw error
    }
}