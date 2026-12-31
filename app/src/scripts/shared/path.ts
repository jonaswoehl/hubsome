import path from "path";

import type { HTTPRequest } from "@src/types/index.js";

import * as config from "@src/config.js";

/**
 * the part of the path a route's wildcard matched, e.g. "de/project/1" of "/de/project/1" for "/{*path}".
 * express 5 hands a named wildcard over as the list of its segments
 */
export function getWildcardPath(req: Pick<HTTPRequest, "params">): string {
    const value = (req.params as Record<string, unknown> | undefined)?.path;
    if (Array.isArray(value)) {
        return value.join("/");
    }
    return typeof value === "string" ? value : "";
}

/**
 * converts a relative file system path to an absolute one
 */
export function makeAbsolute(pathRelative: string, fileType: "view"): string {
    switch (fileType) {
        case "view":
            return path.join(config.app.root, "views", `${pathRelative}.hbs`);
    }
}
