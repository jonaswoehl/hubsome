import { get, replace } from "../../../database/file/data.js";
const database = {
    file: {
        data: {
            get,
            replace
        }
    }
}

import { remove, writeFile, generateThumbnail } from "../../../file/system.js";
import { getResourceDataFromPath, makePathAbsolute } from "../../../file/utility.js";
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

import mediaCreateFile from "../media/create_file.js";
const hook = {
    "file/media/create-file": mediaCreateFile
}

export default async function (buffer, fileData) {
    try {
        await file.system.remove(fileData.uuid);
        const pathAbsolute = file.utility.makePathAbsolute(path.join(fileData.path, `${fileData.name}.${fileData.extension}`), fileData.kind);
        switch (fileData.kind) {
            case "media":
                const { media_type: mediaType, resource, uuid } = getResourceDataFromPath(fileData.path);
                const mediaData = {
                    ...fileData,
                    uuid,
                    type: mediaType,
                    resource,
                    resize: fileData.config?.resize?.original ?? false
                }
                await hook["file/media/create-file"](buffer, mediaData);
                break;
            case "file":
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
                break;
        }
        await core.cache.core.initializeDatabaseFile();
        await core.cache.session.rebuild();
        return core.cache.core.getResourceByKey("file", "uuid", fileData.uuid, false)
    } catch(error) {
        console.log(error)
        throw error
    }
}