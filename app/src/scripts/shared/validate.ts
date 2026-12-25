import { StatusError } from "./status.js";

type ValidateOption = {
    /** the reason of the error (422) - e.g. `backup_invalid` for the hook of a domain */
    reason?: string;
    /** none throws instead of being null */
    required?: boolean;
};

type Required = { required: true };

type TextOption = ValidateOption & {
    /** the most characters the text may have, after it was trimmed */
    max?: number;
};

type NumberOption = ValidateOption & {
    min?: number;
    max?: number;
};

/**
 * whether a value is none: nothing, or a text that is blank - which throws if the value is required
 */
function isEmpty(value: unknown, name: string, option: ValidateOption): boolean {
    const empty = value === null || value === undefined || (typeof value === "string" && value.trim() === "");
    if (empty && option.required) {
        throw invalid(`${name} is missing`, option);
    }
    return empty;
}

/**
 * the error of a value that is invalid
 */
function invalid(message: string, option: ValidateOption): StatusError {
    return new StatusError(422, option.reason ?? "value_invalid", message);
}

/**
 * a text, trimmed - null for none or a blank one. a number becomes its text, as a number input sends one, anything
 * else throws, as does a text longer than `max`
 */
export function toText(value: unknown, name: string, option: TextOption & Required): string;
export function toText(value: unknown, name: string, option?: TextOption): string | null;
export function toText(value: unknown, name: string, option: TextOption = {}): string | null {
    if (isEmpty(value, name, option)) {
        return null;
    }
    if (typeof value === "number" && Number.isFinite(value)) {
        return String(value);
    }
    if (typeof value !== "string") {
        throw invalid(`${name} is a text`, option);
    }
    const text = value.trim();
    if (option.max !== undefined && text.length > option.max) {
        throw invalid(`${name} is a text of at most ${option.max} characters`, option);
    }
    return text;
}

/**
 * a number - null for none or a blank text. a text is read as a number, with a decimal comma as well, so "5" and
 * "1,5" are numbers. anything else throws, as does a number outside of `min` and `max` - and with `integer` one with
 * decimals
 */
function readNumber(value: unknown, name: string, option: NumberOption, integer: boolean): number | null {
    if (isEmpty(value, name, option)) {
        return null;
    }
    const kind = integer ? "whole number" : "number";
    const number = typeof value === "number" ? value : typeof value === "string" ? Number(value.trim().replace(",", ".")) : NaN;
    if (!Number.isFinite(number) || (integer && !Number.isInteger(number))) {
        throw invalid(`${name} is a ${kind}`, option);
    }
    if ((option.min !== undefined && number < option.min) || (option.max !== undefined && number > option.max)) {
        throw invalid(`${name} is a ${kind} from ${option.min ?? "-∞"} to ${option.max ?? "∞"}`, option);
    }
    return number;
}

/**
 * a number, as `readNumber` reads it
 */
export function toNumber(value: unknown, name: string, option: NumberOption & Required): number;
export function toNumber(value: unknown, name: string, option?: NumberOption): number | null;
export function toNumber(value: unknown, name: string, option: NumberOption = {}): number | null {
    return readNumber(value, name, option, false);
}

/**
 * a whole number, as `readNumber` reads it - one with decimals throws
 */
export function toInteger(value: unknown, name: string, option: NumberOption & Required): number;
export function toInteger(value: unknown, name: string, option?: NumberOption): number | null;
export function toInteger(value: unknown, name: string, option: NumberOption = {}): number | null {
    return readNumber(value, name, option, true);
}
