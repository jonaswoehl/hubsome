import { create as createUuid } from "../../../shared/uuid.js";
import * as file from "../../../file/index.js";
import { initializeDatabaseFile, getResourceByKey } from "../../../core/cache/core.js";
import { promises as fs } from "fs";
import { data as databaseFileData } from "../../../database/file/index.js";

import path from "path";

const core = {
    cache: {
        core: {
            getResourceByKey,
            initializeDatabaseFile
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
            uuid,
            name,
            display_name,
            description,
            path: filePath,
            extension,
            config,
            active,
            created_by
        } = fileData;

        for (const property of ["name", "path", "created_by", "extension"]) {
            if (property in fileData === false) {
                throw `missing directory property ${property}`
            }
        }

        if (!uuid) {
            uuid = createUuid()
        }
        
        const pathTarget = file.utility.makePathAbsolute(path.join(filePath, name + extension), "file");
        await file.system.writeFile(buffer, pathTarget);
        const stat = await fs.stat(pathTarget);
        await database.file.data.create(name, display_name ?? null, description ?? null, "file", "file", filePath, extension, stat.size, config ?? null, active ?? true, new Date(), created_by, uuid);
        const fileDataCreated = await database.file.data.get(uuid);
        try {
            await file.system.generateThumbnail(buffer, fileDataCreated)
        } catch(error) {
            console.log(error)
        }
        await core.cache.core.initializeDatabaseFile();
        return core.cache.core.getResourceByKey("file", "uuid", uuid, false)
    } catch(error) {
        throw error
    }
}