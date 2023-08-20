// Usage: {{#has invoice_status_data.id "===" 2}} ... {{else}} ... {{/has}}

export default function (condition1, operator, condition2, options) {
    switch (operator) {
        case "==":
            if (condition1 == condition2) {
                return options.fn(this);
            } else {
                return options.inverse(this);
            };
        case "===":
            if (condition1 === condition2) {
                return options.fn(this);
            } else {
                return options.inverse(this);
            };
        case "!=":
            if (condition1 != condition2) {
                return options.fn(this);
            } else {
                return options.inverse(this);
            };
        case "!==":
            if (condition1 !== condition2) {
                return options.fn(this);
            } else {
                return options.inverse(this);
            };
        case "<":
            if (condition1 < condition2) {
                return options.fn(this);
            } else {
                return options.inverse(this);
            };
        case "<=":
            if (condition1 <= condition2) {
                return options.fn(this);
            } else {
                return options.inverse(this);
            };
        case ">":
            if (condition1 > condition2) {
                return options.fn(this);
            } else {
                return options.inverse(this);
            };
        case ">=":
            if (condition1 >= condition2) {
                return options.fn(this);
            } else {
                return options.inverse(this);
            };
        case "&&":
            if (condition1 && condition2) {
                return options.fn(this);
            } else {
                return options.inverse(this);
            };
        case "||":
            if (condition1 || condition2) {
                return options.fn(this);
            } else {
                return options.inverse(this);
            };
        case "regex":
            const regex = new RegExp(condition2, "gm");
            if (regex.test(condition1)) {
                return options.fn(this);
            } else {
                return options.inverse(this);
            }
        default:
            return options.inverse(this);
    };
};
