import type { Context, ListenerTarget, ResourceUUID } from "@src/types/index.js";

import initialize from "@src/scripts/initialize/index.js";

type ListenerOptions = {
    resource: string;
    uuid: ResourceUUID;
    /** one property - all changed ones without */
    property?: string;
};

/**
 * keeps the change of the backend and no longer offers the version the extension delivers now (partial
 * initialize-state) - a newer one is offered again
 */
export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, locale } = utility;
    try {
        const { resource, uuid, property } = options;
        if (!resource || !uuid) {
            throw "missing resource or uuid";
        }
        await initialize.merge.dismiss(initialize.getAdapter(resource), uuid, property || null);
        await client.refresh();
    } catch (error) {
        console.log(error);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while dismissing the version of the extension: {error}.", { error })
        );
    }
}
