import type { AiInstanceInsert, Context, ListenerTarget } from "@src/types/index.js";

import { completeCreate } from "@src/scripts/listener/shared.js";

export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const aiInstanceData: AiInstanceInsert = {
            code: getValueFromTarget<string>("code", target, "string").trim(),
            name: getValueFromTarget<string>("name", target, "string").trim(),
            type: getValueFromTarget("type", target, "string"),
            created_by
        };
        await hook["ai_instance/create"](aiInstanceData);
        await completeCreate(client, "ai_instance");
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("AI instance {name} created successfully.", { name: aiInstanceData.name })
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while creating the AI instance: {error}", { error })
        );
        throw error;
    }
}
