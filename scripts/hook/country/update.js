import { update } from "../../database/country/data.js";
const database = {
    country: {
        data: {
            update
        }
    }
}
import { rebuild } from "../../core/cache/session.js";
import { getResourceByKey, initializeDatabaseBusiness, initializeDatabaseCountry } from "../../core/cache/core.js";
const core = {
    cache: {
        core: {
            initializeDatabaseCountry
        },
        session: {
            rebuild
        }
    }
}

export default async function (countryData) {
    try {
        const {
            uuid
        } = countryData;
        await database.country.data.update(countryData);
        await core.cache.core.initializeDatabaseCountry();
        await initializeDatabaseBusiness();
        await core.cache.session.rebuild();
        return getResourceByKey("country", "uuid", uuid)
    } catch (error) {
        throw error
    }
}