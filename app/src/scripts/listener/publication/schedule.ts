import type { Context, ListenerTarget, ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

import { toSessionDate } from "@src/scripts/listener/shared.js";

/**
 * when an item goes online and offline - the inputs `publication_publish_at` and `publication_unpublish_at`, read in
 * the time zone of the user. with `option-clear` both are taken out
 */
export default async function (
    target: ListenerTarget[],
    options: { resource: ResourceIdentifier; uuid: ResourceUUID; clear?: boolean },
    utility: Context
) {
    const { client, session, hook, locale } = utility;
    const read = function (name: string): Date | null {
        const value = (Array.isArray(target) ? target : []).find(item => item.attributes.name === name)?.value;
        return options.clear ? null : toSessionDate(value, session.id);
    };
    try {
        await hook["publication/schedule"](options.resource, options.uuid, {
            publish_at: read("publication_publish_at"),
            unpublish_at: read("publication_unpublish_at")
        }, { updated_by: session.getIssuer().uuid });
        await client.refresh("#publication");
        client.execute("displayStatusOverlay", "#overlay-status-success", locale.translate("The times were saved."));
    } catch (error) {
        const { reason, message } = (typeof error === "object" && error !== null ? error : {}) as { reason?: string; message?: string };
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            reason === "publication_past" ? locale.translate("The times have to be in the future.") : locale.translate("Error while saving the times: {error}", { error: message ?? String(error) })
        );
    }
}
