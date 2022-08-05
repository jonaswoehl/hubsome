import {CronJob} from "cron";
import * as database from "../database/index.js";
import * as shared from "../shared/index.js";
import { cache as cacheFrontend } from "../../routes/frontend/index.js";

// --------------------
// checks every minute for expired tokens and deletes them from the database
// --------------------
const tokenExpiryCheck = new CronJob("* * * * * *", async function() {
    await database.token.all.clearExpired();
})

const cacheExpiryCheck = new CronJob("* * * * * *", async function() {
    // get all stored session ids in the cache
    const cacheAll = cacheFrontend.keys();
    // get all active session ids from the database
    const sessionAll = await database.session.all.get();
    if (cacheAll.length > 0 && sessionAll !== null) {
        // iterate over all session ids from the cache
        cacheAll.forEach(function(cacheItem) {
            // check if the session is not active anymore
            // if it doesnt exist anymore, clear the data from the cache
            if (sessionAll.some(function(sessionItem) {
                return sessionItem.session_id == cacheItem
            }) == false) {
                // delete the session data from the cache
                cacheFrontend.del(cacheItem)
            }
        })
    }
})

// --------------------
// default jobs that are registered on app startup
// --------------------
function executeDefault() {
    tokenExpiryCheck.start();
    cacheExpiryCheck.start();
}

export {executeDefault}