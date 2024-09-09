import { update } from "../../database/vacancy/data.js";
const database = {
    vacancy: {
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

export default async function (vacancyData) {
    try {
        const {
            uuid,
            updated_by
        } = vacancyData;
        if (!uuid) {
            throw "missing uuid"
        }
        if (!updated_by) {
            throw "missing updated_by"
        }
        await database.vacancy.data.update(vacancyData);
        await initializeResource("vacancy");
        await core.cache.session.rebuild();
        return getResourceByKey("vacancy", "uuid", uuid);
    } catch(error) {
        throw error
    }
}