import { replace } from "../../../database/file/data.js";
const database = {
    file: {
        data: {
            replace
        }
    }
}

import { remove, writeFile, generateThumbnail } from "../../../file/system.js";
import { makePathAbsolute } from "../../../file/utility.js";
const file = {
    system: {
        generateThumbnail,
        remove,
        writeFile
    },
    utility: {
        makePathAbsolute
    }
}
import path from "path";
import { promises as fs } from "fs";

import deleteForResource from "../media/delete-for-resource.js";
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

export default async function (buffer, fileData) {
    try {
        await file.system.remove(fileData.uuid);
        const pathAbsolute = file.utility.makePathAbsolute(path.join(fileData.path, fileData.name + "." + fileData.extension), "file");
        console.log(pathAbsolute)
        await file.system.writeFile(buffer, pathAbsolute);
        const stat = await fs.stat(pathAbsolute);
        fileData.size = stat.size;
        await database.file.data.replace(fileData);
        const fileDataCreated = await database.file.data.get(fileData.uuid);
        await deleteForResource("file", fileData.uuid);
        try {
            await file.system.generateThumbnail(buffer, fileDataCreated)
        } catch(error) {
            console.log(error)
        }
        await core.cache.core.initializeDatabaseFile();
        await core.cache.session.rebuild();
        return core.cache.core.getResourceByKey("file", "uuid", fileData.uuid, false)
    } catch(error) {
        throw error
    }
}