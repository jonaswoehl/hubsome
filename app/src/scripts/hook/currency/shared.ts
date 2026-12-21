import type { Currency, CurrencyInsert, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

/**
 * checks and tidies the values of a currency: a name, the three letters of ISO 4217 (stored in lower case, as the
 * formatting of prices expects them) and a symbol of at most five characters - name and code once only
 */
export function normalizeCurrency<T extends Pick<CurrencyInsert, "name" | "iso_code" | "symbol">>(
    currencyData: T,
    uuid?: ResourceUUID
): T {
    const name = typeof currencyData.name === "string" ? currencyData.name.trim() : "";
    const iso_code = typeof currencyData.iso_code === "string" ? currencyData.iso_code.trim().toLowerCase() : "";
    const symbol = typeof currencyData.symbol === "string" ? currencyData.symbol.trim() : "";
    if (!name || name.length > 50) {
        throw "the currency needs a name of at most 50 characters";
    }
    if (!/^[a-z]{3}$/.test(iso_code)) {
        throw "the ISO code of a currency has three letters, e.g. EUR";
    }
    if (!symbol || symbol.length > 5) {
        throw "the currency needs a symbol of at most 5 characters";
    }
    for (const item of core.cache.core.get<Currency>("currency") ?? []) {
        if (item.uuid === uuid) {
            continue;
        }
        if (item.name.toLowerCase() === name.toLowerCase()) {
            throw `there is already a currency named ${item.name}`;
        }
        if (item.iso_code.toLowerCase() === iso_code) {
            throw `there is already a currency with the ISO code ${iso_code.toUpperCase()}`;
        }
    }
    return { ...currencyData, name, iso_code, symbol };
}
