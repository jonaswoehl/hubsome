import { CronJob } from "cron";
import * as database from "../database/index.js";
import * as shared from "../shared/index.js";
import { cache as cacheSession } from "./cache/session.js";

// --------------------
// checks every minute for expired tokens and deletes them from the database
// --------------------
const tokenExpiryCheck = new CronJob("* * * * *", async function() {
    await database.token.all.clearExpired();
})

const sessionExpiryCheck = new CronJob("* * * * *", async function() {
    // get all active session ids from the database
    const sessionAll = await database.session.all.get();
    // get all stored session ids in the cache
    const cacheAll = cacheSession.keys();
    if (cacheAll.length > 0 && sessionAll !== null) {
        // iterate over all session ids from the cache
        for (const cacheItem of cacheAll) {
            // check if the session is not active anymore
            // if it doesnt exist anymore, clear the data from the cache
            if (sessionAll.some(function(sessionItem) {
                return sessionItem.session_id == cacheItem
            }) === false) {
                // delete the session data from the cache
                cacheSession.del(cacheItem)
            }            
        }
    }
    // get all stored guests
    const guestAll = await database.guest.all.get();
    if (guestAll !== null && sessionAll !== null) {
        for (const guestItem of guestAll) {
            if (sessionAll.some(function(sessionItem) {
                return sessionItem.session_id === guestItem.session_id
            }) === false) {
                await database.guest.data.clearBySessionId(guestItem.session_id)
            }
        }
    }
})

// --------------------
// default jobs that are registered on app startup
// --------------------
function executeDefault() {
    tokenExpiryCheck.start();
    sessionExpiryCheck.start();
}

export {executeDefault}