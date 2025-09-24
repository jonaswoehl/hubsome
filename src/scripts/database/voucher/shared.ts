import type { Voucher, VoucherRaw } from "@types";

export function extend(voucherItem: VoucherRaw): Voucher {
    voucherItem._resource = "voucher";
    return voucherItem as unknown as Voucher;
}
