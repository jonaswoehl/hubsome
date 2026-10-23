import type {
    EventOption,
    MediaType,
    ResourceIdentifier,
    ResourceUUID
} from "@src/types/index.js";

import fs from "fs/promises";
import database from "@src/scripts/database/index.js";
import hook from "@src/scripts/hook/index.js";
import file from "@src/scripts/file/index.js";

import { recordEvent } from "../../event/shared.js";

export default async function (
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    mediaIdentifier?: MediaType | null,
    options?: {
        /**
         * recorded as `media/delete` of the resource - pass false when the media goes along with the
         * resource itself, as the delete of the resource is what is recorded then
         */
        event?: EventOption;
        cache_rebuild?: boolean;
    }
) {
    const { event: eventOption, ...optionsDelete } = options ?? {};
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
        await hook["file/shared/delete"](fileUuid, options ? optionsDelete : undefined);
    }
    // only the directory of the requested media - the one of the whole resource would take the
    // media of every other type along, e.g. the images of its fields when its avatar is replaced
    const pathRelative = file.utility.createMediaPathRelative(
        resource,
        resourceUuid,
        mediaIdentifier ?? ""
    );
    const pathAbsolute = file.utility.makePathAbsolute(pathRelative, "media");
    await fs.rm(pathAbsolute, {
        recursive: true,
        force: true
    });
    if (resource !== "file") {
        await recordEvent({
            resource,
            resource_uuid: resourceUuid,
            event: "media/delete",
            data: { type: mediaIdentifier ?? null }
        }, eventOption);
    }
}
