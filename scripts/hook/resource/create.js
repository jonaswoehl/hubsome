import { createTable } from "../../database/setup/initialize.js";
import { create } from "../../database/resource/data.js";
import fieldCreate from "../field/create.js";
import { typeValid } from "../../database/component/shared.js";

const database = {
    resource: {
        data: {
            create
        }
    },
    setup: {
        initialize: {
            createTable
        }
    }
};

import { rebuild } from "../../core/cache/session.js";

const core = {
    cache: {
        session: {
            rebuild
        }
    }
};

import { getResourceByKey, initializeResource } from "../../core/cache/core.js";

import { create as createUuid } from "../../shared/uuid.js";

/**
 *
 * @param {import("@hubsome/types").Resource} resourceData
 * @returns {Promise<import("@hubsome/types").Resource>}
 */
export default async function (resourceData) {
    const {
        default: { column: schema }
    } = await import(`../../database/${resourceData.template}/setup.js`);
    if (
        resourceData.backend_component_type &&
        !typeValid.includes(resourceData.backend_component_type)
    ) {
        throw `invalid navigation group ${resourceData.backend_component_type}; valid groups are ${typeValid.join(", ")}`;
    }
    await database.setup.initialize.createTable(resourceData.code, schema);
    const uuid = createUuid();
    resourceData.uuid = uuid;
    await database.resource.data.create(resourceData);
    await initializeResource("resource");
    if (resourceData?.field?.length > 0) {
        for (const fieldData of resourceData.field) {
            await fieldCreate(fieldData);
        }
        await initializeResource("field");
    }
    await core.cache.session.rebuild();
    return getResourceByKey("resource", "uuid", uuid);
}
