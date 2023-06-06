export default function() {
    const options = arguments[arguments.length -1];
    const operator = [...arguments].slice(0, -1);
    let result = eval(operator.join(""));
    if (options.hash.decimal) {
        result = result.toFixed(options.hash.decimal)
    }
    if (options.hash.round && options.hash.round === "down") {
        result = Math.floor(result)
    }
    return result
}