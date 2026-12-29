import type { ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import { handleOnDelete } from "@src/scripts/hook/shared/on-delete.js";

export default async function (navigationUuid: ResourceUUID): Promise<void> {
    await handleOnDelete("navigation", navigationUuid);
    await database.navigation.data.remove(navigationUuid);
    const sectionUuid =
        await database.resource_has_resource.all.getBySourceResourceAndCode(
            "navigation",
            navigationUuid,
            "section"
        );
    if (sectionUuid) {
        for (const uuid of sectionUuid) {
            await hook["section/delete"](uuid);
        }
    }
    await database.resource_has_resource.all.removeResource(
        "navigation",
        navigationUuid
    );
    await core.cache.core.initializeResource("navigation");
    await core.cache.session.rebuild();
}
