import file from "../../../file/index.js";
import fs from "fs";
import { get } from "../../../core/cache/core.js";
const core = {
    cache: {
        core: {
            get
        }
    }
};
import {
    createMediaName,
    createMediaPathRelative,
    getMediaSizeName,
    parseMediaName,
    parseMediaPath
} from "../../../file/utility.js";
import * as config from "../../../../config.js";
import { filterByQuery } from "../../../shared/filter.js";
import { escapeRegExp } from "../../../shared/regex.js";

import { cacheMedia } from "../../../core/cache/media.js";
import getMultiMedia from "../../field/multi-media/get.js";
import type {
    Field,
    File,
    MediaFormatValid,
    ResourceIdentifier,
    ResourceUUID,
    SessionCache,
    Setting
} from "@src/types/index.js";

/** the values of `as` */
export const mediaAs = ["uuid", "exists", "base64", "object", "url", "picture_element", "source_element"] as const;
/** the values of `output` */
export const mediaOutput = ["array", "first", "index"] as const;
/** the values of `media_breakpoint` */
export const mediaBreakpoint = ["width", "height"] as const;
/** the options that may come from outside the code (e.g. a query of the api) - not the context or a callback */
export const mediaOptionPublic = ["type", "format", "size", "name", "as", "filter", "output", "at", "media_breakpoint"] as const;

export type MediaOptions = {
    context?: SessionCache | null;
    /** one of the media types, or the code of a `media`, `file` or `multi_media` field */
    type?: "avatar" | "banner" | "cover" | "favicon" | "thumbnail" | "custom" | (string & {});
    format?: string;
    name?: string;
    as?: (typeof mediaAs)[number];
    filter?: string;
    fn?: Function;
    output?: (typeof mediaOutput)[number];
    /** only applies if `output="index"` */
    at?: number;
    path?: string;
    recursive?: boolean;
    media_breakpoint?: (typeof mediaBreakpoint)[number];
    resource?: ResourceIdentifier;
    resource_uuid?: ResourceUUID;
    size?: string;
};

