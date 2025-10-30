import type { Context, ListenerTarget, PageInsert } from "@src/types/index.js";

export default async function (target: ListenerTarget[], options: Record<string,any>, utility: Context) {
    const { client, session, hook, getValueFromTarget } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const pageData: PageInsert = {
            slug: getValueFromTarget("slug", target, "string"),
            title: getValueFromTarget("title", target, "string"),
            created_by
        };
        await hook["page/create"](pageData);
        await client.refresh(".resource-list");
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Seite ${pageData.slug} erfolgreich erstellt.`
        );
        client.execute("toggleOverlay", "#overlay-page-create", false);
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
