import type { Context, ListenerTarget, WebhookInsert } from "@src/types/index.js";

export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { client, session, hook, getValueFromTarget } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const webhookData: WebhookInsert = {
            name: getValueFromTarget("name", target, "string"),
            url: getValueFromTarget("url", target, "string"),
            created_by
        };
        await hook["webhook/create"](webhookData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Webhook ${webhookData.name} erfolgreich erstellt.`
        );
        client.execute("toggleOverlay", "#overlay-webhook-create", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Erstellen des Webhooks: ${error}`
        );
        throw error;
    }
}
