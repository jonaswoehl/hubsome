import type {
    MediaType,
    ResourceIdentifier,
    ResourceUUID
} from "@src/types/index.js";

import fs from "fs/promises";
import file from "@src/scripts/file/index.js";
import { cacheMedia } from "@src/scripts/core/cache/media.js";

/**
 * the originals of the media of a resource item of one type, read from disk
 */
export default async function (
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    mediaIdentifier: MediaType
): Promise<{ name: string; extension: string; buffer: Buffer }[]> {
    const pathRelative = file.utility.createMediaPathRelative(resource, resourceUuid, mediaIdentifier);
    const original = [...cacheMedia.values()]
        .filter(item => item.path === pathRelative && item.config?.original === true && item.extension)
        .sort((a, b) => a.name.localeCompare(b.name));
    const result: { name: string; extension: string; buffer: Buffer }[] = [];
    for (const item of original) {
        const pathAbsolute = file.utility.makePathAbsolute(`${item.path}/${item.name}.${item.extension}`, "media");
        try {
            result.push({ name: item.name, extension: item.extension!, buffer: await fs.readFile(pathAbsolute) });
        } catch (error) {
            // gone from disk while still cached - left out rather than failing the copy
        }
    }
    return result;
}
