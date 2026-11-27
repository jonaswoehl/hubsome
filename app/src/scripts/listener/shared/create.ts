import type { Context, ListenerTarget, ResourceIdentifier } from "@src/types/index.js";

import { completeCreate } from "@src/scripts/listener/shared.js";

type ListenerOptions = {
    resource_alias: ResourceIdentifier;
    /** the template of the custom resource - the overlay to create is named by it, see partial resource-list */
    resource: string;
}

export default async function (target: ListenerTarget, options: ListenerOptions, utility: Context) {
    const { client, session, hook, locale } = utility;
    const { resource_alias } = options;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const sharedData = {
            created_by
        };
        await hook["shared/create"](sharedData, resource_alias);
        await completeCreate(client, options.resource);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Item created successfully.")
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while creating the item: {error}", { error })
        );
        throw error;
    }
}
