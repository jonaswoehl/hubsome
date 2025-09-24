import type {
    MediaType,
    ResourceIdentifier,
    ResourceUUID
} from "@src/types/index.js";

import fs from "fs/promises";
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
