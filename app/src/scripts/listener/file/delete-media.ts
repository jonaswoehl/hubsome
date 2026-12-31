import type { Context, MediaType, ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import file from "@src/scripts/file/index.js";
import { isMediaTypeCore } from "@src/scripts/file/media-type.js";
import { cacheMedia } from "@src/scripts/core/cache/media.js";

type ListenerOptions = {
    /** the resource (its alias, if it has one) and the item the media belongs to */
    resource: ResourceIdentifier;
    uuid: ResourceUUID;
    /** the type of the media, e.g. "cover" */
    type: MediaType;
};

/**
 * deletes a media of a resource item (e.g. its cover) or of the instance (favicon, banner) - all its files: the uploaded original, its conversion and its
 * sizes. see the partial input/media-dropzone
 */
export default async function (target: unknown, options: ListenerOptions, utility: Context) {
    const { client, hook, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { resource, uuid, type } = options;
        // the favicon and the banner (setting/core) belong to the instance, not to a resource item
        const isCoreMedia = isMediaTypeCore(type);
        if (!type || (!isCoreMedia && (!resource || !uuid))) {
            throw "missing resource, uuid or type of the media";
        }
        const pathRelative = isCoreMedia
            ? `/core/${type}`
            : file.utility.createMediaPathRelative(resource, uuid, type);
        // the originals first - deleting one deletes the versions created from it as well
        const fileMedia = [...cacheMedia.values()]
            .filter(item => item.path === pathRelative)
            .sort((a, b) => Number(Boolean(b.config?.original)) - Number(Boolean(a.config?.original)));
        if (fileMedia.length === 0) {
            throw `no media ${type} found`;
        }
        for (const item of fileMedia) {
            // already deleted along with its original
            if (!(await database.file.data.get(item.uuid))) {
                continue;
            }
            await hook["file/shared/delete"](item.uuid);
        }
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Media {type} deleted successfully.", { type })
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while deleting the file: {error}", { error })
        );
        throw error;
    }
}
