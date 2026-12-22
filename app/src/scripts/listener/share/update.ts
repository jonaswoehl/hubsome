import type { Context, ListenerTarget, ResourceUUID } from "@src/types/index.js";

import { toSessionDate } from "@src/scripts/listener/shared.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

/**
 * the edit view of a share link: name, message and until when it opens - an empty date keeps it open
 */
export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const { uuid } = options;
        if (!uuid) {
            throw "missing share uuid";
        }
        const name = getValueFromTarget<string>("name", target, "string");
        const expiresAt = getValueFromTarget<string>("expires_at", target, "string");
        await hook["share/update"](uuid, {
            name,
            message: getValueFromTarget<string>("message", target, "string") || null,
            expires_at: toSessionDate(expiresAt, utility.session.id),
            updated_by
        });
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Share link {name} updated successfully.", { name })
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while updating the share link: {error}", { error })
        );
        throw error;
    }
}
