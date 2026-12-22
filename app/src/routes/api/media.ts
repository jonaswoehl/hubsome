import express from "express";
const router = express.Router();

import { handleApi } from "@src/routes/api/shared.js";
import hook from "@src/scripts/hook/index.js";
import core from "@src/scripts/core/index.js";
import { assertApiResourceAccess, filterApiReachable } from "@src/scripts/api/guard.js";
import { StatusError } from "@src/scripts/shared/status.js";
import { mediaAs, mediaBreakpoint, mediaOptionPublic, mediaOutput } from "@src/scripts/hook/file/media/get.js";
import type { HTTPRequest } from "@src/types/index.js";

/**
 * whether a value is one of a list of texts
 */
function isOneOf<T extends string>(list: readonly T[], value: unknown): value is T {
    return list.includes(value as T);
}

/**
 * the options of `file/media/get` from the query: only the options of the helper, each a single text
 */
export function toMediaOption(query: HTTPRequest["query"]): Record<string, string | number> & { resource: string; resource_uuid: string } {
    const read = (key: string): string | undefined => {
        const value = query[key];
        if (value === undefined) {
            return undefined;
        }
        if (typeof value !== "string" || value === "") {
            throw new StatusError(422, "invalid_query", `${key} must be given once, as text`);
        }
        return value;
    };
    const resource = read("resource");
    const resourceUuid = read("resource_uuid");
    if (!resource || !resourceUuid) {
        throw new StatusError(422, "invalid_query", "resource and resource_uuid are needed");
    }
    const option: Record<string, string | number> = {};
    for (const key of mediaOptionPublic) {
        const value = read(key);
        if (value !== undefined) {
            option[key] = value;
        }
    }
    if (option.as !== undefined && !isOneOf(mediaAs, option.as)) {
        throw new StatusError(422, "invalid_query", `as must be one of ${mediaAs.join(", ")}`);
    }
    if (option.output !== undefined && !isOneOf(mediaOutput, option.output)) {
        throw new StatusError(422, "invalid_query", `output must be one of ${mediaOutput.join(", ")}`);
    }
    if (option.media_breakpoint !== undefined && !isOneOf(mediaBreakpoint, option.media_breakpoint)) {
        throw new StatusError(422, "invalid_query", `media_breakpoint must be one of ${mediaBreakpoint.join(", ")}`);
    }
    if (option.at !== undefined) {
        const at = Number(option.at);
        if (!Number.isInteger(at)) {
            throw new StatusError(422, "invalid_query", "at must be a whole number");
        }
        option.at = at;
    }
    if (option.output === "index" && option.at === undefined) {
        throw new StatusError(422, "invalid_query", "output=index needs at");
    }
    return { ...option, resource, resource_uuid: resourceUuid };
}

/**
 * the media of an item the key reaches, by the options of the media helper
 */
router.get("/get", handleApi((apiData, req) => {
    const option = toMediaOption(req.query);
    assertApiResourceAccess(apiData, option.resource, "read");
    const item = core.cache.core.findResourceByKey<Record<string, unknown>>(option.resource, "uuid", option.resource_uuid);
    if (!item || filterApiReachable(apiData, option.resource, [item]).length === 0) {
        throw new StatusError(404, "not_found", `${option.resource} ${option.resource_uuid} not found`);
    }
    try {
        // one argument: the files are looked up for the item - with two the hook filters a list of files given
        const getMedia = hook["file/media/get"] as unknown as (options: Record<string, unknown>) => unknown;
        return getMedia(option);
    } catch (error) {
        if (error === "no matching media found") {
            throw new StatusError(404, "not_found", `${option.resource} ${option.resource_uuid} has no matching media`);
        }
        // the other texts of the hook are about the options given: 422 (see `toStatus`)
        throw error;
    }
}));

export default router;
