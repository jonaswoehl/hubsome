import { promises as fs } from "fs";
import { get, updatePath } from "../../../database/file/data.js";
import { data } from "../../../database/file_has_resource/index.js";
const database = {
    file: {
        data: {
            get,
            updatePath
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
import { initializeCache as initializeMediaCache } from "../../../helper/media.js";
import { makePathAbsolute } from "../../../file/utility.js";

/**
 * 
 * @param {*} fileData 
 * @param {*} target 
 * @returns 
 */
export default async function (fileData, target) {
    try {
        const targetIsFileData = typeof target === "object" && target.type === "directory";
        const pathNew = targetIsFileData ? `${target.path}/${target.name}` : target;
        const fileDataCurrent = await database.file.data.get(fileData.uuid);
        const pathAbsoluteOld = makePathAbsolute(`${fileDataCurrent.path}/${fileDataCurrent.name}.${fileDataCurrent.extension}`, fileData.kind);
        const pathAbbsoluteNew = makePathAbsolute(`${pathNew}/${fileDataCurrent.name}.${fileDataCurrent.extension}`, fileData.kind);
        await fs.mkdir(makePathAbsolute(pathNew, fileData.kind), {
            recursive: true
        })
        await fs.rename(pathAbsoluteOld, pathAbbsoluteNew);
        await database.file.data.updatePath(fileData.uuid, pathNew);
        await core.cache.core.initializeDatabaseFile();
        await initializeDatabasePolicy();
        await core.cache.session.rebuild();
        if (fileData.kind === "media") {
            initializeMediaCache()
        }
        return core.cache.core.getResourceByKey("file", "uuid", fileData.uuid, false)
    } catch(error) {
        throw error
    }
}