import type { Script, ScriptUpdate } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";

export default async function (scriptData: ScriptUpdate): Promise<Script> {
    const { uuid } = scriptData;
    shared.identifier.assert("script", scriptData.code, { uuid: scriptData.uuid });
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
