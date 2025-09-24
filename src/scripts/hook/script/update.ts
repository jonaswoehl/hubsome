import type { ResourceUUID, Script, ScriptUpdate } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

export default async function (scriptData: ScriptUpdate): Promise<Script> {
    const { uuid } = scriptData;
    await database.script.data.update(scriptData);
    await database.resource_has_resource.all.updateExtendableResources(
        "script",
        scriptData,
        database.script.shared.extendableResources
    );
    await core.cache.core.updateResource("script", uuid);
    for (const resource of ["cookie", "page"]) {
        await core.cache.core.initializeResource(resource);
    }
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("script", "uuid", uuid);
}
