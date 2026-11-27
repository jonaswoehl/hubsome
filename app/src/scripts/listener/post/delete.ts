import type { Context, ListenerTarget, Post, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { completeDelete } from "@src/scripts/listener/shared.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, hook, getValueFromTarget, locale } = utility;
    client.execute("toggleLoadingOverlay", true);
    try {
        const slugValidation = getValueFromTarget<string>("slug", target, "string");
        const { uuid } = options;
        const { slug } = core.cache.core.getResourceByKey<Post>("post", "uuid", uuid);
        if (slugValidation !== slug) {
            throw `slug validation input ${slugValidation} not matching slug ${slug}`;
        }
        await hook["post/delete"](uuid);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Post {slug} deleted successfully.", { slug })
        );
        await completeDelete(client);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while deleting the post: {error}.", { error })
        );
        throw error;
    }
}
