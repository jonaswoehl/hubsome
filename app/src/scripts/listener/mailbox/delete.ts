import type { Context, ListenerTarget, Mailbox, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { completeDelete } from "@src/scripts/listener/shared.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, hook, getValueFromTarget, locale } = utility;
    client.execute("toggleLoadingOverlay", true);
    try {
        const emailValidation = getValueFromTarget("email", target, "string");
        const { uuid } = options;
        const { email, title } = core.cache.core.getResourceByKey<Mailbox>("mailbox", "uuid", uuid);
        if (emailValidation !== email) {
            throw `email validation input ${emailValidation} not matching email ${email}`;
        }
        await hook["mailbox/delete"](uuid);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Mailbox {title} deleted successfully.", { title })
        );
        await completeDelete(client);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while deleting the mailbox: {error}.", { error })
        );
        throw error;
    }
}
