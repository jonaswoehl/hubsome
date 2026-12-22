import type { Resource, ResourceUpdate } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import { transaction } from "@src/scripts/database/setup/connection.js";
import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";
import { isApiSegmentReserved } from "@src/scripts/api/reserved.js";
import { cacheRenamed, getRenameTarget, renameResource } from "./rename.js";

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
    const { code, uuid } = resourceData;
    const { code: codeBefore, template } = resourceDataOriginal;
    if (codeBefore !== code) {
        // its items would never be reached through /api/<code> - hubsome answers that path itself
        if (isApiSegmentReserved(code)) {
            throw `a resource can not be named ${code} as /api/${code} is a reserved api path`;
        }
        const target = await getRenameTarget(codeBefore, template);
        let media: { undo: () => Promise<void> } | null = null;
        try {
            // all of it together, or nothing
            await transaction(async function (client) {
                await database.resource.data.update(resourceData, client);
                media = await renameResource(codeBefore, code, target, client);
            });
        } catch (error) {
            await (media as { undo: () => Promise<void> } | null)?.undo();
            throw error;
        }
        await cacheRenamed(codeBefore, code);
    } else {
        await database.resource.data.update(resourceData);
        await core.cache.core.initializeResourceDefinition();
        await core.cache.core.initializeCustomResource(code);
    }
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("resource", "uuid", uuid);
}
