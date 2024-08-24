import { update } from "../../database/business/data.js";
import { getByCode } from "../../database/field/data.js";
import { updateResourceField } from "../../database/field/shared.js";
import { extendableResources } from "../../database/business/shared.js";
import { update as resourceHasResourceUpdate } from "../../database/resource_has_resource/all.js";
const database = {
    business: {
        data: {
            update
        }
    },
    field: {
        data: {
            getByCode
        },
        shared: {
            updateResourceField
        }
    },
    resource_has_resource: {
        all: {
            update: resourceHasResourceUpdate
        }
    }
}
import { rebuild } from "../../core/cache/session.js";
import { getResourceByKey, initializeDatabaseBusiness, initializeDatabaseVacancy } from "../../core/cache/core.js";
const core = {
    cache: {
        core: {
            initializeDatabaseBusiness,
            initializeDatabaseVacancy
        },
        session: {
            rebuild
        }
    }
}
import { triggerUpdate } from "../../linkage/server.js";
const linkage = {
    server: {
        triggerUpdate
    }
}

export default async function (businessData) {
    try {
        const {
            uuid,
        } = businessData;
        await database.business.data.update(businessData);
        for (const { resource, code } of extendableResources) {
            await database.resource_has_resource.all.update("business", uuid, code, businessData[code]?.map(function(item) {
                return {
                    target_resource_uuid: item,
                    target_resource: resource
                }
            }) ?? null)
        }
        if (businessData?.field.length > 0) {
            for (const { code, value } of businessData.field) {
                const fieldData = await database.field.data.getByCode(code);
                if (!fieldData) {
                    throw `field with code ${code} not found`
                }
                await database.field.shared.updateResourceField("business", uuid, value, fieldData);
            }
        }
        await core.cache.core.initializeDatabaseBusiness();
        await core.cache.core.initializeDatabaseVacancy();
        await core.cache.session.rebuild();
        linkage.server.triggerUpdate("business");
        return getResourceByKey("business", "uuid", uuid)
    } catch (error) {
        throw error
    }
}