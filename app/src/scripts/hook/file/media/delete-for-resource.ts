import type {
    MediaType,
    ResourceIdentifier,
    ResourceUUID
} from "@src/types/index.js";

import fs from "fs/promises";
import database from "@src/scripts/database/index.js";
import hook from "@src/scripts/hook/index.js";
import file from "@src/scripts/file/index.js";

export default async function (
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    mediaIdentifier?: MediaType | null,
    options?: Record<string, any>
) {
    const filesResource = await hook["file/media/get-for-resource"](
        resource,
        resourceUuid,
        mediaIdentifier
    );
    if (!filesResource) {
        return null;
    }
    for (const fileUuid of filesResource) {
        // deleting an original also deletes its versions (and a directory its content), so a file
        // further down the list may already be gone
        if (!(await database.file.data.get(fileUuid))) {
            continue;
        }
        await hook["file/shared/delete"](fileUuid, options);
    }
    const pathRelative = file.utility.createMediaPathRelative(
        resource,
        resourceUuid,
        ""
    );
    const pathAbsolute = file.utility.makePathAbsolute(pathRelative, "media");
    await fs.rm(pathAbsolute, {
        recursive: true
    });
}
