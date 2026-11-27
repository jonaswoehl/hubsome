import type { Context, ListenerTarget } from "@src/types/index.js";

import { getMeSession, getSessionKey } from "@src/routes/backend/me.js";
import database from "@src/scripts/database/index.js";
import { destroySession } from "@src/scripts/session/registry.js";

type ListenerOptions = {
    /** the key of the session to end (see `getSessionKey` in routes/backend/me.ts) - without it, every other one */
    key?: string;
};

/**
 * ends sessions of the user of their profile (/me) - one by its key, or all but the current one. only ever the ones
 * of the user themselves, and never the current one, that is the signout
 */
export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, locale, setTempValue } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid, resource } = session.getIssuer();
        if (resource !== "user") {
            throw "only a user has a profile";
        }
        const sessionId = session.id;
        const sessionAll = (await database.session.all.get()) ?? [];
        const sessionEnd = sessionAll.filter(item =>
            item.data?.user?.uuid === uuid &&
            item.session_id !== sessionId &&
            (!options.key || getSessionKey(item.session_id) === options.key)
        );
        for (const item of sessionEnd) {
            await destroySession(item.session_id);
        }
        // the list of the route would be the one before the end (see _view_data in routes/backend/index.ts)
        setTempValue("me_session", await getMeSession(uuid, sessionId));
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("{count} sessions ended.", { count: sessionEnd.length })
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while ending the sessions: {error}", { error })
        );
    }
}
