import { get, remove } from "../../database/vacancy/data.js";
const database = {
    vacancy: {
        data: {
            get,
            remove
        }
    }
}
import { initializeDatabaseFile, initializeDatabaseVacancy } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
import deleteForResource from "../file/media/delete-for-resource.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}

export default async function (vacancyUuid) {
    try {
        const vacancyData = await database.vacancy.data.get(vacancyUuid);
        if (!vacancyData) {
            throw `vacancy with uuid ${vacancyUuid} not found`
        }
        await database.vacancy.data.remove(vacancyUuid);
        await deleteForResource("vacancy", vacancyUuid);
        await initializeDatabaseVacancy();
        await initializeDatabaseFile();
        await core.cache.session.rebuild();
        return true
    } catch(error) {
        throw error
    }
}