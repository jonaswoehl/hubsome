import hook from "../hook/index.js";
import { cacheMedia } from "../core/cache/media.js";
import * as core from "../core/index.js";

/**
 *
 * @param {import("@hubsome/types").HelperOptions} options
 * @returns
 */
export default function (options) {
    try {
        const hookOptions = {
            ...options.hash
        };
        if (!hookOptions.context) {
            hookOptions.context = this;
        }
        if (
            ("_resource" in hookOptions.context === false ||
                "uuid" in hookOptions.context === false) &&
            options.data?.context
        ) {
            hookOptions.context = options.data.context;
        }
        if (options.fn) {
            hookOptions.as = "object";
        }
        const hookArguments = [];
        switch (arguments.length) {
            case 2:
                hookArguments.push(arguments[0]);
                break;
        }
        hookArguments.push(hookOptions);
        const result = hook["file/media/get"](...hookArguments);
        if (options.fn) {
            return result ? options.fn(result) : options.inverse(this);
        }
        return result;
    } catch (error) {
        return options.inverse ? options.inverse(this) : "";
    }
}

function initializeCache() {
    try {
        cacheMedia.clear();
        const cacheCoreFile = core.cache.core.get("file");
        if (!cacheCoreFile) {
            return;
        }
        for (const fileItem of cacheCoreFile) {
            if (fileItem.kind === "media") {
                cacheMedia.set(
                    `/media${fileItem.path}/${fileItem.name}.${fileItem.extension}`,
                    fileItem
                );
            }
        }
        return true;
    } catch (error) {
        throw error;
    }
}

export { initializeCache };
