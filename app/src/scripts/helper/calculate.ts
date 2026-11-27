import type { HelperScope } from "@types";

type Token = { type: "number"; value: number } | { type: "operator"; value: string };

/**
 * the tokens of an expression - null if it holds anything but numbers (with decimals and exponent), `+ - * / %`,
 * parentheses and whitespace. nothing of it is ever run as code, so a value a visitor entered can not do harm
 */
function tokenize(expression: string): Token[] | null {
    const token: Token[] = [];
    const pattern = /\s*(?:(\d+(?:\.\d*)?(?:e[+-]?\d+)?|\.\d+(?:e[+-]?\d+)?)|([-+*/%()]))\s*/giy;
    let index = 0;
    while (index < expression.length) {
        pattern.lastIndex = index;
        const match = pattern.exec(expression);
        if (!match || match[0].length === 0) {
            return null;
        }
        token.push(match[1] !== undefined
            ? { type: "number", value: Number(match[1]) }
            : { type: "operator", value: match[2]! });
        index = pattern.lastIndex;
    }
    return token;
}

/**
 * evaluates the tokens with the precedence of javascript: parentheses, signs, then `* / %`, then `+ -`, each from left
 * to right. throws on an expression that is not complete, e.g. `2 *` or `(1`
 */
function evaluate(token: Token[]): number {
    let position = 0;
    const peek = () => token[position];
    const isOperator = (value: string) => {
        const item = peek();
        return item?.type === "operator" && item.value === value;
    };

    function expression(): number {
        let result = term();
        while (isOperator("+") || isOperator("-")) {
            const operator = (token[position++] as { value: string }).value;
            const value = term();
            result = operator === "+" ? result + value : result - value;
        }
        return result;
    }

    function term(): number {
        let result = factor();
        while (isOperator("*") || isOperator("/") || isOperator("%")) {
            const operator = (token[position++] as { value: string }).value;
            const value = factor();
            result = operator === "*" ? result * value : operator === "/" ? result / value : result % value;
        }
        return result;
    }

    function factor(): number {
        if (isOperator("+") || isOperator("-")) {
            const sign = (token[position++] as { value: string }).value;
            const value = factor();
            return sign === "-" ? -value : value;
        }
        if (isOperator("(")) {
            position++;
            const value = expression();
            if (!isOperator(")")) {
                throw "missing closing parenthesis";
            }
            position++;
            return value;
        }
        const item = token[position++];
        if (item?.type !== "number") {
            throw "expecting a number";
        }
        return item.value;
    }

    const result = expression();
    if (position < token.length) {
        throw "unexpected token";
    }
    return result;
}

export const scope: HelperScope = "shared";

/**
 * the result of an arithmetic expression, made of its arguments - joined, empty ones left out. only numbers,
 * `+ - * / %`, parentheses and signs are allowed; anything else gives null. `decimal` rounds to that many decimals (as
 * text), `round="down"` rounds down
 * usage: {{calculate price "*" quantity decimal=2}}, {{calculate @index "+1"}}, {{calculate (concat a "/" b "* 100")}}
 */
export default function () {
    try {
        const options = arguments[arguments.length - 1];
        const operand = [...arguments].slice(0, -1).filter(function (item) {
            return !["", null, undefined].includes(item);
        });
        const token = tokenize(operand.join(""));
        if (!token || token.length === 0) {
            return null;
        }
        let result: number | string = evaluate(token);
        if (options.hash.decimal) {
            result = result.toFixed(options.hash.decimal);
        }
        if (options.hash.round && options.hash.round === "down") {
            result = Math.floor(Number(result));
        }
        return result;
    } catch (error) {
        return null;
    }
}
