import type { Country, CountryRaw } from "@types";

export function extend(countryItem: CountryRaw): Country {
    countryItem._resource = "country";
    countryItem.locale_region = `${countryItem.locale}-${countryItem.iso_code_a2}`;
    return countryItem as Country;
}
