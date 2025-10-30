import type { Context, GlobalUpdate, ListenerTarget, ResourceUUID } from "@src/types/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, hook, getValueFromTarget } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const { uuid } = options;
        const globalData: GlobalUpdate = {
            uuid,
            code: getValueFromTarget("code", target, "string"),
            value: getValueFromTarget("value", target, "string"),
            name: getValueFromTarget("name", target, "string"),
            description: getValueFromTarget("description", target, "string"),
            localize: getValueFromTarget("localize", target, "boolean"),
            encrypt: getValueFromTarget("encrypt", target, "boolean"),
            updated_by
        };
        await hook["global/update"](globalData);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Variable ${globalData.name} erfolgreich aktualisiert.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler bei der Aktualisierung der Variable: ${error}`
        );
        throw error;
    }
}
