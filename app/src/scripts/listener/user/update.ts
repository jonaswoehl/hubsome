import type { Context, ListenerTarget, ResourceUUID, UserUpdate } from "@src/types/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, hook, getValueFromTarget } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const { uuid } = options;
        const userData: UserUpdate = {
            uuid,
            gender_uuid: getValueFromTarget("gender", target, "string"),
            first_name: getValueFromTarget("first_name", target, "string"),
            last_name: getValueFromTarget("last_name", target, "string"),
            email: getValueFromTarget("email", target, "string"),
            business_uuid: getValueFromTarget<string | null>("business", target, "string"),
            role_uuid: getValueFromTarget("role", target, "string"),
            active: getValueFromTarget("active", target, "boolean"),
            updated_by
        };
        await hook["user/update"](userData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Benutzer ${userData.first_name} ${userData.last_name} erfolgreich aktualisiert.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Aktualisieren des Benutzers: ${error}`
        );
        throw error;
    }
}
