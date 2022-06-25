export default function(array, key, value, options) {
    if (Array.isArray(array)) {
        let index = array.findIndex(function(item) {
            if (typeof item == "object") {
                return item[key] == value
            } else {
                return false
            }
        })
        if (index !== -1) {
            return options.fn(array[index])
        } else {
            return ""
        }
    }
}