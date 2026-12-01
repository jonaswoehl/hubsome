import type { AiCapability, AiInstance, AiInstanceTestResult, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import { testInstance } from "@src/scripts/ai/service.js";

/** what the test can not find out - kept as the administration set it */
const capabilityManual: AiCapability[] = ["vision", "streaming"];

/**
 * tests the connection of an ai instance and stores the capabilities it found - see `testInstance`. the instance
 * may be inactive, so it can be tested before it is used
 */
export default async function (uuid: ResourceUUID): Promise<AiInstanceTestResult> {
    const aiInstance = core.cache.core.getResourceByKey<AiInstance>("ai_instance", "uuid", uuid);
    if (!aiInstance) {
        throw `can not find ai instance with uuid ${uuid}`;
    }
    const result = await testInstance(aiInstance);
    if (result.ok) {
        const capability = [
            ...result.capability,
            ...aiInstance.capability.filter(item => capabilityManual.includes(item))
        ];
        // only the capabilities and the models found - everything left out keeps its value
        await database.ai_instance.data.update({
            uuid: aiInstance.uuid,
            type: aiInstance.type,
            code: aiInstance.code,
            name: aiInstance.name,
            capability,
            ...(result.model.length > 0 ? { config: { ...aiInstance.config, model_available: result.model } } : {}),
            updated_by: aiInstance.updated_by ?? aiInstance.created_by
        });
        await core.cache.core.updateResource("ai_instance", uuid);
        result.capability = capability;
    }
    return result;
}
