import { update } from "../../database/country/data.js";
const database = {
    country: {
        data: {
            update
        }
    }
}
import { rebuild } from "../../core/cache/session.js";
import { getResourceByKey, initializeResource, updateResource } from "../../core/cache/core.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}

/**
 * 
 * @param {import("@hubsome/types").Country} countryData 
 * @returns {Promise<import("@hubsome/types").Country>}
 */
export default async function (countryData) {
    try {
        const {
            uuid
        } = countryData;
        await database.country.data.update(countryData);
        await updateResource("country", uuid);
        for (const resource of ["business"]) {
            await initializeResource(resource)
        }
        await core.cache.session.rebuild();
        return getResourceByKey("country", "uuid", uuid)
    } catch (error) {
        throw error
    }
}