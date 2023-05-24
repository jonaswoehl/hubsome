export default function() {
    const options = arguments[arguments.length -1];
    const operator = [...arguments].slice(0, -1);
    return eval(operator.join(""))
}