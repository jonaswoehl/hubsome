import type { ExtendableResource, Voucher, VoucherRaw } from "@types";

import { extend as sharedExtend } from "@src/scripts/database/shared/data.js";
import { getRedemptionSummary, type VoucherRedemptionSummaryItem } from "./data.js";

/** the articles a voucher is restricted to, linked through resource_has_resource - none means every article */
export const extendableResources: ExtendableResource[] = [
    {
        resource: "article",
        code: "article"
    }
];

/**
 * 
 */
export async function extend(voucherItem: VoucherRaw): Promise<Voucher> {
    const item = voucherItem as VoucherRaw & Voucher & {
        usage_count?: number;
        redemption?: VoucherRedemptionSummaryItem[];
    };
    item._resource = "voucher";
    const { usage_count, redemption } = await getRedemptionSummary(item.uuid);
    item.usage_count = usage_count;
    item.redemption = redemption;
    // the articles as rows - the backend shows their names, nothing of them needs extending
    await sharedExtend(item, "voucher", extendableResources, { skip_extend: true });
    return item as Voucher;
}

/** member access rules (of an admin or an extension) may open it to members - see scripts/shared/visibility.ts */
export const memberAccessAllowed = true;
