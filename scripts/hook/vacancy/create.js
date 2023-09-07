import { create as createUuid } from "../../shared/uuid.js";
import { create } from "../../database/vacancy/data.js";
const database = {
    vacancy: {
        data: {
            create
        }
    }
}
import { getResourceByKey, initializeDatabaseVacancy } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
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
            created_by
        } = vacancyData;
        if (!created_by) {
            throw "missing created_by"
        }
        const uuid = createUuid();
        vacancyData.uuid = uuid;
        await database.vacancy.data.create(vacancyData);
        await initializeDatabaseVacancy();
        await core.cache.session.rebuild();
        return getResourceByKey("vacancy", "uuid", uuid);
    } catch(error) {
        throw error
    }
}