import type { Currency, CurrencyRaw } from "@types";

export function extend(currencyItem: CurrencyRaw): Currency {
    currencyItem._resource = "currency";
    return currencyItem as Currency;
}

/** open to every reader - see `ResourceVisibility` */
export function isVisible(): boolean {
    return true;
}
