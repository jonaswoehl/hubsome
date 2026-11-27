import type { Context, GlobalInsert, ListenerTarget } from "@src/types/index.js";

import { completeCreate } from "@src/scripts/listener/shared.js";

export default async function (target: ListenerTarget[], options: Record<string,any>, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const globalData: GlobalInsert = {
            code: getValueFromTarget("code", target, "string"),
            name: getValueFromTarget("name", target, "string"),
            value: getValueFromTarget("value", target),
            created_by
        };
        await hook["global/create"](globalData);
        await completeCreate(client, "global");
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Variable {name} created successfully.", { name: globalData.name })
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while creating the variable: {error}", { error })
        );
        throw error;
    }
}
