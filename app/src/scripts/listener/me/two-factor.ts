import type { Context, ListenerTarget, User } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import { readText } from "../signin/request.js";

type ListenerOptions = {
    /**
     * - `start` a new setup: QR code and key for the authenticator app (temp value `me_two_factor`)
     * - `confirm` the setup with the first code - answers the recovery codes once
     * - `recovery` new recovery codes, after the password
     * - `remove` the second factor, after the password
     */
    action?: "start" | "confirm" | "recovery" | "remove";
};

/**
 * the second factor of the own account in the backend - it guards the signin with the password, so it needs one.
 * the secret is never shown again after the setup, the recovery codes only right after the setup or a renewal
 */
export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, hook, session, locale, setTempValue, getTempValue } = utility;
    const issuer = session.getIssuer();
    const user = hook["cache/get-resource-by-key"]<User>("user", "uuid", issuer.uuid);
    const show = async (state: Record<string, unknown> | null) => {
        setTempValue("me_two_factor", state);
        await client.refresh("#me-two-factor");
    };
    const checkPassword = async (): Promise<string | null> => {
        try {
            return await hook["shared/verify-password"]("user", issuer.uuid, readText(target, "password_current"), session.id)
                ? null
                : locale.translate("The current password is wrong.");
        } catch (error) {
            return locale.translate("Too many attempts. Wait a few minutes.");
        }
    };
    switch (options.action) {
        case "start": {
            if (!user.has_password) {
                return await show({ error: locale.translate("Set a password first - the second factor guards the signin with it.") });
            }
            // a new setup replaces the factor there is - which only removing it may, after the password
            if (await database.two_factor.data.isActive("user", issuer.uuid)) {
                return await show({ error: locale.translate("Remove the two-factor authentication first.") });
            }
            const setup = await hook["two_factor/setup-start"]("user", issuer.uuid, user.email);
            return await show({ setup });
        }
        case "confirm": {
            try {
                const { recovery_code } = await hook["two_factor/setup-confirm"]("user", issuer.uuid, readText(target, "code"));
                setTempValue("me_two_factor", { recovery_code });
                await client.refresh();
            } catch (error) {
                const status = error as { code?: number };
                setTempValue("me_two_factor", {
                    setup: (getTempValue("me_two_factor") as { setup?: unknown } | null)?.setup ?? null,
                    error: status.code === 429
                        ? locale.translate("Too many attempts. Wait a few minutes.")
                        : status.code === 404
                            ? locale.translate("The setup expired. Start it again.")
                            : locale.translate("The code does not fit.")
                });
                await client.refresh("#me-two-factor");
            }
            return;
        }
        case "recovery": {
            const problem = await checkPassword();
            if (problem) {
                return await show({ error: problem });
            }
            const { recovery_code } = await hook["two_factor/recovery-regenerate"]("user", issuer.uuid);
            return await show({ recovery_code });
        }
        case "remove": {
            const problem = await checkPassword();
            if (problem) {
                return await show({ error: problem });
            }
            await hook["two_factor/remove"]("user", issuer.uuid);
            setTempValue("me_two_factor", null);
            client.execute(
                "displayStatusOverlay",
                "#overlay-status-success",
                locale.translate("Two-factor authentication removed.")
            );
            await client.refresh();
            return;
        }
    }
}
