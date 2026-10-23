import type { ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import hook from "@src/scripts/hook/index.js";
import { createMediaPathRelative } from "@src/scripts/file/utility.js";

import { getMultiMediaField, multiMediaNamePattern } from "./shared.js";

/**
 * removes one image of a `multi_media` field of a resource item, along with all of its versions
 */
export default async function (
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    code: string,
    name: string
): Promise<void> {
    getMultiMediaField(resource, code);
    if (!multiMediaNamePattern.test(name)) {
        throw `invalid image name ${name}`;
    }
    const pathRelative = createMediaPathRelative(resource, resourceUuid, code);
    const files = [...core.cache.media.cacheMedia.values()]
        .filter(function (item) {
            return item.path === pathRelative && (item.name === name || item.name.startsWith(`${name}_`));
        })
        // the original first - deleting it takes the versions linked to it along
        .sort(function (a, b) {
            return Number(Boolean(b.config?.original)) - Number(Boolean(a.config?.original));
        });
    if (files.length === 0) {
        throw `image ${name} not found`;
    }
    for (const item of files) {
        if (!(await database.file.data.get(item.uuid))) {
            continue;
        }
        await hook["file/shared/delete"](item.uuid, { cache_rebuild: false });
    }
    await core.cache.core.initializeResource("file");
    core.cache.media.initializeCache();
    await core.cache.session.rebuild();
}
