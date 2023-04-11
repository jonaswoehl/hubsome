import * as core from "../core/index.js";
import * as locale from "../locale/index.js";
import * as database from "../database/index.js";
import * as email from "../email/index.js";
import * as config from "../../config.js";
import { create as createUuid } from "../shared/uuid.js";
import { addSocketCallback } from "../socket/connection.js";

async function getContext(extensionId, sessionId) {
    try {
        const extension = await database.extension.data.getByCode(extensionId);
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
                extension: extension,
                locale: {
                    localize: async function(resourceData, resource, targetLocale) {
                        return await locale.localize.resource(resourceData, resource, targetLocale);
                    },
                    isSupported: async function(targetLocale) {
                        return await locale.request.isLocaleSupported(targetLocale)
                    }
                },
                socket: {
                    emit: (function(route, data) {
                        const uuid = createUuid();
                        addSocketCallback(this, uuid, data, route)
                    }).bind(sessionId)
                },
                store: {
                    get: async function() {
                        const extensionData = await database.extension.data.get(extension.uuid);
                        return extensionData.data
                    },
                    update: async function(data) {
                        return await database.extension.data.updateData(extension.uuid, data)
                    }
                }
            }
        };
        return context
    } catch(error) {
        throw error
    }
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