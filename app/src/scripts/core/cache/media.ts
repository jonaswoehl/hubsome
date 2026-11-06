import type { File } from "@types";

import { get } from "@src/scripts/core/cache/core.js";
import { createMediaUrlPath } from "@src/scripts/file/utility.js";
const core = {
    cache: {
        core: {
            get
        }
    }
};

/** maps a relative media url path to the according file item */
export const cacheMedia: Map<string, File> = new Map();

/**
 * rebuilds the media cache from the files available in the core cache
 */
export function initializeCache() {
    try {
        cacheMedia.clear();
        const cacheCoreFile: File[] = core.cache.core.get("file");
        if (!cacheCoreFile) {
            return;
        }
        for (const fileItem of cacheCoreFile) {
            if (fileItem.kind === "media") {
                cacheMedia.set(createMediaUrlPath(fileItem), fileItem);
            }
        }
    } catch (error) {
        throw error;
    }
}
