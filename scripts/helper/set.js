export default function(variable, value, options) {
    // check if the provided variable is a nested object path
    if (/\./gm.test(variable)) {
        const setProperty = (obj, path, value) => {
            const [head, ...rest] = path.split('.')
            return {
                ...obj,
                [head]: rest.length ? setProperty(obj[head], rest.join('.'), value) : value
            }
        }
        const updated = setProperty(this, variable, value)
        const keyFirst = variable.split(".").shift();
        this[keyFirst] = {...updated[keyFirst]}        
    } else {
        this[variable] = value
    }
    return ""
}