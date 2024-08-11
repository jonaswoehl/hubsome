import { create } from "../../database/section/data.js";
import { add } from "../../database/resource_has_resource/data.js";
import { update } from "../../database/resource_has_resource/all.js";
import { create as createUuid } from "../../shared/uuid.js";
import { extendableResources } from "../../database/section/shared.js";
const shared = {
    uuid: {
        create: createUuid
    }
}
const database = {
    resource_has_resource: {
        all: {
            update
        },
        data: {
            add
        }
    },
    section: {
        data: {
            create
        }
    }
}

export default async function (sectionData, navigationUuid) {
    if (!sectionData.uuid) {
        sectionData.uuid = shared.uuid.create()
    }
    await database.section.data.create(sectionData);
    await database.resource_has_resource.data.add(navigationUuid, "navigation", sectionData.uuid, "section", "section");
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