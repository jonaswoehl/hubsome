import type { ListenerTarget, ResourceUUID, VoucherDuration, VoucherType } from "@src/types/index.js";

import { readTargetInteger, readTargetNumber, readTargetText, toSessionDate } from "../shared.js";

/**
 * a datetime-local input as a date, null while it is empty
 */
export function readDate(target: ListenerTarget[], name: string, sessionId: string): Date | null {
    return toSessionDate(readTargetText(target, name), sessionId);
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
    const type = (readTargetText(target, "type") ?? "percentage") as VoucherType;
    const usageLimit = readTargetInteger(target, "usage_limit");
    if (usageLimit !== null && usageLimit < 1) {
        throw "the usage limit has to be a whole number of 1 or more";
    }
    const carries = (name: string) => target.some(item => item.attributes.name === name);
    const articleValue = readTargetText(target, "article_uuid");
    return {
        type,
        value: type === "free" ? 0 : (readTargetNumber(target, "value") ?? 0),
        usage_limit: usageLimit,
        ...(carries("duration") ? { duration: readTargetText(target, "duration") === "once" ? "once" as const : "forever" as const } : {}),
        ...(carries("article_uuid") ? { article: articleValue ? articleValue.split(",").filter(Boolean) : null } : {})
    };
}
