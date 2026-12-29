import type { ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import { handleOnDelete } from "@src/scripts/hook/shared/on-delete.js";

export default async function (scriptUuid: ResourceUUID): Promise<void> {
    const scriptData = await database.script.data.get(scriptUuid);
    if (!scriptData) {
        throw `script with uuid ${scriptUuid} not found`;
    }
    await handleOnDelete("script", scriptUuid);
    await database.script.data.remove(scriptUuid);
    await database.resource_has_resource.all.removeResource(
        "script",
        scriptUuid
    );
    for (const resource of ["cookie", "script"]) {
        await core.cache.core.initializeResource(resource);
    }
    await core.cache.session.rebuild();
}
