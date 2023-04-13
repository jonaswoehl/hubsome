import * as database from "../../database/index.js";
import { create as createUuid } from "../../shared/uuid.js";
import { addSocketCallback } from "../../socket/connection.js";
import * as coreContextShared from "./shared.js";
const core = {
    context: {
        shared: coreContextShared,
    }
}

async function get(extensionId, sessionId) {
    try {
        const extension = await database.extension.data.getByCode(extensionId);
        const contextExtension = {
            utility: {
                extension: extension,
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
        const contextShared = await core.context.shared.get();
        return Object.assign(contextExtension.utility, contextShared);
    } catch(error) {
        throw error
    }
}

export { get }