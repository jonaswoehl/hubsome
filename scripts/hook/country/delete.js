import { remove } from "../../database/country/data.js";
const database = {
    country: {
        data: {
            remove
        }
    }
};
import { initializeResource } from "../../core/cache/core.js";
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
 * @param {import("@hubsome/types").ResourceUUID} uuid
 * @returns
 */
export default async function (uuid) {
    try {
        await database.country.data.remove(uuid);
        for (const resource of ["business", "country"]) {
            await initializeResource(resource);
        }
        await core.cache.session.rebuild();
    } catch (error) {
        throw error;
    }
}
