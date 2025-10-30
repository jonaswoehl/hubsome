import type { Context, CookieInsert, ListenerTarget } from "@src/types/index.js";

export default async function (target: ListenerTarget[], options: Record<string,any>, utility: Context) {
    const { client, session, hook, getValueFromTarget } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const cookieData: CookieInsert = {
            code: getValueFromTarget("code", target, "string"),
            name: getValueFromTarget("name", target, "string"),
            type: getValueFromTarget("type", target, "string"),
            created_by
        };
        await hook["cookie/create"](cookieData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Cookie ${cookieData.name} erfolgreich erstellt.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Erstellen des Cookies: ${error}.`
        );
    }
}
