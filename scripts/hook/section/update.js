import { update } from "../../database/section/data.js";
import {
    update as resourceHasResourceUpdate,
    updateExtendableResources
} from "../../database/resource_has_resource/all.js";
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
};

/**
 *
 * @param {import("@hubsome/types").Section} sectionData
 * @returns {Promise<void>}
 */
export default async function (sectionData) {
    await database.section.data.update(sectionData);
    await updateExtendableResources(
        "section",
        sectionData,
        extendableResources,
        { selector: "uuid" }
    );
}
