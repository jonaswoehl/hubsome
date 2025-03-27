import { create as createUuid } from "../../../shared/uuid.js";
import * as file from "../../../file/index.js";
import { getResourceByKey, addResource } from "../../../core/cache/core.js";
import { promises as fs } from "fs";
import { data as databaseFileData } from "../../../database/file/index.js";
import { rebuild } from "../../../core/cache/session.js";
import { initializeCache as initializeMediaCache } from "../../../core/cache/media.js";

import path from "path";

const core = {
    cache: {
        core: {
            getResourceByKey
        },
        session: {
            rebuild
        }
    }
};

const database = {
    file: {
        data: databaseFileData
    }
};

export default async function (buffer, fileData) {
    try {
        let { name, path: filePath, extension } = fileData;

        for (const property of ["name", "path", "created_by", "extension"]) {
            if (property in fileData === false) {
                throw `missing file property ${property}`;
            }
        }
        const uuid = createUuid();
        const pathTarget = file.utility.makePathAbsolute(
            path.join(filePath, name + "." + extension),
            "file"
        );
        await file.system.writeFile(buffer, pathTarget);
        const stat = await fs.stat(pathTarget);
        fileData.uuid = uuid;
        fileData.kind = "file";
        fileData.type = "file";
        fileData.size = stat.size;
        await database.file.data.create(fileData);
        const fileDataCreated = await database.file.data.get(fileData.uuid);
        await addResource("file", fileData.uuid);
        try {
            const thumbNailUuids = await file.system.generateThumbnail(
                buffer,
                fileDataCreated
            );
            for (const uuid of thumbNailUuids) {
                await addResource("file", uuid);
            }
        } catch (error) {}
        await core.cache.session.rebuild();
        initializeMediaCache();
        return core.cache.core.getResourceByKey("file", "uuid", uuid, false);
    } catch (error) {
        throw error;
    }
}
