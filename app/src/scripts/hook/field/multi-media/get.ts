import type { MultiMediaItem, ResourceIdentifier, ResourceUUID, Setting } from "@src/types/index.js";

import { get } from "@src/scripts/core/cache/core.js";
import { cacheMedia } from "@src/scripts/core/cache/media.js";
import { createMediaPathRelative, createMediaUrlPath, getMediaSizeName, parseMediaName } from "@src/scripts/file/utility.js";

import { multiMediaNamePattern } from "./shared.js";

/**
 * the images of a `multi_media` field of a resource item, in the order they were added
 */
export default function (
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    code: string
): MultiMediaItem[] {
    const pathRelative = createMediaPathRelative(resource, resourceUuid, code);
    const setting = get<Setting>("setting");
    const root = setting?.core.link.root.url ?? "";
    const sizeAll = getMediaSizeName(setting);
    const itemByName = new Map<string, MultiMediaItem>();
    const files = [...cacheMedia.values()].filter(function (item) {
        return item.path === pathRelative;
    });
    const getItem = function (name: string): MultiMediaItem {
        let item = itemByName.get(name);
        if (!item) {
            item = { uuid: "", name, url: "", size: {}, created_at: null };
            itemByName.set(name, item);
        }
        return item;
    };
    for (const file of files) {
        const { name, size } = parseMediaName(file.name, sizeAll);
        if (!name || !multiMediaNamePattern.test(name)) {
            continue;
        }
        const url = `${root}${createMediaUrlPath(file)}`;
        const item = getItem(name);
        if (file.config?.original) {
            item.uuid = file.uuid;
            item.created_at = file.created_at ?? null;
            continue;
        }
        if (file.extension !== "webp") {
            continue;
        }
        if (size) {
            item.size[size] = url;
        } else {
            item.url = url;
        }
    }
    // an image without its original is one that is being written or deleted right now
    return [...itemByName.values()]
        .filter(item => item.uuid && item.url)
        .sort((a, b) => a.name.localeCompare(b.name));
}
