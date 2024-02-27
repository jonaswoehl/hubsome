import { get, update } from "../../../database/file/data.js";
import { data } from "../../../database/file_has_resource/index.js";
const database = {
    file: {
        data: {
            get,
            update
        }
    },
    file_has_resource: {
        data
    }
}

import { rebuild } from "../../../core/cache/session.js";
import { initializeDatabaseFile, getResourceByKey, initializeDatabasePolicy } from "../../../core/cache/core.js";
const core = {
    cache: {
        core: {
            initializeDatabaseFile,
            getResourceByKey
        },
        session: {
            rebuild
        }
    }
}

import { rename } from "../../../file/system.js";
import { initializeCache as initializeMediaCache } from "../../../helper/media.js";
const file = {
    system: {
        rename
    }
}

export default async function (fileData) {
    try {
        const fileDataCurrent = await database.file.data.get(fileData.uuid);
        if (fileDataCurrent.name !== fileData.name) {
            await file.system.rename(fileDataCurrent, fileData.name)
        }
        await database.file.data.update(fileData);
        for (const resource of ["tag", "policy"]) {
            await database.file_has_resource.data.update(fileData.uuid, resource, fileData[resource]);
        }
        await core.cache.core.initializeDatabaseFile();
        await initializeDatabasePolicy();
        await core.cache.session.rebuild();
        if (fileDataCurrent.kind === "media") {
            initializeMediaCache()
        }
        return core.cache.core.getResourceByKey("file", "uuid", fileData.uuid, false)
    } catch(error) {
        throw error
    }
}