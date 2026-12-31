import type { Environment, ScheduleJobRun, Setting, SettingCoreBackup } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import * as clientPage from "@src/scripts/session/client-page.js";
import { forgetClient, socketSession } from "@src/scripts/socket/connection.js";
import { getNextDue, isDue } from "@src/scripts/backup/schedule.js";
import { runExclusive } from "@src/scripts/core/cluster/exclusive.js";
import * as config from "@src/config.js";
import { releaseExpired } from "@src/scripts/hook/cart/reservation.js";
import { sweepAttempts } from "@src/scripts/shared/attempt-limit.js";
import { backgroundJobRetention } from "@src/scripts/core/background_job/shared.js";
import { sweepUpload } from "@src/scripts/file/upload.js";
import { registerCoreScheduleJob } from "@src/scripts/core/schedule_job/registry.js";
import { getErrorMessage } from "@src/scripts/shared/status.js";

/**
 * the schedule jobs of hubsome - registered on startup with core/schedule_job/registry.ts, which records how their last
 * run ended. a schedule job that is to run on one instance only asks for it with `runExclusive` and gives what it
 * answered. `visible` ones are shown under Settings → System information, the housekeeping is not
 */

/** 
 * deletes the expired tokens from the database 
 */
async function tokenExpiry() {
    await database.token.all.clearExpired();
}

/** 
 * drops the sessions, socket sessions, caches and guests whose session is gone 
 */
async function sessionExpiry() {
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
                    core.cache.session.cache[target as Environment].delete(
                        cacheItem
                    );
                }
            }
        }
    }
    // delete the pages of the sessions that are gone
    forgetClient(clientPage.sweep((sessionId, target) => core.cache.session.has(target, sessionId)));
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
}

/**
 * deletes the events older than `config.database.event.retention_days` once a day, at night - the
 * history of a resource reaches back that far, and so do the log of the webhook deliveries and the conversations with
 * the assistant of the ai. a retention of 0 keeps everything
 */
async function eventRetention() {
    const days = config.database.event.retention_days;
    if (days <= 0) {
        return;
    }
    const failure: string[] = [];
    try {
        const deleted = await database.event.all.removeOlderThan(days);
        if (deleted > 0) {
            console.log(`[scripts/core/schedule_job] deleted ${deleted} event(s) older than ${days} day(s)`);
        }
    } catch (error) {
        console.error("[scripts/core/schedule_job] unable to delete old events", error);
        failure.push(`events: ${getErrorMessage(error)}`);
    }
    // the deliveries go also when the events could not
    try {
        const deleted = await database.webhook_delivery.all.removeOlderThan(days);
        if (deleted > 0) {
            console.log(`[scripts/core/schedule_job] deleted ${deleted} logged webhook delivery(s) older than ${days} day(s)`);
        }
    } catch (error) {
        console.error("[scripts/core/schedule_job] unable to delete old webhook deliveries", error);
        failure.push(`webhook deliveries: ${getErrorMessage(error)}`);
    }
    try {
        const deleted = await database.ai_chat.data.removeOlderThan(days);
        if (deleted > 0) {
            console.log(`[scripts/core/schedule_job] deleted ${deleted} ai conversation(s) that did not go on for ${days} day(s)`);
        }
    } catch (error) {
        console.error("[scripts/core/schedule_job] unable to delete old ai conversations", error);
        failure.push(`ai conversations: ${getErrorMessage(error)}`);
    }
    if (failure.length > 0) {
        throw new Error(failure.join("; "));
    }
}

/** 
 * the backup plan, as cached - null before the settings are 
 */
function getBackupPlan(): SettingCoreBackup | null {
    try {
        return core.cache.core.get<Setting>("setting")?.core.backup ?? null;
    } catch {
        return null;
    }
}

/** 
 * executes the backup of the plan when it is due
 */
async function backup(): Promise<boolean> {
    const plan = getBackupPlan();
    if (!plan || !isDue(plan)) {
        return true;
    }
    return await runExclusive("backup", async function () {
        // another instance may have made it in the meantime
        if (isDue(await database.setting.core.backup.get())) {
            await hook["backup/run"]();
        }
    });
}

/**
 * default schedule jobs that are registered on app startup
 */
function executeDefault() {
    registerCoreScheduleJob({
        code: "token-expiry",
        cron: "* * * * *",
        description: "Deletes the expired tokens.",
        visible: false,
        manual: false,
        run: tokenExpiry
    });
    registerCoreScheduleJob({
        code: "session-expiry",
        cron: "* * * * *",
        description: "Removes the sessions, caches and guests whose session has ended.",
        visible: false,
        manual: false,
        run: sessionExpiry
    });
    registerCoreScheduleJob({
        code: "session-idle",
        cron: "*/10 * * * *",
        description: "Drops the sessions without a session row (e.g. of member tokens) that were not used for their idle time.",
        visible: false,
        manual: false,
        run: () => core.cache.session.sweepIdle()
    });
    registerCoreScheduleJob({
        code: "attempt-sweep",
        cron: "*/10 * * * *",
        description: "Forgets the counted attempts (signin mails, codes tried) that are past every limit window.",
        visible: false,
        manual: false,
        run: sweepAttempts
    });
    registerCoreScheduleJob({
        code: "background-job-retention",
        cron: "20 * * * *",
        description: "Deletes the background jobs that ended some days ago, and the files they left.",
        visible: false,
        manual: false,
        run: async () => {
            await database.background_job.data.removeOlderThan(backgroundJobRetention);
            await sweepUpload();
        }
    });
    registerCoreScheduleJob({
        code: "publication",
        cron: "* * * * *",
        description: "Brings items online and offline at the times set for them.",
        visible: true,
        manual: true,
        run: () => runExclusive("publication", () => hook["publication/execute"]())
    });
    registerCoreScheduleJob({
        code: "stock-reservation",
        cron: "* * * * *",
        description: "Gives back the stock of checkouts that ended without a notification of the payment provider.",
        visible: true,
        manual: true,
        run: () => runExclusive("stock-reservation", releaseExpired)
    });
    registerCoreScheduleJob({
        code: "event-retention",
        cron: "0 3 * * *",
        description: "Deletes the events, logged webhook deliveries and AI conversations older than the retention (EVENT_RETENTION_DAYS).",
        visible: true,
        manual: true,
        run: () => runExclusive("event-retention", eventRetention)
    });
    registerCoreScheduleJob({
        code: "backup",
        cron: "* * * * *",
        description: "Makes the backup of the plan when it is due.",
        visible: true,
        // the backup page has its own button
        manual: false,
        run: backup,
        plan: {
            link: "backup/plan",
            getNext() {
                const plan = getBackupPlan();
                return plan?.active ? getNextDue(plan.schedule) : null;
            },
            getLast(): ScheduleJobRun | null {
                const last = getBackupPlan()?.last;
                return last ? { at: new Date(last.at), duration: null, status: last.status, error: last.error } : null;
            }
        }
    });
}

export { executeDefault };
