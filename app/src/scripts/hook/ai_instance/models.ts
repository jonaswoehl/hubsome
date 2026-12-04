import type { AiInstance, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import { listModels } from "@src/scripts/ai/service.js";

/**
 * reads the models the endpoint of an ai instance offers and keeps them with the instance - the edit page offers them
 * to choose from. works without a model, so a new instance can pick its first one
 */
export default async function (uuid: ResourceUUID): Promise<string[]> {
    const aiInstance = core.cache.core.getResourceByKey<AiInstance>("ai_instance", "uuid", uuid);
    if (!aiInstance) {
        throw `can not find ai instance with uuid ${uuid}`;
    }
    const model = await listModels(aiInstance);
    // only the list - everything left out keeps its value
    await database.ai_instance.data.update({
        uuid: aiInstance.uuid,
        type: aiInstance.type,
        code: aiInstance.code,
        name: aiInstance.name,
        config: { ...aiInstance.config, model_available: model },
        updated_by: aiInstance.updated_by ?? aiInstance.created_by
    });
    await core.cache.core.updateResource("ai_instance", uuid);
    return model;
}
