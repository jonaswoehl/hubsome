import type { Context, ListenerTarget, ResourceUUID, Template } from "@src/types/index.js";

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
        const nameValidation = getValueFromTarget<string>("name", target, "string");
        const { name } = core.cache.core.getResourceByKey<Template>("template", "uuid", uuid);
        if (nameValidation !== name) {
            throw `code validation input ${nameValidation} not matching name ${name}`;
        }
        await hook["template/delete"](uuid);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Template {name} deleted successfully.", { name })
        );
        await completeDelete(client);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while deleting the template: {error}", { error })
        );
        throw error;
    }
}
