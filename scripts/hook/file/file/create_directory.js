import { create as fileSystemCreate, createDirectory } from "../../../file/system.js";
import { create as createUuid } from "../../../shared/uuid.js";
import { create as databaseFileCreate } from "../../../database/file/data.js";
import { initializeDatabaseFile, getResourceByKey } from "../../../core/cache/core.js";
import { rebuild } from "../../../core/cache/session.js";
import { makePathAbsolute } from "../../../file/utility.js";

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

const file = {
    system: {
        create: fileSystemCreate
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
            path
        } = fileData;
        for (const property of ["name", "path", "created_by"]) {
            if (property in fileData === false) {
                throw `missing file directory property ${property}`
            }
        }
        fileData.kind = "file";
        fileData.type = "directory";
        const uuid = createUuid();
        fileData.uuid = uuid;
        await createDirectory(makePathAbsolute(`${path}/${name}`, "file"));
        await database.file.data.create(fileData);
        await core.cache.core.initializeDatabaseFile();
        await core.cache.session.rebuild();
        return core.cache.core.getResourceByKey("file", "uuid", uuid)
    } catch(error) {
        throw error
    }
}