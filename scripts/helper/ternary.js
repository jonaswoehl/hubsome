/**
 *
 * @param {boolean} condition
 * @param {*} trueValue
 * @param {*} falseValue
 * @returns {*}
 */
export default function (condition, trueValue, falseValue) {
    if (arguments.length === 3) {
        condition = arguments[0]
        trueValue = arguments[0]
        falseValue = arguments[1]
    }
    return condition ? trueValue : falseValue;
}
