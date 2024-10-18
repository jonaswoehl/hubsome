export default function(variable, value, options) {
    if (arguments.length === 2) {
        if (!options.fn) {
            throw "if only one argument is passed to the {{set}} helper, it must be invoked as block helper"
        }
        value = options.fn(this)
    }
    // check if the provided variable is a nested object path
    const context = options.hash.this ?? this;
    if (/\./gm.test(variable)) {
        const setProperty = function(obj, path, value) {
            const [head, ...rest] = path.split('.')
            return {
                ...obj,
                [head]: rest.length ? setProperty(obj[head], rest.join('.'), value) : value
            }
        }
        const updated = setProperty(context, variable, value)
        const keyFirst = variable.split(".").shift();
        context[keyFirst] = {
            ...updated[keyFirst]
        }
    } else {
        context[variable] = value;
    }
    return ""
}