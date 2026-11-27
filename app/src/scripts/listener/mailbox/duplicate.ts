import type { Context, Mailbox, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
};

/** the length of the column title, see database/mailbox/setup */
const titleLength = 50;

/**
 * duplicates a mailbox, e.g. from the resource list - for a further sender on the same server: the copy gets the
 * title with the addition "(Copy)" - along with the description, the sender name and address, the server, the user,
 * the port and the encryption. the password is not copied, it has to be entered for the copy. the copy is neither
 * active nor the default mailbox, so it does not send emails unnoticed
 */
export default async function (target: unknown, options: ListenerOptions, utility: Context) {
    const { client, session, hook, locale } = utility;
    client.execute("toggleLoadingOverlay", true);
    try {
        const mailbox = core.cache.core.getResourceByKey<Mailbox>("mailbox", "uuid", options.uuid);
        if (!mailbox) {
            throw `mailbox with uuid ${options.uuid} not found`;
        }
        const { uuid: issuer } = session.getIssuer();
        const title = locale.translate("{title} (Copy)", { title: mailbox.title }).slice(0, titleLength);
        await hook["mailbox/create"]({
            title,
            description: mailbox.description,
            name: mailbox.name,
            email: mailbox.email,
            server: mailbox.server,
            user: mailbox.user,
            password: null,
            secure: mailbox.secure,
            port: mailbox.port,
            default: false,
            active: false,
            created_by: issuer
        });
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Mailbox {title} duplicated as {copy}.", { title: mailbox.title, copy: title })
        );
        await client.refresh();
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while duplicating the mailbox: {error}", { error })
        );
        throw error;
    }
}
