import type { Context, ListenerTarget, UnitInsert } from "@src/types/index.js";

export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { client, session, hook, getValueFromTarget } = utility;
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
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Einheit ${unitData.name} erfolgreich erstellt.`
        );
        client.execute("toggleOverlay", "#overlay-post-create", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Erstellen der Einheit: ${error}`
        );
        throw error;
    }
}
