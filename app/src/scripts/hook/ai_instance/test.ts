import type { AiCapability, AiInstance, AiInstanceTestResult, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import { testInstance } from "@src/scripts/ai/service.js";

/** what the test can not find out - kept as the administration set it */
const capabilityManual: AiCapability[] = ["vision", "streaming"];

/**
 * tests the connection of an ai instance and stores the capabilities it found - see `testInstance` - and the models of
 * the endpoint, also when the test failed (e.g. as no model is chosen yet). the instance may be inactive, so it can be
 * tested before it is used
 */
export default async function (uuid: ResourceUUID): Promise<AiInstanceTestResult> {
    const aiInstance = core.cache.core.getResourceByKey<AiInstance>("ai_instance", "uuid", uuid);
    if (!aiInstance) {
        throw `can not find ai instance with uuid ${uuid}`;
    }
    const result = await testInstance(aiInstance);
    // the models are kept even when the test fails - a new instance has no model yet, and the list is what it is chosen from
    const model = result.model.length > 0 ? { config: { ...aiInstance.config, model_available: result.model } } : {};
    if (!result.ok && result.model.length === 0) {
        return result;
    }
    const capability = result.ok
        ? [...result.capability, ...(aiInstance.capability ?? []).filter(item => capabilityManual.includes(item))]
        : aiInstance.capability;
    // only the capabilities and the models found - everything left out keeps its value
    await database.ai_instance.data.update({
        uuid: aiInstance.uuid,
        type: aiInstance.type,
        code: aiInstance.code,
        name: aiInstance.name,
        capability,
        ...model,
        updated_by: aiInstance.updated_by ?? aiInstance.created_by
    });
    await core.cache.core.updateResource("ai_instance", uuid);
    if (result.ok) {
        result.capability = capability ?? [];
    }
    return result;
}
