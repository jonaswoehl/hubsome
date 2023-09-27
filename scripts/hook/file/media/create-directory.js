import { createDirectory } from "../../../file/system.js";
import { create as createUuid } from "../../../shared/uuid.js";
import { create as databaseFileCreate } from "../../../database/file/data.js";
import { initializeDatabaseFile, getResourceByKey } from "../../../core/cache/core.js";
import { rebuild } from "../../../core/cache/session.js";
import { createMediaPathRelative, makePathAbsolute } from "../../../file/utility.js";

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
        data: {
            create: databaseFileCreate
        }
    }
}

export default async function (fileData) {
    try {
        const {
            name,
            path: filePath,
            resource,
            resource_uuid
        } = fileData;
        console.log(fileData)
        for (const property of ["name", "path", "resource", "resource_uuid", "created_by"]) {
            if (property in fileData === false) {
                throw `missing media directory property ${property}`
            }
        }
        fileData.kind = "media";
        fileData.type = "directory";
        const uuid = createUuid();
        fileData.uuid = uuid;
        const mediaRootPath = createMediaPathRelative(resource, resource_uuid, "custom");
        if (new RegExp("^" + mediaRootPath, "i").test(fileData.path) === false) {
            fileData.path = path.join(mediaRootPath, !filePath || filePath === "/" ? "" : filePath)
        }
        delete fileData.resource;
        delete fileData.resource_uuid;
        await createDirectory(makePathAbsolute(path.join(fileData.path, name), "media"));
        await database.file.data.create(fileData);
        await core.cache.core.initializeDatabaseFile();
        await core.cache.session.rebuild();
        return core.cache.core.getResourceByKey("file", "uuid", uuid)
    } catch(error) {
        throw error
    }
}