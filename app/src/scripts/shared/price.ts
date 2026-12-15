/**
 * an amount of money rounded to cents, half a cent away from 0 - without imports, so the database layer can use it.
 * `Math.round(amount * 100)` and `toFixed(2)` round a half cent down when the float lands just below it
 * (1.005 is 1.00499… in floating point), so the cents are cut to 15 significant digits first
 */
export function roundToCent(amount: number): number {
    if (!Number.isFinite(amount)) {
        return amount;
    }
    const cent = Number((Math.abs(amount) * 100).toPrecision(15));
    const result = (Math.sign(amount) * Math.round(cent)) / 100;
    // no -0
    return result === 0 ? 0 : result;
}
