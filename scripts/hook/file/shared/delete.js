import { get, remove } from "../../../database/file/data.js";
const database = {
    file: {
        data: {
            get,
            remove
        }
    }
}
import { promises as fs } from "fs";

import { createPathRelative, makePathAbsolute } from "../../../file/utility.js";
import deleteForResource from "../media/delete-for-resource.js";
import { initializeDatabaseFile } from "../../../core/cache/core.js";
import { rebuild } from "../../../core/cache/session.js";
const core = {
    cache: {
        core: {
            initializeDatabaseFile
        },
        session: {
            rebuild
        }
    }
}

export default async function (fileUuid) {
    try {
        const fileData = await database.file.data.get(fileUuid);
        const pathRelative = createPathRelative(fileData);
        const pathAbsolute = makePathAbsolute(pathRelative, fileData.kind);
        switch (fileData.type) {
            case "file":
                await fs.rm(pathAbsolute)
                break;
            case "directory":
                await fs.rm(pathAbsolute, {
                    recursive: true
                })
                break;
        }
        await database.file.data.remove(fileData.uuid);
        await deleteForResource("file", fileUuid);
        await core.cache.core.initializeDatabaseFile();
        await core.cache.session.rebuild();
        return true
    } catch (error) {
        throw error
    }
}