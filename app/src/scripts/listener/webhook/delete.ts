import type { Context, ListenerTarget, Webhook } from "@src/types/index.js";
import { getResourceByKey } from "../../core/cache/core.js";

import { completeDelete } from "@src/scripts/listener/shared.js";

export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { client, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid } = options;
        const { name } = getResourceByKey<Webhook>("webhook", "uuid", uuid);
        const nameValidation = getValueFromTarget("name", target, "string");
        if (nameValidation !== name) {
            throw `name validation input ${nameValidation} not matching name ${name}`;
        }
        await hook["webhook/delete"](uuid);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Webhook {name} deleted successfully.", { name })
        );
        await completeDelete(client);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while deleting the webhook: {error}.", { error })
        );
        throw error;
    }
}
