import type { Collection, Context, ListenerTarget, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { completeDelete } from "@src/scripts/listener/shared.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, hook, getValueFromTarget, locale } = utility;
    client.execute("toggleLoadingOverlay", true);
    try {
        const { uuid } = options;
        const { slug } = core.cache.core.getResourceByKey<Collection>("collection", "uuid", uuid);
        const slugValidation = getValueFromTarget("slug", target, "string");
        if (slugValidation !== slug) {
            throw `slug validation input ${slugValidation} not matching name ${slug}`;
        }
        await hook["collection/delete"](uuid);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Collection {slug} deleted successfully.", { slug })
        );
        await completeDelete(client);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while deleting the collection: {error}.", { error })
        );
    }
}
