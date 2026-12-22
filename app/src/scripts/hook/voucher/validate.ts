import type { ResourceUUID, VoucherRaw, VoucherValidation } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import type { VoucherErrorCode } from "./shared.js";

export interface VoucherValidateOptions {
    /** the article the voucher is meant for - checked against the articles linked to it */
    article_uuid?: ResourceUUID | null;
    /**
     * who wants to redeem it - a code is only redeemed once per owner. an api key orders for many buyers, so it is not
     * held to that
     */
    resource?: string | null;
    resource_uuid?: ResourceUUID | null;
}

function fail(code: VoucherErrorCode): never {
    throw code;
}

/**
 * checks whether a code can be redeemed now: it exists, is active, inside its period, below its usage
 * limit, meant for the article and not redeemed by the owner yet. throws a `VoucherErrorCode` otherwise
 */
export default async function (code: string, options: VoucherValidateOptions = {}): Promise<VoucherValidation> {
    const item = typeof code === "string" && code.trim()
        ? await database.voucher.data.getByCode(code)
        : null;
    if (!item) {
        fail("voucher_not_found");
    }
    const voucher = await database.voucher.shared.extend(item as VoucherRaw);
    if (!voucher.active) {
        fail("voucher_inactive");
    }
    const now = Date.now();
    if (voucher.start_at && new Date(voucher.start_at).getTime() > now) {
        fail("voucher_not_started");
    }
    if (voucher.end_at && new Date(voucher.end_at).getTime() < now) {
        fail("voucher_expired");
    }
    const articleAllowed = (voucher.article ?? []).map(article => article.uuid);
    if (options.article_uuid && articleAllowed.length > 0 && !articleAllowed.includes(options.article_uuid)) {
        fail("voucher_article_mismatch");
    }
    const usageCount = await database.voucher_redemption.data.countByVoucher(voucher.uuid);
    const usageLimit = voucher.usage_limit ?? null;
    if (typeof usageLimit === "number" && usageCount >= usageLimit) {
        fail("voucher_exhausted");
    }
    if (options.resource && options.resource !== "api" && options.resource_uuid) {
        const own = await database.voucher_redemption.data.getByOwner(options.resource, options.resource_uuid);
        if (own.some(redemption => redemption.voucher_uuid === voucher.uuid)) {
            fail("voucher_already_redeemed");
        }
    }
    return {
        voucher,
        usage_count: usageCount,
        usage_left: typeof usageLimit === "number" ? Math.max(usageLimit - usageCount, 0) : null
    };
}
