import { update } from "../../database/country/data.js";
const database = {
    country: {
        data: {
            update
        }
    }
}
import { rebuild } from "../../core/cache/session.js";
import { getResourceByKey, initializeResource } from "../../core/cache/core.js";
const core = {
    cache: {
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
        for (const resource of ["business", "country"]) {
            await initializeResource(resource)
        }
        await core.cache.session.rebuild();
        return getResourceByKey("country", "uuid", uuid)
    } catch (error) {
        throw error
    }
}