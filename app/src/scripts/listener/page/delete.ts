import type { Context, ListenerTarget, Page, ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { completeDelete } from "@src/scripts/listener/shared.js";

type ListenerOptions = {
    uuid: ResourceUUID;
    resource_alias?: ResourceIdentifier;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, hook, getValueFromTarget, locale } = utility;
    const { resource_alias } = options;
    client.execute("toggleLoadingOverlay", true);
    try {
        const slugValidation = getValueFromTarget("slug", target, "string");
        const { uuid } = options;
        const { slug } = core.cache.core.getResourceByKey<Page>("page", "uuid", uuid);
        if (slugValidation !== slug) {
            throw `slug validation input ${slugValidation} not matching slug ${slug}`;
        }
        await hook["page/delete"](uuid, resource_alias);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Page {slug} deleted successfully.", { slug })
        );
        await completeDelete(client);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while deleting the page: {error}.", { error })
        );
        throw error;
    }
}
