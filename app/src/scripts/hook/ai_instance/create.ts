import type { AiInstance, AiInstanceInsert } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

import { assertValid } from "./shared.js";

export default async function (aiInstanceData: AiInstanceInsert): Promise<AiInstance> {
    assertValid(aiInstanceData);
    // the first instance becomes the default, so that a call naming none has one to go to
    const isFirst = (core.cache.core.get<AiInstance>("ai_instance") ?? []).length === 0;
    const uuid = await database.ai_instance.data.create({
        ...aiInstanceData,
        default: aiInstanceData.default ?? isFirst
    });
    if (aiInstanceData.default) {
        await database.ai_instance.data.clearDefault(uuid);
        await core.cache.core.initializeResource("ai_instance");
    } else {
        await core.cache.core.addResource("ai_instance", uuid);
    }
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("ai_instance", "uuid", uuid);
}
