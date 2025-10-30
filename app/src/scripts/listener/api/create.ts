import type { APIInsert, Context, ListenerTarget } from "@src/types/index.js";

export default async function (target: ListenerTarget[], options: Record<string,any>, utility: Context) {
    const { client, session, hook, getValueFromTarget } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const apiData: APIInsert = {
            name: getValueFromTarget("name", target, "string"),
            token_uuid: "",
            created_by
        };
        await hook["api/create"](apiData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `API ${apiData.name} erfolgreich erstellt.`
        );
        client.execute("toggleOverlay", "#overlay-api-create", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Erstellen der Seite: ${error}`
        );
        throw error;
    }
}
