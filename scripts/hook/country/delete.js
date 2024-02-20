import { remove } from "../../database/country/data.js";
const database = {
    country: {
        data: {
            remove
        }
    }
}
import { initializeDatabaseCountry, initializeDatabaseBusiness } from "../../core/cache/core.js";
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
        await initializeDatabaseCountry();
        await initializeDatabaseBusiness();
        await core.cache.session.rebuild();
        return true
    } catch (error) {
        throw error
    }
}