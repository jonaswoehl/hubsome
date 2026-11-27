import type { HelperScope } from "@types";
import type { HelperOptions } from "@types";

export const scope: HelperScope = "shared";

export default function (
    this: any,
    condition1: any,
    operator:
        | "=="
        | "==="
        | "!="
        | "!=="
        | "<"
        | "<="
        | ">"
        | ">="
        | "&&"
        | "||"
        | "regex",
    condition2: any,
    options: HelperOptions
): string | boolean {
    let passes = false;
    switch (operator) {
        case "==":
            if (condition1 == condition2) {
                passes = true;
            }
            break;
        case "===":
            if (condition1 === condition2) {
                passes = true;
            }
            break;
        case "!=":
            if (condition1 != condition2) {
                passes = true;
            }
            break;
        case "!==":
            if (condition1 !== condition2) {
                passes = true;
            }
            break;
        case "<":
            if (condition1 < condition2) {
                passes = true;
            }
            break;
        case "<=":
            if (condition1 <= condition2) {
                passes = true;
            }
            break;
        case ">":
            if (condition1 > condition2) {
                passes = true;
            }
            break;
        case ">=":
            if (condition1 >= condition2) {
                passes = true;
            }
            break;
        case "&&":
            if (condition1 && condition2) {
                passes = true;
            }
            break;
        case "||":
            if (condition1 || condition2) {
                passes = true;
            }
            break;
        case "regex":
            const regex = new RegExp(condition2, "gm");
            if (regex.test(condition1)) {
                passes = true;
            }
            break;
    }
    if (passes) {
        if (typeof options.fn === "function") {
            return options.fn(this);
        }
    } else {
        if (typeof options.inverse === "function") {
            return options.inverse(this);
        }
    }
    return passes;
}
