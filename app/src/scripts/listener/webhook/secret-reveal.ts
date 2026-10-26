import type { Context, ListenerTarget } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";

/**
 * shows the secret of a webhook - it is needed by whoever receives the deliveries, to check their
 * signature
 */
export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { client } = utility;
    try {
        const secret = await database.webhook.data.getSecret(options.uuid);
        if (!secret) {
            throw `can not find webhook with uuid ${options.uuid}`;
        }
        client.execute("revealToken", "#webhook-secret-revealed", secret);
    } catch (error) {
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Anzeigen des Secrets: ${error}.`
        );
        throw error;
    }
}
