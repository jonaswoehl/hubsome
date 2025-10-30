import type { Context, CookieUpdate, ListenerTarget, ResourceUUID } from "@src/types/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, hook, getValueFromTarget } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const { uuid } = options;
        const cookieData: CookieUpdate = {
            uuid,
            code: getValueFromTarget("code", target, "string"),
            type: getValueFromTarget("type", target, "string"),
            name: getValueFromTarget("name", target, "string"),
            description: getValueFromTarget("description", target, "string"),
            business_uuid: getValueFromTarget("business", target, "string"),
            necessary: getValueFromTarget("necessary", target, "boolean"),
            active: getValueFromTarget("active", target, "boolean"),
            updated_by
        };
        await hook["cookie/update"](cookieData);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Cookie ${cookieData.name} erfolgreich aktualisiert.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Bearbeiten des Cookies: ${error}`
        );
        throw error;
    }
}
