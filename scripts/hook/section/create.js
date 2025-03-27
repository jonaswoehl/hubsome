import { create } from "../../database/section/data.js";
import { add } from "../../database/resource_has_resource/data.js";
import {
    update,
    updateExtendableResources
} from "../../database/resource_has_resource/all.js";
import { create as createUuid } from "../../shared/uuid.js";
import { extendableResources } from "../../database/section/shared.js";
const shared = {
    uuid: {
        create: createUuid
    }
};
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
};

/**
 *
 * @param {import("@hubsome/types").Section} sectionData
 * @param {import("@hubsome/types").ResourceUUID} navigationUuid
 * @returns {Promise<void>}
 */
export default async function (sectionData, navigationUuid) {
    if (!sectionData.uuid) {
        sectionData.uuid = shared.uuid.create();
    }
    await database.section.data.create(sectionData);
    await database.resource_has_resource.data.add(
        navigationUuid,
        "navigation",
        sectionData.uuid,
        "section",
        "section"
    );
    await updateExtendableResources(
        "section",
        sectionData,
        extendableResources
    );
}
