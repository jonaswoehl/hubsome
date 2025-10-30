import type { Context, ListenerTarget, UserInsert } from "@src/types/index.js";

export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { client, session, hook, getValueFromTarget } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const userData: UserInsert = {
            first_name: getValueFromTarget("first_name", target, "string"),
            last_name: getValueFromTarget("last_name", target, "string"),
            email: getValueFromTarget("email", target, "string"),
            gender_uuid: getValueFromTarget("gender", target, "string"),
            role_uuid: getValueFromTarget("role", target, "string"),
            created_by
        };
        await hook["user/create"](userData);
        await client.refresh(".resource-list");
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Benutzer ${userData.first_name} ${userData.last_name} erfolgreich erstellt.`
        );
        client.execute("toggleOverlay", "#overlay-user-create", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Erstellen des Benutzers: ${error}.`
        );
        client.execute("toggleOverlay", "#overlay-user-create", false);
        throw error;
    }
}
