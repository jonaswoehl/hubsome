import type { Script, ScriptInsert } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";

export default async function (scriptData: ScriptInsert): Promise<Script> {
    shared.identifier.assert("script", scriptData.code);
    const uuid = await database.script.data.create(scriptData);
    await core.cache.core.addResource("script", uuid);
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("script", "uuid", uuid);
}
