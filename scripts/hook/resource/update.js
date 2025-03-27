import { getResourceByKey, initializeResource } from "../../core/cache/core.js";
import { update, get } from "../../database/resource/data.js";
import { rebuild } from "../../core/cache/session.js";
import { renameTable } from "../../database/setup/initialize.js";
import { getByResource } from "../../database/field/all.js";
import { update as fieldDataUpdate } from "../../database/field/data.js";

import { promises as fs } from "fs";

const core = {
    cache: {
        session: {
            rebuild
        }
    }
};

const database = {
    field: {
        all: {
            getByResource
        },
        data: {
            update: fieldDataUpdate
        }
    },
    resource: {
        data: {
            get,
            update
        }
    },
    setup: {
        initialize: {
            renameTable
        }
    }
};

import getForResource from "../file/media/get-for-resource.js";
import move from "../file/shared/move.js";
import { makePathAbsolute } from "../../file/utility.js";
const hook = {
    "file/media/get-for-resource": getForResource,
    "file/shared/move": move
};

/**
 *
 * @param {import("@hubsome/types").Resource} resourceData
 * @returns {Promise<import("@hubsome/types").Resource>}
 */
export default async function (resourceData) {
    try {
        const resourceDataOriginal = await database.resource.data.get(
            resourceData.uuid
        );
        await database.resource.data.update(resourceData);
        if (resourceDataOriginal.code !== resourceData.code) {
            await database.setup.initialize.renameTable(
                resourceDataOriginal.code,
                resourceData.code
            );
            const resourceFields = await database.field.all.getByResource(
                resourceDataOriginal.code
            );
            if (resourceFields) {
                for (const item of resourceFields) {
                    item.resource = resourceData.code;
                    await database.field.data.update(item, true);
                }
                await initializeResource("field");
            }
            const resourceMedia = await hook["file/media/get-for-resource"](
                resourceDataOriginal.code
            );
            if (resourceMedia) {
                for (const uuid of resourceMedia) {
                    const fileData = getResourceByKey("file", "uuid", uuid);
                    await hook["file/shared/move"](
                        fileData,
                        fileData.path.replace(
                            /(?<=^\/).*?(?=\/)/,
                            resourceData.code
                        )
                    );
                }
                await fs.rm(
                    makePathAbsolute(resourceDataOriginal.code, "media"),
                    {
                        recursive: true
                    }
                );
            }
        }
        await initializeResource("resource");
        await core.cache.session.rebuild();
        return getResourceByKey("resource", "uuid", resourceData.uuid);
    } catch (error) {
        throw error;
    }
}
