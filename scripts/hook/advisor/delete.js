import { get, remove } from "../../database/advisor/data.js";
const database = {
    advisor: {
        data: {
            get,
            remove
        }
    }
}

import { initializeDatabaseAdvisor, initializeDatabaseFile, initializeDatabaseDivision } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
import deleteForResource from "../file/media/delete-for-resource.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}


export default async function (uuid) {
    try {
        const advisorData = await database.advisor.data.get(uuid);
        if (!advisorData) {
            throw `advisor with uuid ${uuid} not found`
        }
        await database.advisor.data.remove(uuid);
        await deleteForResource("advisor", uuid);
        await initializeDatabaseAdvisor();
        await initializeDatabaseDivision();
        await initializeDatabaseFile();
        await core.cache.session.rebuild();
        return true
    } catch(error) {
        throw error
    }
}
