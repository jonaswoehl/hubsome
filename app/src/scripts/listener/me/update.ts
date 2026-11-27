import type { Context, ListenerTarget, User } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

/**
 * the user changes their own name on their profile (/me) - nothing else of them: the email address, the role, the
 * business and whether they are active stay as they are, those are changed by whoever may manage users (user/update)
 */
export default async function (target: ListenerTarget[], options: unknown, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid, resource } = session.getIssuer();
        if (resource !== "user") {
            throw "only a user has a profile";
        }
        const user = core.cache.core.getResourceByKey<User>("user", "uuid", uuid);
        const first_name = (getValueFromTarget<string | null>("first_name", target, "string") ?? "").trim();
        const last_name = (getValueFromTarget<string | null>("last_name", target, "string") ?? "").trim();
        if (!first_name || !last_name) {
            throw locale.translate("Enter your first and last name.");
        }
        await hook["user/update"]({
            uuid,
            gender_uuid: user.gender_uuid,
            first_name,
            last_name,
            email: user.email,
            business_uuid: user.business_uuid,
            role_uuid: user.role_uuid,
            active: user.active,
            updated_by: uuid
        });
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Your profile was updated.")
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while updating your profile: {error}", { error })
        );
    }
}
