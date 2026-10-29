import type { Voucher, VoucherRaw } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";

/**
 * every voucher with how often it was redeemed, the newest first - read from the database, so the
 * count is current even while the cache is being rebuilt
 */
export default async function (): Promise<(Voucher & { usage_count: number })[]> {
    const voucherAll = (await database.voucher.all.get()) ?? [];
    const result: (Voucher & { usage_count: number })[] = [];
    for (const item of voucherAll) {
        const voucher = await database.voucher.shared.extend(item as VoucherRaw);
        result.push({ ...voucher, usage_count: voucher.usage_count ?? 0 });
    }
    return result.sort((first, second) => new Date(second.created_at).getTime() - new Date(first.created_at).getTime());
}
