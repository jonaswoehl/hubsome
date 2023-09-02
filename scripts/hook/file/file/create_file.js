import { create as createUuid } from "../../../shared/uuid.js";
import * as file from "../../../file/index.js";
import { initializeDatabaseFile, getResourceByKey } from "../../../core/cache/core.js";
import { promises as fs } from "fs";
import { data as databaseFileData } from "../../../database/file/index.js";
import { rebuild } from "../../../core/cache/session.js";
import { initializeCache as initializeMediaCache } from "../../../helper/media.js";

import path from "path";

const core = {
    cache: {
        core: {
            getResourceByKey,
            initializeDatabaseFile
        },
        session: {
            rebuild
        }
    }
}

const database = {
    file: {
        data: databaseFileData
    }
}

export default async function (buffer, fileData) {
    try {
        let {
            name,
            path: filePath,
            extension,
        } = fileData;

        for (const property of ["name", "path", "created_by", "extension"]) {
            if (property in fileData === false) {
                throw `missing file property ${property}`
            }
        }
        const uuid = createUuid();        
        const pathTarget = file.utility.makePathAbsolute(path.join(filePath, name + "." + extension), "file");
        await file.system.writeFile(buffer, pathTarget);
        const stat = await fs.stat(pathTarget);
        fileData.uuid = uuid;
        fileData.kind = "file";
        fileData.type = "file";
        fileData.size = stat.size;
        await database.file.data.create(fileData);
        const fileDataCreated = await database.file.data.get(uuid);
        console.log(fileDataCreated)
        try {
            await file.system.generateThumbnail(buffer, fileDataCreated)
        } catch(error) {
            console.log(error)
        }
        await core.cache.core.initializeDatabaseFile();
        await core.cache.session.rebuild();
        initializeMediaCache()
        return core.cache.core.getResourceByKey("file", "uuid", uuid, false)
    } catch(error) {
        throw error
    }
}