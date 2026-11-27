import type { HelperScope } from "@types";

export const scope: HelperScope = "shared";

export default function (
    condition: boolean,
    trueValue: any,
    falseValue: any
): any {
    if (arguments.length === 3) {
        condition = arguments[0];
        trueValue = arguments[0];
        falseValue = arguments[1];
    }
    return condition ? trueValue : falseValue;
}
