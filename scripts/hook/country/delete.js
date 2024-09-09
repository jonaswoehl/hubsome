import { remove } from "../../database/country/data.js";
const database = {
    country: {
        data: {
            remove
        }
    }
}
import { initializeResource } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}

export default async function (uuid) {
    try {
        await database.country.data.remove(uuid);
        for (const resource of ["business", "country"]) {
            await initializeResource(resource)
        }
        await core.cache.session.rebuild();
        return true
    } catch (error) {
        throw error
    }
}