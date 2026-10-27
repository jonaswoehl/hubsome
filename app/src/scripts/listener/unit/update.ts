import type { Context, ListenerTarget, ResourceUUID, UnitUpdate } from "@src/types/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const { uuid } = options;
        if (!uuid) {
            throw "missing unit uuid";
        }
        const unitData: UnitUpdate = {
            uuid,
            name: getValueFromTarget("name", target, "string"),
            type: getValueFromTarget("type", target, "string"),
            symbol: getValueFromTarget("symbol", target, "string"),
            updated_by
        };
        await hook["unit/update"](unitData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Unit {name} updated successfully.", { name: unitData.name })
        );
        client.execute("toggleOverlay", "#overlay-post-create", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while updating the unit: {error}", { error })
        );
        throw error;
    }
}
