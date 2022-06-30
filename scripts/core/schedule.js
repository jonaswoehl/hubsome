import {CronJob} from "cron";
import * as database from "../database/index.js";
import * as shared from "../shared/index.js";

// --------------------
// checks every minute for expired tokens and deletes them from the database
// --------------------
let tokenExpiryCheck = new CronJob("* * * * * *", async function() {
    await database.token.all.clearExpired();
})

// --------------------
// default jobs that are registered on app startup
// --------------------
function executeDefault() {
    tokenExpiryCheck.start()
}

export {executeDefault}