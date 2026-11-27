import type { Context, ListenerTarget, UnitInsert } from "@src/types/index.js";

import { completeCreate } from "@src/scripts/listener/shared.js";

export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const unitData: UnitInsert = {
            name: getValueFromTarget("name", target, "string"),
            type: getValueFromTarget("type", target, "string"),
            symbol: getValueFromTarget("symbol", target, "string"),
            created_by
        };
        await hook["unit/create"](unitData);
        await completeCreate(client, "unit");
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Unit {name} created successfully.", { name: unitData.name })
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while creating the unit: {error}", { error })
        );
        throw error;
    }
}
