import type { Context, ResourceUUID } from "@src/types/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
};

import { getInstanceEditView } from "@src/scripts/view/ai_instance.js";

/** tests the connection of an ai instance as it is stored - save the changes first */
export default async function (target: unknown, options: ListenerOptions, utility: Context) {
    const { client, hook, locale } = utility;
    client.execute("toggleLoadingOverlay", true);
    try {
        const result = await hook["ai_instance/test"](options.uuid);
        // the lists of the page come from its route - a refresh renders with what the route once gave
        utility.setTempValue("ai_view", await getInstanceEditView(options.uuid));
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        if (!result.ok) {
            client.execute(
                "displayStatusOverlay",
                "#overlay-status-error",
                locale.translate("The connection test failed: {error}", { error: result.error ?? "" })
            );
            return;
        }
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Connection works ({duration} ms). Capabilities: {capability}.", {
                duration: result.duration_ms,
                capability: result.capability.length > 0 ? result.capability.join(", ") : locale.translate("text only")
            })
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("The connection test failed: {error}", { error })
        );
        throw error;
    }
}
