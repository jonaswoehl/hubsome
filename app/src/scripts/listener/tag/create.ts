import type { Context, ListenerTarget, TagInsert } from "@src/types/index.js";

export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { client, session, hook, getValueFromTarget } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const tagData: TagInsert = {
            name: getValueFromTarget("name", target, "string"),
            slug: getValueFromTarget("slug", target, "string"),
            internal: getValueFromTarget("internal", target, "boolean"),
            created_by
        };
        await hook["tag/create"](tagData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Tag ${tagData.name} erfolgreich erstellt.`
        );
        client.execute("toggleOverlay", "#overlay-post-create", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Erstellen des Tags: ${error}`
        );
        throw error;
    }
}
