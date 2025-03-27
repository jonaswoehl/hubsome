import { remove } from "../../database/section/data.js";
import { removeResource } from "../../database/resource_has_resource/all.js";

const database = {
    section: {
        data: {
            remove
        }
    },
    resource_has_resource: {
        all: {
            removeResource
        }
    }
};

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} sectionUuid
 * @returns {Promise<void>}
 */
export default async function (sectionUuid) {
    await database.section.data.remove(sectionUuid);
    await database.resource_has_resource.all.removeResource(
        "section",
        sectionUuid
    );
}
