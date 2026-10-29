import type { ResourceUUID, Voucher, VoucherDuration, VoucherRaw, VoucherType } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";

export const voucherTypeValid: VoucherType[] = ["percentage", "fixed", "free"];
export const voucherDurationValid: VoucherDuration[] = ["forever", "once"];

/**
 * why a code can not be used - thrown by `voucher/validate` and `voucher/redeem` as a plain string, so a
 * theme can show a message of its own for each
 */
export type VoucherErrorCode =
    | "voucher_not_found"
    | "voucher_inactive"
    | "voucher_not_started"
    | "voucher_expired"
    | "voucher_exhausted"
    | "voucher_article_mismatch"
    | "voucher_already_redeemed";

/** codes are stored as typed, without the blanks around them */
export function normalizeCode(code: unknown): string {
    if (typeof code !== "string" || code.trim().length === 0) {
        throw "a voucher needs a code";
    }
    return code.trim();
}

export function assertType(type: unknown): asserts type is VoucherType {
    if (!voucherTypeValid.includes(type as VoucherType)) {
        throw `invalid voucher type ${String(type)} - valid are ${voucherTypeValid.join(", ")}`;
    }
}

export async function getVoucher(uuid: string): Promise<Voucher | null> {
    const item = await database.voucher.data.get(uuid);
    return item ? await database.voucher.shared.extend(item as VoucherRaw) : null;
}

export function assertDuration(duration: unknown): asserts duration is VoucherDuration {
    if (!voucherDurationValid.includes(duration as VoucherDuration)) {
        throw `invalid voucher duration ${String(duration)} - valid are ${voucherDurationValid.join(", ")}`;
    }
}

export function assertUsageLimit(limit: unknown): void {
    if (limit !== null && limit !== undefined && (!Number.isInteger(limit) || (limit as number) < 1)) {
        throw `invalid voucher usage limit ${String(limit)} - a whole number from 1, or none`;
    }
}

/** links the articles a voucher is restricted to (resource_has_resource) - left out keeps them, empty removes them */
export async function saveArticles(voucherUuid: ResourceUUID, article: ResourceUUID[] | null | undefined): Promise<void> {
    if (article === undefined) {
        return;
    }
    await database.resource_has_resource.all.updateExtendableResources(
        "voucher",
        { uuid: voucherUuid, article: article && article.length > 0 ? article : null },
        database.voucher.shared.extendableResources
    );
}
