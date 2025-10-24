import type {
    ContextExtension,
    ContextShared,
    ContextSharedBoot,
    Extension,
    SessionId
} from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";
import { addSessionCallback } from "../../socket/connection.js";

/**
 * creates a context object for a particular extension
 */
export async function get(
    extensionCode: Extension["code"],
    sessionId: SessionId | null
): Promise<ContextExtension> {
    const extension = core.cache.core.getResourceByKey<Extension>(
        "extension",
        "code",
        extensionCode
    );
    if (!extension) {
        throw `extension with code ${extensionCode} not found`;
    }

    let contextShared: ContextShared | ContextSharedBoot;
    if (sessionId === null) {
        contextShared = await core.context.shared.get(null, "frontend");
    } else {
        contextShared = await core.context.shared.get(sessionId, "frontend");
    }

    const context = {
        extension,
        socket: sessionId
            ? {
                  emit: (route: string, data: any) => {
                      const uuid = shared.uuid.create();
                      addSessionCallback(sessionId, uuid, data, route);
                  }
              }
            : null,
        store: {
            get: async () => {
                const extensionData = await database.extension.data.get(
                    extension.uuid
                );
                if (!extensionData) {
                    throw `can not find extension with uuid ${extension.uuid}`;
                }
                database.extension.shared.extend(extensionData);
            },
            update: async (data: any) => {
                return await database.extension.data.updateData(
                    extension.uuid,
                    data
                );
            }
        }
    };
    return Object.assign(context, contextShared);
}
