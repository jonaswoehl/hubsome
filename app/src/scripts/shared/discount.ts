/**
 * what a voucher takes off the lines of a cart - without imports of the database, so the cart, the order and the
 * tests share it. the voucher is applied to the gross of the lines it is meant for (what the buyer sees: 10 off
 * are 10 off the price with tax), then spread over these lines by their share of it and taken back to net by the
 * tax rate of each line, so the tax of every rate shrinks with it
 */
import { roundToCent } from "./price.js";

export interface DiscountLine {
    /** the line for all its units, net */
    net: number;
    /** the tax rate in percent */
    rate: number;
    /** whether the voucher applies to the line - every line, unless the voucher is meant for some articles only */
    eligible: boolean;
}

export interface DiscountAmount {
    net: number;
    gross: number;
}

/** the gross of a net amount at a tax rate, rounded to cents - as the cart computes the gross of a line */
export function toGross(net: number, rate: number): number {
    return roundToCent(net * (1 + rate / 100));
}

/**
 * the discount of each line, in the order of the lines - `null` for a line the voucher does not apply to
 *
 * @param reduce the gross amount left once the voucher is applied, see `voucher/calculate`
 */
export function allocateDiscount(
    lines: DiscountLine[],
    reduce: (gross: number) => number
): (DiscountAmount | null)[] {
    const gross = lines.map(line => (line.eligible ? toGross(line.net, line.rate) : 0));
    const grossEligible = roundToCent(gross.reduce((sum, value) => sum + value, 0));
    if (grossEligible <= 0) {
        return lines.map(() => null);
    }
    const discountTotal = Math.min(roundToCent(grossEligible - reduce(grossEligible)), grossEligible);
    if (discountTotal <= 0) {
        return lines.map(() => null);
    }
    const lastEligible = lines.map(line => line.eligible).lastIndexOf(true);
    let allocated = 0;
    return lines.map(function (line, index) {
        if (!line.eligible) {
            return null;
        }
        const lineGross = gross[index] ?? 0;
        // the last line takes what is left, so the shares add up to the discount to the cent
        const share = index === lastEligible
            ? roundToCent(discountTotal - allocated)
            : roundToCent((discountTotal * lineGross) / grossEligible);
        const discountGross = Math.min(Math.max(share, 0), lineGross);
        allocated = roundToCent(allocated + discountGross);
        const discountNet = discountGross >= lineGross
            ? roundToCent(line.net)
            : Math.min(roundToCent(discountGross / (1 + line.rate / 100)), roundToCent(line.net));
        return { net: discountNet, gross: discountGross };
    });
}

/**
 * the totals of lines after their discount: the net summed, the gross from the net of each line by its rate,
 * rounded once - the same way the cart and the order compute them
 */
export function getDiscountedTotal(
    lines: { net: number; rate: number; discount_net?: number | null }[]
): { subtotal: DiscountAmount; total: DiscountAmount; discount: DiscountAmount | null } {
    let subtotalNet = 0;
    let subtotalGross = 0;
    let totalNet = 0;
    let totalGross = 0;
    for (const line of lines) {
        const net = Number(line.net) || 0;
        const rate = Number(line.rate) || 0;
        const netAfter = net - (Number(line.discount_net) || 0);
        subtotalNet += net;
        subtotalGross += net * (1 + rate / 100);
        totalNet += netAfter;
        totalGross += netAfter * (1 + rate / 100);
    }
    const subtotal = { net: roundToCent(subtotalNet), gross: roundToCent(subtotalGross) };
    const total = { net: roundToCent(totalNet), gross: roundToCent(totalGross) };
    const hasDiscount = lines.some(line => Number(line.discount_net) > 0);
    return {
        subtotal,
        total,
        discount: hasDiscount
            ? { net: roundToCent(subtotal.net - total.net), gross: roundToCent(subtotal.gross - total.gross) }
            : null
    };
}
