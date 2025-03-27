import { getByPathRegex } from "../../../database/file/all.js";
const database = {
    file: {
        all: {
            getByPathRegex
        }
    }
};

import { createMediaPathRelative } from "../../../file/utility.js";

/**
 *
 * @param {import("@hubsome/types").ResourceIdentifier} resource
 * @param {import("@hubsome/types").ResourceUUID} [resourceUuid]
 * @param {import("@hubsome/types").MediaType} [mediaIdentifier]
 * @returns {Promise<string[]>} an array of file uuids
 */
export default async function (resource, resourceUuid, mediaIdentifier) {
    try {
        const pathRelative = createMediaPathRelative(
            resource,
            resourceUuid ?? "",
            mediaIdentifier ?? ""
        );
        const mediaAll = await database.file.all.getByPathRegex(pathRelative);
        return (
            mediaAll?.map(function (item) {
                return item.uuid;
            }) ?? null
        );
    } catch (error) {
        throw error;
    }
}
