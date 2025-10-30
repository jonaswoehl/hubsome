import type { Country, CountryInsert } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

export default async function (
    countryData: CountryInsert,
    options?: {
        /** skip rebuilding the core cache, can be helpful for performance improvements when batch creating */
        cache_rebuild?: boolean;
    }
): Promise<Country | void> {
    const uuid = await database.country.data.create(countryData);
    if (options?.cache_rebuild === false) {
        return;
    }
    await core.cache.core.addResource("country", uuid);
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey<Country>("country", "uuid", uuid);
}
