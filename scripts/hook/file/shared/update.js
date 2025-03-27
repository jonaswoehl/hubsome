import { get, update } from "../../../database/file/data.js";
import { extendableResources } from "../../../database/file/shared.js";
import { updateExtendableResources } from "../../../database/resource_has_resource/all.js";
const database = {
    file: {
        data: {
            get,
            update
        }
    }
};

import { rebuild } from "../../../core/cache/session.js";
import {
    initializeResource,
    getResourceByKey,
    updateResource
} from "../../../core/cache/core.js";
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

import { rename } from "../../../file/system.js";
import { initializeCache as initializeMediaCache } from "../../../core/cache/media.js";
const file = {
    system: {
        rename
    }
};

/**
 *
 * @param {import("@hubsome/types").File} fileData
 * @returns {Promise<import("@hubsome/types").File>} the updated file dataset
 */
export default async function (fileData) {
    try {
        const fileDataCurrent = await database.file.data.get(fileData.uuid);
        if (fileDataCurrent.name !== fileData.name) {
            await file.system.rename(fileDataCurrent, fileData.name);
        }
        await database.file.data.update(fileData);
        await updateExtendableResources("file", fileData, extendableResources);
        await updateResource("file", fileData.uuid);
        for (const resource of ["policy"]) {
            await initializeResource(resource);
        }
        await core.cache.session.rebuild();
        if (fileDataCurrent.kind === "media") {
            initializeMediaCache();
        }
        return core.cache.core.getResourceByKey(
            "file",
            "uuid",
            fileData.uuid,
            false
        );
    } catch (error) {
        throw error;
    }
}
