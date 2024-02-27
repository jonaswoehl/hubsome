import { makePathAbsolute } from "../../../file/utility.js";
import { promises as fs } from "fs";
import { data as databaseFileData } from "../../../database/file/index.js";
import { create as createUuid } from "../../../shared/uuid.js";

const database = {
    file: {
        data: databaseFileData
    }
}

import { rebuild } from "../../../core/cache/session.js";
import { initializeDatabaseFile, getResourceByKey } from "../../../core/cache/core.js";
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

export default async function (backupData, backupContent) {
    try {
        const fileUuid = createUuid();
        backupData.file_uuid = fileUuid;
        if (!backupData.name) {
            backupData.name = (new Date()).toISOString()
        }
        const pathAbsolute = makePathAbsolute(`${backupData.name}.json`, "backup");
        await fs.writeFile(pathAbsolute, JSON.stringify(backupContent, null, 4), {
            encoding: "utf-8"
        });
        const stat = await fs.stat(pathAbsolute);
        const fileData = {
            uuid: fileUuid,
            name: backupData.name,
            kind: "backup",
            type: "file",
            extension: "json",
            path: "/",
            size: stat.size,
            created_by: backupData.created_by
        }
        await database.file.data.create(fileData);
        await core.cache.core.initializeDatabaseFile();
        await core.cache.session.rebuild();
        return getResourceByKey("file", "uuid", fileUuid)
    } catch(error) {
        throw error
    }
}