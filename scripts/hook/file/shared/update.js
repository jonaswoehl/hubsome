import { get, update } from "../../../database/file/data.js";
import { data } from "../../../database/file_has_resource/index.js";
const database = {
    file: {
        data: {
            get,
            update
        }
    },
    fileHasResource: {
        data
    }
}

import { rebuild } from "../../../core/cache/session.js";
import { initializeDatabaseFile, getResourceByKey } from "../../../core/cache/core.js";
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
        await database.fileHasResource.data.update(fileData.uuid, "tag", fileData.tag);
        await core.cache.core.initializeDatabaseFile();
        await core.cache.session.rebuild();
        return core.cache.core.getResourceByKey("file", "uuid", fileData.uuid, false)
    } catch(error) {
        throw error
    }
}