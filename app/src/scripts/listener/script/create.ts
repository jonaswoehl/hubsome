import type { Context, ListenerTarget, ScriptInsert } from "@src/types/index.js";

import { completeCreate } from "@src/scripts/listener/shared.js";

export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const scriptData: ScriptInsert = {
            name: getValueFromTarget("name", target, "string"),
            code: getValueFromTarget("code", target, "string"),
            created_by
        };
        await hook["script/create"](scriptData);
        await completeCreate(client, "script");
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Script {name} created successfully.", { name: scriptData.name })
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while creating the script: {error}.", { error })
        );
    }
}
