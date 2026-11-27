import type { Context, ResourceUUID, User } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { getEmailCopy } from "@src/scripts/listener/shared.js";
import { assertUserManageable } from "@src/scripts/session/backend-access.js";

type ListenerOptions = {
    uuid: ResourceUUID;
};

/**
 * duplicates a user: the email is unique, so the copy gets the address with the addition "+copy" (see listener/shared).
 * the password, the second factor and the personal settings are not copied, they belong to the person of the original.
 * the copy is inactive, so it can not sign in unnoticed - and only an issuer that may manage users of the role may
 * duplicate one
 */
export default async function (target: unknown, options: ListenerOptions, utility: Context) {
    const { client, session, hook, locale } = utility;
    client.execute("toggleLoadingOverlay", true);
    try {
        const user = core.cache.core.getResourceByKey<User>("user", "uuid", options.uuid);
        const { uuid: issuer } = session.getIssuer();
        assertUserManageable(issuer, null, user.role_uuid);
        const email = getEmailCopy(user.email, (emailCopy) =>
            core.cache.core.findResourceByKey("user", "email", emailCopy) !== null
        );
        await hook["user/create"]({
            first_name: user.first_name,
            last_name: user.last_name,
            email,
            gender_uuid: user.gender_uuid,
            role_uuid: user.role_uuid,
            business_uuid: user.business_uuid,
            active: false,
            created_by: issuer
        });
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("User {email} duplicated as {copy}.", { email: user.email, copy: email })
        );
        await client.refresh();
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while duplicating the user: {error}", { error })
        );
        throw error;
    }
}
