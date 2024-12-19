/**
 * 
 * @param {*} condition1 
 * @param {"==" | "===" | "!=" | "!==" | "<" | "<=" | ">" | ">=" | "&&" | "||" | "regex"} operator 
 * @param {*} condition2 
 * @param {import("@hubsome/types").HelperOptions} options
 * @returns {string | boolean}
 */
export default function (condition1, operator, condition2, options) {
    let passes = false;
    switch (operator) {
        case "==":
            if (condition1 == condition2) {
                passes = true
            }
            break;
        case "===":
            if (condition1 === condition2) {
                passes = true
            };
            break;
        case "!=":
            if (condition1 != condition2) {
                passes = true
            };
            break;
        case "!==":
            if (condition1 !== condition2) {
                passes = true
            };
            break;
        case "<":
            if (condition1 < condition2) {
                passes = true
            };
            break;
        case "<=":
            if (condition1 <= condition2) {
                passes = true
            };
            break;
        case ">":
            if (condition1 > condition2) {
                passes = true
            };
            break;
        case ">=":
            if (condition1 >= condition2) {
                passes = true
            };
            break;
        case "&&":
            if (condition1 && condition2) {
                passes = true
            };
            break;
        case "||":
            if (condition1 || condition2) {
                passes = true
            };
            break;
        case "regex":
            const regex = new RegExp(condition2, "gm");
            if (regex.test(condition1)) {
                passes = true
            }
            break;
    }
    if (passes) {
        if (typeof options.fn === "function") {
            return options.fn(this)
        }
    } else {
        if (typeof options.inverse === "function") {
            return options.inverse(this)
        }
    }
    return passes
};
