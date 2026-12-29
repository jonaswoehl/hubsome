import type { Article, Country, Currency, ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import { handleOnDelete } from "@src/scripts/hook/shared/on-delete.js";

/**
 * deletes a currency - refused while an article or a country still uses it, so that no price loses its currency
 */
export default async function (uuid: ResourceUUID): Promise<void> {
    const currency = core.cache.core.findResourceByKey<Currency>("currency", "uuid", uuid);
    if (!currency) {
        throw `can not find the currency ${uuid}`;
    }
    const articles = (core.cache.core.get<Article>("article") ?? []).filter(item => item.currency_uuid === uuid).length;
    const countries = (core.cache.core.get<Country>("country") ?? []).filter(item => item.currency_uuid === uuid).length;
    if (articles || countries) {
        throw `the currency ${currency.name} is still used by ${articles} article(s) and ${countries} country(ies)`;
    }
    await handleOnDelete("currency", uuid);
    await database.currency.data.remove(uuid);
    await core.cache.core.initializeResource("currency");
    await core.cache.session.rebuild();
}
