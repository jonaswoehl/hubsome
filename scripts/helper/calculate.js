/**
 * @param {...(string | number)} calculationComponents
 * @returns {number | null} the calulcation result
 */
export default function () {
    try {
        const options = arguments[arguments.length - 1];
        const operator = [...arguments].slice(0, -1).filter(function (item) {
            return !["", null, undefined].includes(item);
        });
        let result = eval(operator.join(""));
        if (options.hash.decimal) {
            result = result.toFixed(options.hash.decimal);
        }
        if (options.hash.round && options.hash.round === "down") {
            result = Math.floor(result);
        }
        return result;
    } catch (error) {
        return null;
    }
}
