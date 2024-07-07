import * as database from "../../database/index.js";
import { create as createUuid } from "../../shared/uuid.js";
import { addSessionCallback } from "../../socket/connection.js";
import { getResourceByKey } from "../cache/core.js";
import * as coreContextShared from "./shared.js";
const core = {
    context: {
        shared: coreContextShared,
    }
}

async function get(extensionCode, sessionId) {
    try {
        const extension = getResourceByKey("extension", "code", extensionCode);
        const contextShared = await core.context.shared.get(sessionId, "frontend");
        const context = {
            extension: extension,
            socket: {
                emit: (function(route, data) {
                    const uuid = createUuid();
                    addSessionCallback(this, uuid, data, route)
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
        };
        return Object.assign(context, contextShared);
    } catch(error) {
        throw error
    }
}

export { get }