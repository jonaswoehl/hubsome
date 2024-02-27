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
import { initializeCache as initializeMediaCache } from "../../../helper/media.js";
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
        const filesToProcess = [fileData];
        if (fileData.config?.resize?.original) {
            for (const uuid of fileData.config.version) {
                try {
                    filesToProcess.push(await database.file.data.get(uuid))
                } catch(error) {
                    console.log(error)
                }
            }
        }
        for (const item of filesToProcess) {
            try {
                const pathRelative = createPathRelative(item);
                const pathAbsolute = makePathAbsolute(pathRelative, item.kind);
                switch (item.type) {
                    case "file":
                        await fs.rm(pathAbsolute);
                        break;
                    case "directory":
                        await fs.rm(pathAbsolute, {
                            recursive: true
                        })
                        break;
                }
                await database.file.data.remove(item.uuid);
                await deleteForResource("file", item.uuid);
            } catch(error) {
                console.log(error)
            }
        }
        await core.cache.core.initializeDatabaseFile();
        if (fileData.kind === "media") {
            initializeMediaCache();
        }
        await core.cache.session.rebuild();
        return true
    } catch (error) {
        throw error
    }
}