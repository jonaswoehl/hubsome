import { create as createCountry } from "../../database/country/data.js";
import { create as createUuid } from "../../shared/uuid.js";
const database = {
    country: {
        data: {
            create: createCountry
        }
    }
};
import { getResourceByKey, addResource } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
};

/**
 *
 * @param {import("@hubsome/types").Country} countryData
 * @param {object} [options]
 * @param {boolean} [options.cache_rebuild] skip rebuilding the core cache, can be helpful for performance improvements when batch creating
 * @returns {Promise<import("@hubsome/types").Country>}
 */
export default async function (countryData, options) {
    try {
        const uuid = createUuid();
        countryData.uuid = uuid;
        await database.country.data.create(countryData);
        if (options?.cache_rebuild === false) {
            return;
        }
        await addResource("country", uuid);
        await core.cache.session.rebuild();
        return getResourceByKey("country", "uuid", uuid);
    } catch (error) {
        throw error;
    }
}
