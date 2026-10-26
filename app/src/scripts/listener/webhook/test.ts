import type { Context, ListenerTarget } from "@src/types/index.js";

/**
 * sends the test event `webhook.test` to a webhook and reports the delivery result
 */
export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { client, hook, session } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const result = await hook["webhook/test"](options.uuid, session.getIssuer().uuid);
        await client.refresh("#webhook-delivery");
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            result.success ? "#overlay-status-success" : "#overlay-status-error",
            result.success
                ? `Test erfolgreich zugestellt (HTTP ${result.status}, ${result.duration} ms).`
                : `Test fehlgeschlagen: ${result.error}`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Senden des Tests: ${error}.`
        );
        throw error;
    }
}
