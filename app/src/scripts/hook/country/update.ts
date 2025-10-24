import type { Country, CountryUpdate } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

export default async function (countryData: CountryUpdate): Promise<Country> {
    const { uuid } = countryData;
    await database.country.data.update(countryData);
    await core.cache.core.updateResource("country", uuid);
    for (const resource of ["business"]) {
        await core.cache.core.initializeResource(resource);
    }
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey<Country>("country", "uuid", uuid);
}
