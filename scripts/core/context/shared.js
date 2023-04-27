import * as locale from "../../locale/index.js";
import * as email from "../../email/index.js";
import * as config from "../../../config.js";
import * as database from "../../database/index.js";

async function get() {
    try {
        const core = {
            engine: await import("../engine/index.js")
        }
        return {
            core: config,
            email: {
                send: function(options) {
                    return email.connection.sendMail(options)
                },
                mailbox: async function() {
                    return await database.mailbox.all.get()
                }
            },
            engine: core.engine.frontend,
            locale: {
                localize: async function(resourceData, resource, targetLocale) {
                    return await locale.localize.resource(resourceData, resource, targetLocale);
                },
                isSupported: async function(targetLocale) {
                    return await locale.request.isLocaleSupported(targetLocale)
                }
            },
        }
    } catch(error) {
        throw error
    }
}

export { get }