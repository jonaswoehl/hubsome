import type { TaxRate, TaxRateRaw } from "@types";

export function extend(taxRateItem: TaxRateRaw): TaxRate {
    taxRateItem._resource = "tax_rate";
    return taxRateItem as TaxRate;
}
