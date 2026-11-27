import type { Context, ListenerTarget, Promotion, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { completeDelete } from "@src/scripts/listener/shared.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid } = options;
        const { title } = core.cache.core.getResourceByKey<Promotion>("promotion", "uuid", uuid);
        const titleValidation = getValueFromTarget<string>("title", target, "string");
        if (titleValidation !== title) {
            throw `title validation input ${titleValidation} not matching title ${title}`;
        }
        await hook["promotion/delete"](uuid);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Promotion {title} deleted successfully.", { title })
        );
        await completeDelete(client);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while deleting the promotion: {error}", { error })
        );
        throw error;
    }
}
