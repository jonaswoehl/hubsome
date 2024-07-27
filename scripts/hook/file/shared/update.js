import { get, update } from "../../../database/file/data.js";
import { extendableResources } from "../../../database/file/shared.js";
import { update as resourceHasResourceUpdate } from "../../../database/resource_has_resource/all.js";
const database = {
    file: {
        data: {
            get,
            update
        }
    },
    resource_has_resource: {
        all: {
            update: resourceHasResourceUpdate
        }
    }
}

import { rebuild } from "../../../core/cache/session.js";
import { initializeDatabaseFile, getResourceByKey, initializeDatabasePolicy } from "../../../core/cache/core.js";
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

import { rename } from "../../../file/system.js";
import { initializeCache as initializeMediaCache } from "../../../helper/media.js";
import { resource_has_resource } from "../../../database/index.js";
const file = {
    system: {
        rename
    }
}

export default async function (fileData) {
    try {
        const fileDataCurrent = await database.file.data.get(fileData.uuid);
        if (fileDataCurrent.name !== fileData.name) {
            await file.system.rename(fileDataCurrent, fileData.name)
        }
        await database.file.data.update(fileData);
        for (const { resource, code } of extendableResources) {
            await database.resource_has_resource.all.update("file", fileData.uuid, code, fileData[code].map(function(item) {
                return {
                    target_resource_uuid: item,
                    target_resource: resource
                }
            }))
        }
        await core.cache.core.initializeDatabaseFile();
        await initializeDatabasePolicy();
        await core.cache.session.rebuild();
        if (fileDataCurrent.kind === "media") {
            initializeMediaCache()
        }
        return core.cache.core.getResourceByKey("file", "uuid", fileData.uuid, false)
    } catch(error) {
        throw error
    }
}