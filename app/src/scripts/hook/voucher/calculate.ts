import type { Voucher } from "@src/types/index.js";

import { roundToCent } from "@src/scripts/shared/price.js";

export interface VoucherCalculateOptions {
    /**
     * a payment after the first one, e.g. the renewal of a subscription: a voucher of the duration `once` takes
     * nothing off then, one of `forever` takes off as on the first
     */
    recurring?: boolean;
}

/**
 * the amount left of `amount` once the voucher is applied - never below 0, rounded to cents (half a cent up). a
 * voucher of the duration `once` applies to the first payment only (see `options.recurring`)
 */
export default function (
    voucher: Pick<Voucher, "type" | "value"> & Partial<Pick<Voucher, "duration">>,
    amount: number,
    options: VoucherCalculateOptions = {}
): number {
    if (options.recurring && (voucher.duration ?? "forever") === "once") {
        return Math.max(roundToCent(amount), 0);
    }
    const value = Number(voucher.value ?? 0);
    let result: number;
    switch (voucher.type) {
        case "free":
            result = 0;
            break;
        case "percentage":
            result = amount * (1 - Math.min(Math.max(value, 0), 100) / 100);
            break;
        case "fixed":
            result = amount - Math.max(value, 0);
            break;
        default:
            throw `invalid voucher type ${voucher.type}`;
    }
    return Math.max(roundToCent(result), 0);
}
