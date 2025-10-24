import { CronJob } from "cron";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import { socketSession } from "../socket/connection.js";
import type { Environment } from "@src/types/index.js";

/**
 * checks every minute for expired tokens and deletes them from the database
 */
const tokenExpiryCheck = new CronJob("* * * * *", async function () {
    await database.token.all.clearExpired();
});

const sessionExpiryCheck = new CronJob("* * * * *", async function () {
    // get all active session ids from the database
    const sessionAll = await database.session.all.get();
    const guestAll = await database.guest.all.get();
    // delete all session references, if no session is registered anymore
    if (!sessionAll) {
        socketSession.clear();
        core.cache.session.clear();
        if (guestAll) {
            for (const guest of guestAll) {
                await database.guest.data.clear(guest.uuid);
            }
        }
        return;
    }
    // clean unused sessions
    for (const session of sessionAll) {
        if (!session.updated_at) {
            await database.session.data.remove(session.session_id);
            core.cache.session.clearBySession(session.session_id);
        }
    }
    // delete inactive socket session
    for (const socketSessionId of socketSession.keys()) {
        if (
            !sessionAll.some(function (session) {
                return session.session_id === socketSessionId;
            })
        ) {
            socketSession.delete(socketSessionId);
        }
    }
    // delete inactive session caches
    for (const target in core.cache.session.cache) {
        if (core.cache.session.cache[target as Environment].size > 0) {
            // iterate over all session ids from the cache
            for (const cacheItem of core.cache.session.cache[
                target as Environment
            ].keys()) {
                // check if the session is not active anymore
                // if it doesnt exist anymore, clear the data from the cache
                if (
                    !sessionAll.some(function (sessionItem) {
                        return sessionItem.session_id == cacheItem;
                    })
                ) {
                    // delete the session data from the cache
                    core.cache.session.cache[target as Environment].delete(
                        cacheItem
                    );
                }
            }
        }
    }
    // delete inactive guest records
    if (guestAll) {
        for (const guestItem of guestAll) {
            if (
                !sessionAll.some(function (sessionItem) {
                    return sessionItem.session_id === guestItem.session_id;
                })
            ) {
                await database.guest.data.clearBySessionId(
                    guestItem.session_id
                );
                await hook["cart/delete-by-owner"]("guest", guestItem.uuid);
            }
        }
    }
});

/**
 * default jobs that are registered on app startup
 */
function executeDefault() {
    tokenExpiryCheck.start();
    sessionExpiryCheck.start();
}

export { executeDefault };
