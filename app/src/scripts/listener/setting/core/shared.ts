import type { ReferenceKind, SettingCoreOrderReset, SettingReference } from "@src/types/index.js";

/**
 * the settings of the numbers from the inputs `<kind>_pattern`, `<kind>_next`, `<kind>_digits` and `<kind>_reset` of
 * the shop settings - checked when they are saved or previewed, see `normalizeReference`
 */
export function readReferenceInput(value: Record<string, unknown>, kind: ReferenceKind): Pick<SettingReference, "pattern" | "next" | "digits"> & { reset: SettingCoreOrderReset } {
    const pattern = value[`${kind}_pattern`];
    const reset = value[`${kind}_reset`];
    return {
        pattern: typeof pattern === "string" ? pattern.trim() : "",
        next: Number(value[`${kind}_next`]),
        digits: Number(value[`${kind}_digits`]),
        reset: (typeof reset === "string" && reset.trim() ? reset.trim() : "never") as SettingCoreOrderReset
    };
}