export default function (
    fileArray?: File[] | null,
    options?: MediaOptions
): File | File[] | string | null | null[] {
    let result: File[] | null = [];
    const setting = core.cache.core.get<Setting>("setting");
    switch (arguments.length) {
        case 1:
            options = arguments[0];
            break;
    }
    if (!options) {
        throw "missing media options";
    }
    if (typeof options !== "object") {
        throw "options must be of type object";
    }
    if (!options.type) {
        options.type = "custom";
    }
    if (
        options.type !== "custom" &&
        options.format &&
        !config.file.media.convert.includes(options.format as MediaFormatValid)
    ) {
        throw `unsupported format ${options.format} provided, valid formats are ${config.file.media.convert.join(", ")}`;
    }
    let context: Record<string, any> | null = null;
    if (options.context) {
        context = options.context
    } else {
        if (!options.resource) {
            throw "when no context object is provided, a resource must be defined";
        }
        if (!options.resource_uuid) {
            throw "when no context object is provided, a resource_uuid must be defined";
        }
        context =
            core.cache.core
                .get<Record<string, any>>(options.resource)
                ?.find(function (item) {
                    return item.uuid === options.resource_uuid;
                }) ?? null;
    }
    if (!context) {
        throw "can not determine context";
    }
    // the images of a `multi_media` field - a list whatever its length, see `getMultiMediaResult`
    if (arguments.length === 1 && isMultiMediaField(context, options.type)) {
        return getMultiMediaResult(context, options);
    }
    // get all matching files depending on the input
    switch (arguments.length) {
        case 1:
            {
                try {
                    const pathRoot = createMediaPathRelative(
                        context._resource_alias ?? context._resource,
                        context.uuid,
                        options.type
                    );
                    result = [...cacheMedia.values()].filter(function (item) {
                        return (
                            item.path === pathRoot ||
                            item.path?.includes(pathRoot)
                        );
                    });
                } catch (error) {}
                result = filterResults(result);
            }
            break;
        case 2:
            {
                if (!Array.isArray(fileArray)) {
                    throw `expecting array as input`;
                }
                result = filterResults(fileArray);
            }
            break;
    }

    // check the results
    if (!result || result.length === 0) {
        throw `no matching media found`;
    }
    let output: any[] | any;
    switch (options.as) {
        // the element is made of all matches, a single one as well
        case "picture_element":
            output = [["<picture>", ...getSourceTag(result), "</picture>"].join("")];
            break;
        case "source_element":
            output = [getSourceTag(result).join("")];
            break;
        default:
            output = result.map(processResultItem);
            break;
    }
    // a single match is the match itself, several are a list
    if (output.length === 1) {
        output = output[0];
    }

    // bring the result into the requested output format
    switch (options.output) {
        case "array":
            if (Array.isArray(output)) {
                return output;
            }
            return [output];
        case "first":
            if (Array.isArray(output)) {
                return output.at(0) ?? null;
            }
            return output;
        case "index":
            if (options.at === undefined) {
                throw "missing at property";
            }
            if (typeof options.at !== "number") {
                throw "at must be of type number";
            }
            return (Array.isArray(output) ? output : [output]).at(options.at) ?? null;
        default:
            return output;
    }

    /**
     * the <source> elements with the according media queries for the files found - a file without dimensions (the
     * full size) as <img>. a picture element gets an <img> of the last file when none is among them, as it needs one
     */
    function getSourceTag(fileArray: File[]): string[] {
        const sourceString = [];
        for (const item of fileArray) {
            const mediaUrl = processResultItem(item);
            if (!item.config) {
                throw `can not find config for file ${item.uuid}`;
            }
            if (!item.config.width || !item.config.height) {
                sourceString.push(`<img src="${mediaUrl}">`);
            } else {
                const mediaBreakpoint = options?.media_breakpoint ?? "width";
                sourceString.push(
                    `<source srcset="${mediaUrl}" media="(max-${mediaBreakpoint}: ${item.config[mediaBreakpoint]}px)">`
                );
            }
        }
        if (options?.as === "picture_element" && !sourceString.some(item => item.startsWith("<img"))) {
            sourceString.push(`<img src="${processResultItem(fileArray.at(-1)!)}">`);
        }
        return sourceString;
    }

    /**
     * indicates wether or not all matching items independent of size should be output (e.g. for source maps) or only a specific size
     */
    function getAsSourceTag(): boolean {
        return (
            options?.as !== undefined &&
            (["picture_element", "source_element"].includes(options.as) ??
                false)
        );
    }

    function filterResults(result: File[] | null): File[] | null {
        if (!options) {
            throw "";
        }
        if (!result) {
            return null;
        }
        switch (options.type) {
            case "banner":
            case "favicon":
                result = [...cacheMedia.values()].filter(function (item) {
                    return item.path === `/core/${options.type}`;
                });
                for (const item of result) {
                    item.internal = true;
                }
                switch (options.size) {
                    case undefined:
                        result = result.filter(function (item) {
                            return getAsSourceTag() && options.type
                                ? item.name.includes(options.type)
                                : item.name === options.type;
                        });
                        break;
                    default:
                        // the original is named like the type, without a size
                        result = result.filter(function (item) {
                            return (
                                item.name ===
                                createMediaName(options.type ?? "", options.size === "original" ? null : options.size)
                            );
                        });
                        break;
                }
                if (options.type === "banner") {
                    switch (options.format) {
                        case undefined:
                            result = result.filter(function (item) {
                                return item.extension === "webp";
                            });
                            break;
                        default:
                            result = result.filter(function (item) {
                                return item.extension === options.format;
                            });
                            break;
                    }
                }
                break;
            case "avatar":
            case "cover":
            case "thumbnail":
                switch (options.size) {
                    case undefined:
                        result = result.filter(function (item) {
                            return getAsSourceTag() && options.type
                                ? item.name.includes(options.type)
                                : item.name === options.type;
                        });
                        break;
                    default:
                        // the original is named like the type, without a size
                        result = result.filter(function (item) {
                            return (
                                item.name ===
                                createMediaName(options.type ?? "", options.size === "original" ? null : options.size)
                            );
                        });
                        break;
                }
                switch (options.format) {
                    case undefined:
                        result = result.filter(function (item) {
                            return item.extension === "webp";
                        });
                        break;
                    default:
                        result = result.filter(function (item) {
                            return item.extension === options.format;
                        });
                        break;
                }
                break;
            case "custom":
            default:
                if (!options.type) {
                    options.type = "custom";
                }
                switch (options.path) {
                    case undefined:
                        break;
                    default:
                        // the path below the custom media of the item, matched from its start - with recursive the
                        // folders below as well, but not a folder that merely starts alike (`gallery-old`)
                        const regexPath = new RegExp(
                            "^" + escapeRegExp(options.path) + (options.recursive ? "(/|$)" : "$"),
                            "i"
                        );
                        result = result.filter(function (item) {
                            const media = parseMediaPath(item.path);
                            return (
                                media?.media_type === "custom" &&
                                regexPath.test(media.path ?? "")
                            );
                        });
                        break;
                }
                switch (options.name) {
                    case undefined:
                        break;
                    default:
                        result = result.filter(function (item) {
                            return (
                                options.name && item.name.includes(options.name)
                            );
                        });
                        break;
                }
                switch (options.size) {
                    case undefined:
                        break;
                    case "original":
                        {
                            // the files without a size suffix, of the media `name` if given - for a media field
                            // (no name) the file named like its code
                            const sizeAll = getMediaSizeName(setting);
                            result = result.filter(function (item) {
                                const parsed = parseMediaName(item.name, sizeAll);
                                return parsed.size === null && (!options.name || parsed.name === options.name);
                            });
                        }
                        break;
                    default:
                        result = result.filter(function (item) {
                            return options.name
                                ? item.name ===
                                      createMediaName(options.name, options.size)
                                : new RegExp(
                                      String.raw`_${options.size}$`,
                                      "i"
                                  ).test(item.name);
                        });
                        break;
                }
                switch (options.format) {
                    case undefined:
                        // if automatically resized media is requested, a size property must be present and then the fallback format can be webp
                        if (options.size) {
                            result = result.filter(function (item) {
                                return item.extension === "webp";
                            });
                        }
                        break;
                    default:
                        result = result.filter(function (item) {
                            return item.extension === options.format;
                        });
                        break;
                }
                break;
        }
        switch (options.filter) {
            case undefined:
                break;
            default:
                result = filterByQuery(result, options.filter);
                break;
        }
        return result;
    }

    /**
     *
     * @param {object} item
     * @returns
     */
    function processResultItem(item: File) {
        if (!options) {
            throw "options must be defined";
        }
        if (!context) {
            throw "context must be present";
        }
        const resourceMediaPathRelative =
            options.type === "custom"
                ? (parseMediaPath(item.path)?.path ?? "")
                : null;
        const mediaPathRelative = `${item.internal ? item.path : createMediaPathRelative(context._resource_alias ?? context._resource, context.uuid, options.type ?? "")}${resourceMediaPathRelative && /^\//.test(resourceMediaPathRelative) ? "" : "/"}${resourceMediaPathRelative ? resourceMediaPathRelative + "/" : ""}${item.name}.${item.extension}`;
        const mediaPathPublic = setting.core.link.root.url
            ? `${setting.core.link.root.url}/media${mediaPathRelative}`
            : `/media${mediaPathRelative}`;
        switch (options.as) {
            case "uuid":
                return item.uuid;
            case "exists":
                return true;
            case "base64":
                return (
                    "data:image/webp;base64, " +
                    fs.readFileSync(
                        file.utility.makePathAbsolute(
                            mediaPathRelative,
                            "media"
                        ),
                        {
                            encoding: "base64"
                        }
                    )
                );
            case "object":
                const output = {
                    ...item,
                    url: mediaPathPublic
                };
                if (options.fn) {
                    return options.fn(output);
                }
                return output;
            case undefined:
            case "url":
            default:
                return item.url ?? mediaPathPublic;
        }
    }
}

