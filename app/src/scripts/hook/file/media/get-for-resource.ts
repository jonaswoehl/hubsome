import type {
    File,
    MediaType,
    ResourceIdentifier,
    ResourceUUID
} from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import file from "@src/scripts/file/index.js";

/**
 * gets all media file uuids belonging to the requested resource - its own only, not those of a resource, or a type,
 * whose name begins alike (`project` and `project_book`), nor the files of a folder of the file browser of that name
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
    const mediaAll = await database.file.all.getByPathRegex(`^${pathRelative.replace(/[^\w/-]/g, "\\$&").replace(/\/+$/, "")}(/|$)`);
    const media = mediaAll?.filter(item => item.kind === "media") ?? [];
    return media.length > 0 ? media.map(item => item.uuid) : null;
}
