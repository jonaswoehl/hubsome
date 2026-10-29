import type { VoucherRedemption, VoucherRedemptionRaw } from "@types";

export function extend(redemptionItem: VoucherRedemptionRaw): VoucherRedemption {
    const item = redemptionItem as Partial<VoucherRedemptionRaw> & VoucherRedemption;
    item._resource = "voucher_redemption";
    return item;
}
