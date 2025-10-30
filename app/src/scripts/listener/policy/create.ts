import type { Context, ListenerTarget, PolicyInsert } from "@src/types/index.js";

export default async function (target: ListenerTarget[], options: Record<string,any>, utility: Context) {
    const { client, session, hook, getValueFromTarget } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const policyData: PolicyInsert = {
            code: getValueFromTarget("code", target, "string"),
            name: getValueFromTarget("name", target, "string"),
            created_by
        };
        await hook["policy/create"](policyData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Policy ${policyData.name} erfolgreich erstellt.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Erstellen der Policys: ${error}.`
        );
    }
}
