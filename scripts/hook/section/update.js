import { update } from "../../database/section/data.js";
import { update as resourceHasResourceUpdate } from "../../database/resource_has_resource/all.js";
import { extendableResources } from "../../database/section/shared.js";

const database = {
    section: {
        data: {
            update
        }
    },
    resource_has_resource: {
        all: {
            update: resourceHasResourceUpdate
        }
    }
}

export default async function (sectionData) {
    await database.section.data.update(sectionData);
    for (const { resource, code } of extendableResources) {
        await database.resource_has_resource.all.update("section", sectionData.uuid, code, sectionData[code].map(function(item) {
            return {
                target_resource_uuid: item.uuid,
                target_resource: resource
            }
        }))
    }
    return true
}