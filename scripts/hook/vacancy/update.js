import { update } from "../../database/vacancy/data.js";
const database = {
    vacancy: {
        data: {
            update
        }
    }
}
import { rebuild } from "../../core/cache/session.js";
import { getResourceByKey, initializeDatabaseVacancy } from "../../core/cache/core.js";
const core = {
    cache: {
        core: {
            initializeDatabaseVacancy
        },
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
        await core.cache.core.initializeDatabaseVacancy();
        await core.cache.session.rebuild();
        return getResourceByKey("vacancy", "uuid", uuid);
    } catch(error) {
        throw error
    }
}