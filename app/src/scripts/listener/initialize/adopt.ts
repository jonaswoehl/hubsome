import type { Context, ListenerTarget, ResourceUUID } from "@src/types/index.js";

import initialize from "@src/scripts/initialize/index.js";

type ListenerOptions = {
    resource: string;
    uuid: ResourceUUID;
    /** one property - all changed ones without */
    property?: string;
};

/**
 * writes the version of the extension to an item again (partial initialize-state) - the property follows the
 * extension again from then on
 */
export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, locale } = utility;
    client.execute("toggleLoadingOverlay", true);
    try {
        const { resource, uuid, property } = options;
        if (!resource || !uuid) {
            throw "missing resource or uuid";
        }
        const { uuid: updatedBy } = session.getIssuer();
        await initialize.merge.adopt(initialize.getAdapter(resource), uuid, property || null, updatedBy);
        client.execute("toggleLoadingOverlay", false);
        await client.refresh();
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("The version of the extension was taken over.")
        );
    } catch (error) {
        console.log(error);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while taking over the version of the extension: {error}.", { error })
        );
    }
}
