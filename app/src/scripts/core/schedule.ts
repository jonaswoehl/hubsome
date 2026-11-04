import { CronJob } from "cron";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import { socketSession } from "../socket/connection.js";
import type { Environment } from "@src/types/index.js";
import * as config from "@src/config.js";
import { sweepAttempts } from "@src/scripts/shared/attempt-limit.js";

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
                await hook["guest/delete"](guest.uuid);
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
                // a context without a session row (e.g. of a member token) expires by idle time, see below
                if (core.cache.session.isIdleExpiring(cacheItem)) {
                    continue;
                }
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
                await hook["guest/delete"](guestItem.uuid);
                await hook["cart/delete-by-owner"]("guest", guestItem.uuid);
            }
        }
    }
});

/**
 * deletes the events older than `config.database.event.retention_days` once a day, at night - the
 * history of a resource reaches back that far, and so does the log of the webhook deliveries. a
 * retention of 0 keeps every event
 */
const eventRetentionCheck = new CronJob("0 3 * * *", async () => {
    const days = config.database.event.retention_days;
    if (days <= 0) {
        return;
    }
    try {
        const deleted = await database.event.all.removeOlderThan(days);
        if (deleted > 0) {
            console.log(`[scripts/core/schedule] deleted ${deleted} event(s) older than ${days} day(s)`);
        }
    } catch (error) {
        console.error("[scripts/core/schedule] unable to delete old events", error);
    }
    try {
        const deleted = await database.webhook_delivery.all.removeOlderThan(days);
        if (deleted > 0) {
            console.log(`[scripts/core/schedule] deleted ${deleted} logged webhook delivery(s) older than ${days} day(s)`);
        }
    } catch (error) {
        console.error("[scripts/core/schedule] unable to delete old webhook deliveries", error);
    }
});

/**
 * drops the session contexts without a session row (e.g. of member tokens) that were not used for their idle time
 */
const sessionIdleSweep = new CronJob("*/10 * * * *", function () {
    core.cache.session.sweepIdle();
});

/**
 * drops the counted attempts (signin mails, codes tried) that are past every limit window
 */
const attemptSweep = new CronJob("*/10 * * * *", function () {
    sweepAttempts();
});

/**
 * default jobs that are registered on app startup
 */
function executeDefault() {
    tokenExpiryCheck.start();
    sessionExpiryCheck.start();
    eventRetentionCheck.start();
    sessionIdleSweep.start();
    attemptSweep.start();
}

export { executeDefault };
