import type { FileRaw, ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import file from "@src/scripts/file/index.js";
import hook from "@src/scripts/hook/index.js";

import fs from "fs/promises";

export default async function (
    fileUuid: ResourceUUID,
    options?: {
        /** skip rebuilding the core cache, can be helpful for performance improvements when batch deleting */
        cache_rebuild?: boolean;
    }
): Promise<void> {
    const fileData = await database.file.data.get(fileUuid);
    if (!fileData) {
        throw `file with uuid ${fileUuid} not found`;
    }
    await database.file.shared.extend(fileData);
    const filesToProcess: FileRaw[] = [fileData];
    if (fileData.config?.original) {
        const linkedFileUuids =
            await database.resource_has_resource.all.getBySourceResourceAndCode(
                "file",
                fileUuid,
                "version"
            );
        if (linkedFileUuids) {
            for (const item of linkedFileUuids) {
                const fileData = await database.file.data.get(item);
                if (!fileData) {
                    continue;
                }
                filesToProcess.push(fileData);
            }
        }
    }
    for (const item of filesToProcess) {
        try {
            const pathRelative = file.utility.createPathRelative(item);
            const pathAbsolute = file.utility.makePathAbsolute(
                pathRelative,
                item.kind
            );
            switch (item.type) {
                case "file":
                    await fs.rm(pathAbsolute);
                    await hook["file/media/delete-for-resource"](
                        "file",
                        item.uuid,
                        null,
                        {
                            cache_rebuild: false
                        }
                    );
                    break;
                case "directory":
                    await fs.rm(pathAbsolute, {
                        recursive: true
                    });
                    await hook["file/media/delete-for-resource"](
                        "file",
                        item.uuid,
                        null,
                        {
                            cache_rebuild: false
                        }
                    );
                    const children = await database.file.all.getChildren(
                        item,
                        true
                    );
                    if (children) {
                        for (const child of children) {
                            await database.file.data.remove(child.uuid);
                            await hook["file/media/delete-for-resource"](
                                "file",
                                child.uuid,
                                null,
                                {
                                    cache_rebuild: false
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
    await core.cache.core.initializeResource("file");
    if (fileData.kind === "media") {
        core.cache.media.initializeCache();
    }
    await core.cache.session.rebuild();
}
