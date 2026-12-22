import type {
    Resource,
    ResourceInsert,
    ResourceUUID
} from "@src/types/index.js";

import fs from "fs/promises";

import database from "@src/scripts/database/index.js";
import { deleteTable } from "@src/scripts/database/setup/initialize.js";
import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import file from "@src/scripts/file/index.js";

export default async function (resourceUuid: ResourceUUID): Promise<void> {
    const resourceData = await database.resource.data.get(resourceUuid);
    if (!resourceData) {
        throw `resource with uuid ${resourceUuid} not found`;
    }
    await database.resource.data.remove(resourceUuid);
    const resourceMedia = await hook["file/media/get-for-resource"](
        resourceData.code
    );
    if (resourceMedia) {
        for (const uuid of resourceMedia) {
            // an image takes its sizes along, which are in the list as well
            if (await database.file.data.get(uuid)) {
                await hook["file/shared/delete"](uuid);
            }
        }
        await fs.rm(file.utility.makePathAbsolute(resourceData.code, "media"), {
            recursive: true,
            force: true
        });
    }
    const resourceFields = await database.field.all.getByResource(
        resourceData.code
    );
    if (resourceFields) {
        for (const item of resourceFields) {
            await database.field.data.remove(item.uuid);
        }
    }
    await deleteTable(resourceData.code);
    await database.revision.data.removeByResource(resourceData.code);
    await database.publication.data.removeByResource(resourceData.code);
    for (const resource of ["field", "publication", "resource"]) {
        await core.cache.core.initializeResource(resource);
    }
    await core.cache.session.rebuild();
}
