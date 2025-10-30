import type { Context, ListenerTarget, ResourceUUID, TagUpdate } from "@src/types/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, hook, getValueFromTarget } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const { uuid } = options;
        if (!uuid) {
            throw "missing tag uuid";
        }
        const tagData: TagUpdate = {
            uuid,
            name: getValueFromTarget("name", target, "string"),
            slug: getValueFromTarget("slug", target, "string"),
            description: getValueFromTarget("description", target, "string"),
            internal: getValueFromTarget("internal", target, "boolean"),
            active: getValueFromTarget("active", target, "boolean"),
            updated_by
        };
        await hook["tag/update"](tagData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Tag ${tagData.name} erfolgreich aktualisiert.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Aktualisieren des Tags: ${error}`
        );
        throw error;
    }
}
