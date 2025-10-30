import { getResourceByKey } from "@src/scripts/core/cache/core.js";
import type { API, Context, ListenerTarget } from "@src/types/index.js";

export default async function (target: ListenerTarget, options: Record<string, any>, utility: Context) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid } = options;
        const { uuid: updated_by } = session.getIssuer();
        const apiData = getResourceByKey<API>("api", "uuid", uuid);
        if (!apiData) {
            throw `can not find api with uuid ${uuid}`
        }
        apiData.updated_by = updated_by;
        await hook["api/refresh-token"](apiData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `API Token erfolgreich aktualisiert.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Aktualiseren des API Tokens: ${error}.`
        );
        throw error;
    }
}
