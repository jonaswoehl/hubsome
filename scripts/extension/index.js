import * as core from "../core/index.js";
import * as database from "../database/index.js";
import * as email from "../email/index.js";
import * as config from "../../config.js";

function getContext(extensionId) {
    return new Promise(async function(resolve, reject) {
        try {
            const extensionData = await database.extension.data.getByCode(extensionId);
            const context = {
                utility: {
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
                    extension: extensionData,
                    store: {
                        get: async function() {
                            const extensionData = await database.extension.data.get(extensionData.uuid);
                            return extensionData.data
                        },
                        update: async function(data) {
                            return await database.extension.data.updateData(extensionData.uuid, data)
                        }
                    }
                }
            };
            resolve(context)           
        } catch(error) {
            reject(error)
        }
    })
}

function get(extensionId) {
    return new Promise(async function(resolve, reject) {
        try {
            const themeActive = core.cache.theme.get("data");
            if (themeActive === null) {
                throw "no active theme found"
            }
            const extensionAll = await import(`../../content/themes/${themeActive.file.name}/extensions/index.js`);
            if (extensionId in extensionAll === false) {
                throw "extension not found"
            }
            resolve(extensionAll[extensionId])
        } catch(error) {
            reject(error)
        }

    })
}

export {getContext, get}