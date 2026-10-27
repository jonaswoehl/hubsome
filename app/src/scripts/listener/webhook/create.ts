import type { Context, ListenerTarget, WebhookInsert } from "@src/types/index.js";

export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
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
            locale.translate("Webhook {name} created successfully.", { name: webhookData.name })
        );
        client.execute("toggleOverlay", "#overlay-webhook-create", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while creating the webhook: {error}", { error })
        );
        throw error;
    }
}
