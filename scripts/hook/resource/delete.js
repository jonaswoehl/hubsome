import { promises as fs } from "fs";

import { remove, get } from "../../database/resource/data.js";
import { deleteTable } from "../../database/setup/initialize.js";
import { getByResource } from "../../database/field/all.js";
import { remove as fieldDataRemove } from "../../database/field/data.js";

const database = {
    field: {
        all: {
            getByResource
        },
        data: {
            remove: fieldDataRemove
        }
    },
    resource: {
        data: {
            get,
            remove
        }
    },
    setup: {
        initialize: {
            deleteTable
        }
    }
};

import getForResource from "../file/media/get-for-resource.js";
import fileSharedDelete from "../file/shared/delete.js";
import { initializeResource } from "../../core/cache/core.js";
import { makePathAbsolute } from "../../file/utility.js";
const hook = {
    "file/media/get-for-resource": getForResource,
    "file/shared/delete": fileSharedDelete
};

import { rebuild } from "../../core/cache/session.js";

const core = {
    cache: {
        session: {
            rebuild
        }
    }
};

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} resourceUuid
 * @returns {Promise<void>}
 */
export default async function (resourceUuid) {
    try {
        const resourceData = await database.resource.data.get(resourceUuid);
        await database.resource.data.remove(resourceUuid);
        const resourceMedia = await hook["file/media/get-for-resource"](
            resourceData.code
        );
        if (resourceMedia) {
            for (const uuid of resourceMedia) {
                await hook["file/shared/delete"](uuid);
            }
            await fs.rm(makePathAbsolute(resourceData.code, "media"), {
                recursive: true
            });
        }
        const resourceFields = await database.field.all.getByResource(
            resourceData.code
        );
        if (resourceFields) {
            for (const item of resourceFields) {
                await database.field.data.remove(item.uuid);
            }
        }
        await database.setup.initialize.deleteTable(resourceData.code);
        for (const resource of ["field", "resource"]) {
            await initializeResource(resource);
        }
        await core.cache.session.rebuild();
    } catch (error) {
        throw error;
    }
}
