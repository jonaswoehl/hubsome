import type { Voucher } from "@src/types/index.js";

import { roundToCent } from "@src/scripts/shared/price.js";

/**
 * the amount left of `amount` once the voucher is applied - never below 0, rounded to cents (half a cent up)
 */
export default function (voucher: Pick<Voucher, "type" | "value">, amount: number): number {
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
