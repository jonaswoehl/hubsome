import { create as createCountry } from "../../database/country/data.js";
import { create as createUuid } from "../../shared/uuid.js";
const database = {
    country: {
        data: {
            create: createCountry
        }
    }
}
import { getResourceByKey, initializeDatabaseCountry } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}

export default async function (countryData, options) {
    try {
        const uuid = createUuid();
        countryData.uuid = uuid;
        await database.country.data.create(countryData);
        if (options?.cache_rebuild === false) {
            return
        }
        await initializeDatabaseCountry();
        await core.cache.session.rebuild();
        return getResourceByKey("country", "uuid", uuid)
    } catch (error) {
        throw error
    }
}