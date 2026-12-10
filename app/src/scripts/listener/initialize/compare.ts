import type { Context, ListenerTarget, ResourceUUID } from "@src/types/index.js";

import initialize from "@src/scripts/initialize/index.js";

type ListenerOptions = {
    resource: string;
    uuid: ResourceUUID;
    property: string;
};

/**
 * shows what an item holds next to the version of the extension for one of its properties (partial
 * initialize-state) - computed on request, so the page renders without it
 */
export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, locale, setTempValue } = utility;
    try {
        const { resource, uuid, property } = options;
        if (!resource || !uuid || !property) {
            throw "missing resource, uuid or property";
        }
        setTempValue("initialize_compare", initialize.compare.compare(initialize.getAdapter(resource), uuid, property));
        await client.refresh("#overlay-initialize-compare");
        client.execute("toggleOverlay", "#overlay-initialize-compare");
    } catch (error) {
        console.log(error);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while comparing with the version of the extension: {error}.", { error })
        );
    }
}
