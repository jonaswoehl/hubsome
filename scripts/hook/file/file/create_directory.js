import { create as fileSystemCreate } from "../../../file/system.js";
import { create as createUuid } from "../../../shared/uuid.js";
import { create as databaseFileCreate } from "../../../database/file/data.js";
import { initializeDatabaseFile, getResourceByKey } from "../../../core/cache/core.js";

const core = {
    cache: {
        core: {
            getResourceByKey,
            initializeDatabaseFile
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
        let {
            uuid,
            name,
            display_name,
            description,
            path,
            config,
            active,
            created_by
        } = fileData;

        for (const property of ["name", "path", "created_by"]) {
            if (property in fileData === false) {
                throw `missing directory property ${property}`
            }
        }

        if (!uuid) {
            uuid = createUuid()
        }
        
        await file.system.create(name, "file", "directory", path, null, null, created_by);
        await database.file.data.create(name, display_name ?? null, description ?? null, "file", "directory", path, null, null, config ?? null, active ?? true, new Date(), created_by, uuid);
        await core.cache.core.initializeDatabaseFile();
        
        return core.cache.core.getResourceByKey("file", "uuid", uuid, false)
    } catch(error) {
        throw error
    }
}