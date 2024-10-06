import { get } from "./core.js";
const core = {
    cache: {
        core: {
            get
        }
    }
}

const cacheMedia = new Map();

function initializeCache() {
    try {
        cacheMedia.clear();
        const cacheCoreFile = core.cache.core.get("file");
        if (!cacheCoreFile) {
            return
        }
        for (const fileItem of cacheCoreFile) {
            if (fileItem.kind === "media") {
                cacheMedia.set(`/media${fileItem.path}/${fileItem.name}.${fileItem.extension}`, fileItem)
            }
        }
        return true
    } catch (error) {
        throw error
    }
}

export { 
    initializeCache,
    cacheMedia
}
