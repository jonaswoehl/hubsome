import { promises as fs } from "fs";
import { get, updatePath } from "../../../database/file/data.js";
const database = {
    file: {
        data: {
            get,
            updatePath
        }
    }
};

import { rebuild } from "../../../core/cache/session.js";
import {
    initializeResource,
    getResourceByKey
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
import { initializeCache as initializeMediaCache } from "../../../core/cache/media.js";
import { makePathAbsolute } from "../../../file/utility.js";

/**
 *
 * @param {import("@hubsome/types").File} fileData
 * @param {string | import("@hubsome/types").File} target
 * @returns {Promise<import("@hubsome/types").File>} the updated file dataset of the moved file
 */
export default async function (fileData, target) {
    try {
        const targetIsFileData =
            typeof target === "object" && target.type === "directory";
        const pathNew = targetIsFileData
            ? `${target.path}/${target.name}`
            : target;
        const fileDataCurrent = await database.file.data.get(fileData.uuid);
        const pathAbsoluteOld = makePathAbsolute(
            `${fileDataCurrent.path}/${fileDataCurrent.name}.${fileDataCurrent.extension}`,
            fileData.kind
        );
        const pathAbbsoluteNew = makePathAbsolute(
            `${pathNew}/${fileDataCurrent.name}.${fileDataCurrent.extension}`,
            fileData.kind
        );
        await fs.mkdir(makePathAbsolute(pathNew, fileData.kind), {
            recursive: true
        });
        await fs.rename(pathAbsoluteOld, pathAbbsoluteNew);
        await database.file.data.updatePath(fileData.uuid, pathNew);
        for (const resource of ["file", "policy"]) {
            await initializeResource(resource);
        }
        await core.cache.session.rebuild();
        if (fileData.kind === "media") {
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
