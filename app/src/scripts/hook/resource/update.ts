import type { Resource, File, ResourceUpdate } from "@src/types/index.js";

import fs from "fs/promises";

import database from "@src/scripts/database/index.js";
import { renameTable } from "@src/scripts/database/setup/initialize.js";
import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import file from "@src/scripts/file/index.js";
import shared from "@src/scripts/shared/index.js";

export default async function (
    resourceData: ResourceUpdate
): Promise<Resource> {
    const resourceDataOriginal = await database.resource.data.get(
        resourceData.uuid
    );
    if (!resourceDataOriginal) {
        throw `resource with uuid ${resourceData.uuid} not found`;
    }
    // the code names the table, which is renamed along with it
    shared.identifier.assert("resource", resourceData.code, { uuid: resourceData.uuid });
    await database.resource.data.update(resourceData);
    if (resourceDataOriginal.code !== resourceData.code) {
        await renameTable(resourceDataOriginal.code, resourceData.code);
        const resourceFields = await database.field.all.getByResource(
            resourceDataOriginal.code
        );
        if (resourceFields) {
            for (const item of resourceFields) {
                item.resource = resourceData.code;
                await database.field.data.update(item, true);
            }
            await core.cache.core.initializeResource("field");
        }
        const resourceMedia = await hook["file/media/get-for-resource"](
            resourceDataOriginal.code
        );
        if (resourceMedia) {
            for (const uuid of resourceMedia) {
                const fileData = core.cache.core.getResourceByKey<File>(
                    "file",
                    "uuid",
                    uuid
                );
                await hook["file/shared/move"](
                    fileData,
                    file.utility.replaceMediaPathResource(
                        fileData.path,
                        resourceData.code
                    )
                );
            }
            await fs.rm(
                file.utility.makePathAbsolute(
                    resourceDataOriginal.code,
                    "media"
                ),
                {
                    recursive: true
                }
            );
        }
    }
    await core.cache.core.initializeResourceDefinition();
    if (resourceDataOriginal.code !== resourceData.code) {
        core.cache.core.cache.delete(resourceDataOriginal.code);
    }
    await core.cache.core.initializeCustomResource(resourceData.code);
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey(
        "resource",
        "uuid",
        resourceData.uuid
    );
}
