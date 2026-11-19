import type { Context, ListenerTarget, User } from "@src/types/index.js";

import * as config from "@src/config.js";
import { readText } from "../signin/request.js";

type ListenerOptions = {
    /** `set` sets or changes the password, `remove` removes it */
    action?: "set" | "remove";
};

/**
 * the password of the own account in the backend. a user without one sets it right away - the session proves who
 * they are. changing or removing one asks for the current password first. removing it removes the second factor as
 * well, as there is no signin with a password left that it could guard
 */
export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, hook, session, locale, setTempValue } = utility;
    const issuer = session.getIssuer();
    const user = hook["cache/get-resource-by-key"]<User>("user", "uuid", issuer.uuid);
    const fail = async (message: string) => {
        setTempValue("me_password", { error: message });
        await client.refresh("#me-password");
    };
    const remove = options.action === "remove";
    const password = readText(target, "password");
    if (!remove) {
        if (password.length < config.signin.password.length_min) {
            return await fail(locale.translate("The password needs at least {count} characters.", { count: config.signin.password.length_min }));
        }
        if (password !== readText(target, "password_repeat")) {
            return await fail(locale.translate("The two passwords do not match."));
        }
    }
    if (user.has_password) {
        let valid = false;
        try {
            valid = await hook["shared/verify-password"]("user", issuer.uuid, readText(target, "password_current"), session.id);
        } catch (error) {
            return await fail(locale.translate("Too many attempts. Wait a few minutes."));
        }
        if (!valid) {
            return await fail(locale.translate("The current password is wrong."));
        }
    } else if (remove) {
        return;
    }
    client.execute("toggleLoadingOverlay", true);
    try {
        if (remove) {
            await hook["two_factor/remove"]("user", issuer.uuid);
        }
        await hook["shared/update-password"]("user", issuer.uuid, remove ? null : password, { session_keep: session.id });
        setTempValue("me_password", null);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate(remove ? "Password removed." : "Password saved.")
        );
        await client.refresh();
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        throw error;
    }
}
