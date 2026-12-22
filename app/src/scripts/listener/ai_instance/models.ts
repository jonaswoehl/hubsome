import type { Context, ResourceUUID } from "@src/types/index.js";

import { getInstanceEditView } from "@src/scripts/view/ai_instance.js";
import { getErrorMessage } from "@src/scripts/shared/status.js";

type ListenerOptions = {
    uuid: ResourceUUID;
};

/** loads the models of the endpoint of an ai instance as it is stored, for the selects of the edit page */
export default async function (target: unknown, options: ListenerOptions, utility: Context) {
    const { client, hook, locale } = utility;
    client.execute("toggleLoadingOverlay", true);
    try {
        const model = await hook["ai_instance/models"](options.uuid);
        // the lists of the page come from its route - a refresh renders with what the route once gave
        utility.setTempValue("ai_view", await getInstanceEditView(options.uuid));
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            model.length > 0
                ? locale.translate("{count} models loaded.", { count: model.length })
                : locale.translate("The endpoint lists no models - enter the model as text.")
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("The models could not be loaded: {error}", { error: getErrorMessage(error) })
        );
        throw error;
    }
}
