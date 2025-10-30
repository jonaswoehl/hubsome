import type { Context, ListenerTarget, ResourceUUID, RoleUpdate } from "@src/types/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget, options: ListenerOptions, utility: Context) {
    const { client, session, hook, getValueFromTarget } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid } = options;
        const { uuid: updated_by } = session.getIssuer();
        const roleData: RoleUpdate = {
            uuid,
            name: getValueFromTarget("name", target, "string"),
            code: getValueFromTarget("code", target, "string"),
            component: getValueFromTarget<string | null>("component", target, "string")?.split(",") ?? null,
            updated_by
        };
        await hook["role/update"](roleData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Rolle ${roleData.name} erfolgreich aktualisiert.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Aktualisieren der Rolle: ${error}`
        );
        throw error;
    }
}
