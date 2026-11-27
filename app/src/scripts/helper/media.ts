import type { HelperScope } from "@types";
import type { HelperOptions, File } from "@types";
import type { TemplateDelegate } from "handlebars";

import hook from "@src/scripts/hook/index.js";
import core from "@src/scripts/core/index.js";

interface HelperOptionsMedia extends Omit<HelperOptions, "fn" | "inverse"> {
    fn?: TemplateDelegate;
    inverse?: TemplateDelegate;
}

export const scope: HelperScope = "shared";

export default function (this: any, options: HelperOptionsMedia) {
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
            return result
                ? options.fn(result)
                : (options.inverse?.(this) ?? "");
        }
        return result;
    } catch (error) {
        return options.inverse ? options.inverse(this) : "";
    }
}

export function initializeCache() {
    try {
        core.cache.media.cacheMedia.clear();
        const cacheCoreFile = core.cache.core.get<File>("file");
        if (!cacheCoreFile) {
            return;
        }
        for (const fileItem of cacheCoreFile) {
            if (fileItem.kind === "media") {
                core.cache.media.cacheMedia.set(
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
