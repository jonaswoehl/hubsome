import type { AiInstance, Context, ListenerTarget, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { completeDelete } from "@src/scripts/listener/shared.js";

type ListenerOptions = {
    uuid: ResourceUUID;
};

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, hook, getValueFromTarget, locale } = utility;
    client.execute("toggleLoadingOverlay", true);
    try {
        const nameValidation = getValueFromTarget("name", target, "string");
        const { uuid } = options;
        const aiInstance = core.cache.core.getResourceByKey<AiInstance>("ai_instance", "uuid", uuid);
        if (!aiInstance) {
            throw `ai instance with uuid ${uuid} not found`;
        }
        if (nameValidation !== aiInstance.name) {
            throw `name validation input ${nameValidation} not matching name ${aiInstance.name}`;
        }
        await hook["ai_instance/delete"](uuid);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("AI instance {name} deleted successfully.", { name: aiInstance.name })
        );
        await completeDelete(client);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while deleting the AI instance: {error}", { error })
        );
        throw error;
    }
}
