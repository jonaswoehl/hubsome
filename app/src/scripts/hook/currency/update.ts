import type { Currency, CurrencyUpdate } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import { normalizeCurrency } from "@src/scripts/hook/currency/shared.js";

export default async function (currencyData: CurrencyUpdate): Promise<Currency> {
    const { uuid } = currencyData;
    if (!core.cache.core.findResourceByKey<Currency>("currency", "uuid", uuid)) {
        throw `can not find the currency ${uuid}`;
    }
    await database.currency.data.update(normalizeCurrency(currencyData, uuid));
    await core.cache.core.updateResource("currency", uuid);
    // articles, countries and the carts carry the currency along
    for (const resource of ["country", "article", "business"]) {
        await core.cache.core.initializeResource(resource);
    }
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey<Currency>("currency", "uuid", uuid);
}
