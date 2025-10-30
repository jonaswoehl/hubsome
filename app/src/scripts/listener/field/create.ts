import type { Context, FieldInsert, ListenerTarget } from "@src/types/index.js";
import type { FileInfoOptions } from "prettier";

export default async function (target: ListenerTarget[], options: Record<string,any>, utility: Context) {
    const { client, session, hook, getValueFromTarget } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const fieldData: FieldInsert = {
            resource: getValueFromTarget("resource", target, "string"),
            type: getValueFromTarget("type", target, "string"),
            code: getValueFromTarget("code", target, "string"),
            name: getValueFromTarget("name", target, "string"),
            created_by
        };
        await hook["field/create"](fieldData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Feld ${fieldData.name} erfolgreich erstellt.`
        );
        client.execute("toggleOverlay", "#overlay-field-create", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler bei der Erstellung des Felds: ${error}`
        );
        client.execute("toggleOverlay", "#overlay-field-create", false);
        throw error;
    }
}
