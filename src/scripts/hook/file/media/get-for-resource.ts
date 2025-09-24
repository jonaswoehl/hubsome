import type {
    File,
    MediaType,
    ResourceIdentifier,
    ResourceUUID
} from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import file from "@src/scripts/file/index.js";

/**
 * gets all media file uuids belonging to the requested resource
 */
export default async function (
    resource: ResourceIdentifier,
    resourceUuid?: ResourceUUID,
    mediaIdentifier?: MediaType | null
): Promise<File["uuid"][] | null> {
    const pathRelative = file.utility.createMediaPathRelative(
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
}
