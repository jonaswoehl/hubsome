import type { Context, ResourceUUID, Webhook } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
};

/**
 * duplicates a webhook, e.g. from the resource list: the copy gets the name with the addition "(Copy)" - along with
 * the description, the url, the method and the subscribed events. the signing secret is not copied, `webhook/create`
 * creates a new one. the copy is inactive, so it does not send events unnoticed
 */
export default async function (target: unknown, options: ListenerOptions, utility: Context) {
    const { client, session, hook, locale } = utility;
    client.execute("toggleLoadingOverlay", true);
    try {
        const webhook = core.cache.core.getResourceByKey<Webhook>("webhook", "uuid", options.uuid);
        if (!webhook) {
            throw `webhook with uuid ${options.uuid} not found`;
        }
        const { uuid: issuer } = session.getIssuer();
        const name = locale.translate("{title} (Copy)", { title: webhook.name }).slice(0, 255);
        await hook["webhook/create"]({
            name,
            description: webhook.description,
            url: webhook.url,
            method: webhook.method,
            event: [...(webhook.event ?? [])],
            active: false,
            created_by: issuer
        });
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Webhook {name} duplicated as {copy}.", { name: webhook.name, copy: name })
        );
        await client.refresh();
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while duplicating the webhook: {error}", { error })
        );
        throw error;
    }
}
