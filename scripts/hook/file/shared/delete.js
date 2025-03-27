import { get, remove } from "../../../database/file/data.js";
import { extend } from "../../../database/file/shared.js";
import { getChildren } from "../../../database/file/all.js";
import {
    removeResource,
    getBySourceResourceAndCode
} from "../../../database/resource_has_resource/all.js";
const database = {
    file: {
        all: {
            getChildren
        },
        data: {
            get,
            remove
        },
        shared: {
            extend
        }
    },
    resource_has_resource: {
        all: {
            removeResource,
            getBySourceResourceAndCode
        }
    }
};
import { promises as fs } from "fs";

import { createPathRelative, makePathAbsolute } from "../../../file/utility.js";
import deleteForResource from "../media/delete-for-resource.js";
import { initializeResource } from "../../../core/cache/core.js";
import { rebuild } from "../../../core/cache/session.js";
import { initializeCache as initializeMediaCache } from "../../../core/cache/media.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
};

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} fileUuid
 * @param {object} [options]
 * @param {boolean} [options.cache_rebuild] skip rebuilding the core cache, can be helpful for performance improvements when batch deleting
 * @returns {Promise<void>}
 */
export default async function (fileUuid, options) {
    try {
        const fileData = await database.file.data.get(fileUuid);
        await database.file.shared.extend(fileData);
        const filesToProcess = [fileData];
        if (fileData.config?.original) {
            const linkedFileUuids =
                await database.resource_has_resource.all.getBySourceResourceAndCode(
                    "file",
                    fileUuid,
                    "version"
                );
            for (const item of linkedFileUuids) {
                filesToProcess.push(await database.file.data.get(item));
            }
        }
        for (const item of filesToProcess) {
            try {
                const pathRelative = createPathRelative(item);
                const pathAbsolute = makePathAbsolute(pathRelative, item.kind);
                switch (item.type) {
                    case "file":
                        await fs.rm(pathAbsolute);
                        await deleteForResource("file", item.uuid, null, {
                            rebuild_cache: false
                        });
                        break;
                    case "directory":
                        await fs.rm(pathAbsolute, {
                            recursive: true
                        });
                        await deleteForResource("file", item.uuid, null, {
                            rebuild_cache: false
                        });
                        const children = await database.file.all.getChildren(
                            item,
                            true
                        );
                        if (children) {
                            for (const child of children) {
                                await database.file.data.remove(child.uuid);
                                await deleteForResource(
                                    "file",
                                    child.uuid,
                                    null,
                                    {
                                        rebuild_cache: false
                                    }
                                );
                            }
                        }
                        break;
                }
                await database.file.data.remove(item.uuid);
                await database.resource_has_resource.all.removeResource(
                    "file",
                    item.uuid
                );
            } catch (error) {}
        }
        if (options?.cache_rebuild === false) {
            return;
        }
        await initializeResource("file");
        if (fileData.kind === "media") {
            initializeMediaCache();
        }
        await core.cache.session.rebuild();
    } catch (error) {
        throw error;
    }
}
