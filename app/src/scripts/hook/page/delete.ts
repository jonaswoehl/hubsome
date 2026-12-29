import type { ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import { handleOnDelete } from "@src/scripts/hook/shared/on-delete.js";

export default async function (uuid: ResourceUUID, resourceCode?: ResourceIdentifier): Promise<void> {
    const pageData = await database.page.data.get(uuid);
    if (!pageData) {
        throw `page with uuid ${uuid} not found`;
    }
    if (pageData.default) {
        throw "trying to delete default page";
    }
    await handleOnDelete("page", uuid);
    await database.page.data.remove(uuid);
    await database.resource_has_resource.all.removeResource("page", uuid);
    await hook["file/media/delete-for-resource"]("page", uuid, null, { event: false });
    for (const resource of ["page", "file"]) {
        await core.cache.core.initializeResource(resource);
    }
    await core.cache.session.rebuild();
}
