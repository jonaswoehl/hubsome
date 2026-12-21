import type { Currency, CurrencyInsert } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import { normalizeCurrency } from "@src/scripts/hook/currency/shared.js";

export default async function (currencyData: CurrencyInsert): Promise<Currency> {
    const uuid = await database.currency.data.create(normalizeCurrency(currencyData));
    await core.cache.core.addResource("currency", uuid);
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey<Currency>("currency", "uuid", uuid);
}
