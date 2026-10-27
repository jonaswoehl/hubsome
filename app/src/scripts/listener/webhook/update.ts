import type { Context, ListenerTarget, UUID, WebhookMethod, WebhookUpdate } from "@src/types/index.js";

type ListenerOptions = {
    uuid: UUID;
};

/** the checkboxes of the events, e.g. `event_page.update` - see views/site/webhook/edit.hbs */
const eventPrefix = "event_";

/** the events entered by hand, comma separated - e.g. the ones of an extension */
const eventCustomName = "event_custom";

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, hook, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid } = options;
        const { uuid: updated_by } = session.getIssuer();
        const webhookData: WebhookUpdate = {
            uuid,
            name: "",
            description: null,
            url: "",
            method: "post",
            event: [],
            active: false,
            updated_by
        };
        for (const item of target) {
            const name = item.attributes.name;
            if (!name) {
                continue;
            }
            if (name === eventCustomName) {
                if (typeof item.value === "string") {
                    webhookData.event.push(...item.value.split(",").map(key => key.trim()).filter(Boolean));
                }
                continue;
            }
            if (name.startsWith(eventPrefix)) {
                if (item.value === true) {
                    webhookData.event.push(name.slice(eventPrefix.length));
                }
                continue;
            }
            switch (name) {
                case "name":
                case "url":
                    webhookData[name] = typeof item.value === "string" ? item.value : "";
                    break;
                case "method":
                    webhookData.method = (typeof item.value === "string" ? item.value : "post") as WebhookMethod;
                    break;
                case "description":
                    webhookData.description = typeof item.value === "string" ? item.value : null;
                    break;
                case "active":
                    webhookData.active = item.value === true;
                    break;
            }
        }
        await hook["webhook/update"](webhookData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Webhook {name} updated successfully.", { name: webhookData.name })
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while updating the webhook: {error}", { error })
        );
        throw error;
    }
}
