import type { Context, ListenerTarget, ScriptInsert } from "@src/types/index.js";

export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { client, session, hook, getValueFromTarget } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const scriptData: ScriptInsert = {
            name: getValueFromTarget("name", target, "string"),
            code: getValueFromTarget("code", target, "string"),
            created_by
        };
        await hook["script/create"](scriptData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Script ${scriptData.name} erfolgreich erstellt.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Erstellen des Scripts: ${error}.`
        );
    }
}
