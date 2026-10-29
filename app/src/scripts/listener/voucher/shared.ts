import type { ListenerTarget, ResourceUUID, VoucherDuration, VoucherType } from "@src/types/index.js";

/** the value of an input, or null while the form does not carry it or it is empty */
export function readValue(target: ListenerTarget[], name: string): unknown {
    const value = target.find(item => item.attributes.name === name)?.value;
    return value === undefined || value === "" ? null : value;
}

export function readText(target: ListenerTarget[], name: string): string | null {
    const value = readValue(target, name);
    return typeof value === "string" ? value.trim() || null : value === null ? null : String(value);
}

export function readNumber(target: ListenerTarget[], name: string): number | null {
    const value = readValue(target, name);
    if (value === null) {
        return null;
    }
    const number = Number(value);
    if (!Number.isFinite(number)) {
        throw `${name} is not a number`;
    }
    return number;
}

/** a datetime-local input as a date, null while it is empty */
export function readDate(target: ListenerTarget[], name: string): Date | null {
    const value = readText(target, name);
    if (!value) {
        return null;
    }
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
        throw `${name} is not a date`;
    }
    return date;
}

/**
 * what the form of a voucher sets - type, value, limits and the articles. a field the form does not carry
 * (e.g. the articles in the overlay of a new voucher) is left out, so it keeps its value
 */
export function readVoucherForm(target: ListenerTarget[]): {
    type: VoucherType;
    value: number;
    usage_limit: number | null;
    duration?: VoucherDuration;
    article?: ResourceUUID[] | null;
} {
    const type = (readText(target, "type") ?? "percentage") as VoucherType;
    const usageLimit = readNumber(target, "usage_limit");
    if (usageLimit !== null && (!Number.isInteger(usageLimit) || usageLimit < 1)) {
        throw "the usage limit has to be a whole number of 1 or more";
    }
    const carries = (name: string) => target.some(item => item.attributes.name === name);
    const articleValue = readText(target, "article_uuid");
    return {
        type,
        value: type === "free" ? 0 : (readNumber(target, "value") ?? 0),
        usage_limit: usageLimit,
        ...(carries("duration") ? { duration: readText(target, "duration") === "once" ? "once" as const : "forever" as const } : {}),
        ...(carries("article_uuid") ? { article: articleValue ? articleValue.split(",").filter(Boolean) : null } : {})
    };
}
