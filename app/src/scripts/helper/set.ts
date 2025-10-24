import type { HelperOptions } from "@types";

export default function (
    this: any,
    variable: string,
    value: any,
    options: HelperOptions
): void {
    if (arguments.length === 2) {
        if (!options.fn) {
            throw "if only one argument is passed to the {{set}} helper, it must be invoked as block helper";
        }
        value = options.fn(this);
    }
    // check if the provided variable is a nested object path
    const context = options.hash.this ?? this;
    if (/\./gm.test(variable)) {
        const setProperty = (
            obj: Record<string, any>,
            path: string,
            value: any
        ): Record<string, any> => {
            const [head, ...rest] = path.split(".");
            if (typeof head !== "string") {
                throw "";
            }
            return {
                ...obj,
                [head]: rest.length
                    ? setProperty(obj[head], rest.join("."), value)
                    : value
            };
        };
        const updated = setProperty(context, variable, value);
        const keyFirst = variable.split(".").shift();
        if (!keyFirst) {
            throw "cant find first key of nested selector";
        }
        context[keyFirst] = {
            ...updated[keyFirst]
        };
    } else {
        context[variable] = value;
    }
}