/**
 * whether the requested type is the code of a `multi_media` field of the resource of the context
 */
function isMultiMediaField(context: Record<string, any>, type: MediaOptions["type"]): boolean {
    const resource = context._resource_alias ?? context._resource;
    if (!type || !resource) {
        return false;
    }
    return (
        core.cache.core.get<Field>("field")?.some(function (item) {
            return item.resource === resource && item.code === type && item.type === "multi_media";
        }) ?? false
    );
}

/**
 * the images of a `multi_media` field in the order they were added - unlike the other media types a list
 * by default, as a field holds any number of images, an empty one when it holds none. each image as the
 * url of the requested `size` (the full size image without one), or as requested by `as`:
 *
 * - `object`: the image (see `MultiMediaItem`) with the url of the requested size as `url`
 * - `uuid`: the uuid of its original file
 * - `exists`: true
 *
 * `output="first"` and `output="index"` pick a single image
 */
function getMultiMediaResult(
    context: Record<string, any>,
    options: MediaOptions
): any {
    const resource = context._resource_alias ?? context._resource;
    if (!options.type) {
        throw "missing field code";
    }
    if (options.as && !["url", "object", "uuid", "exists"].includes(options.as)) {
        throw `as=${options.as} is not supported for the images of a multi_media field`;
    }
    const result = getMultiMedia(resource, context.uuid, options.type).map(function (item) {
        const url = options.size && options.size !== "original"
            ? item.size[options.size]
            : item.url;
        switch (options.as) {
            case "object":
                return { ...item, url: url ?? item.url };
            case "uuid":
                return item.uuid;
            case "exists":
                return true;
            default:
                return url ?? item.url;
        }
    });
    switch (options.output) {
        case "first":
            return result.at(0) ?? null;
        case "index":
            if (typeof options.at !== "number") {
                throw "at must be of type number";
            }
            return result.at(options.at) ?? null;
        default:
            return result;
    }
}
