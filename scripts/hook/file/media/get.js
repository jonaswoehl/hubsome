import * as file from "../../../file/index.js";
import fs from "fs";
import { get } from "../../../core/cache/core.js";
const core = {
    cache: {
        core: {
            get
        }
    }
};
import { createMediaPathRelative } from "../../../file/utility.js";
import * as config from "../../../../config.js";
import { filterByQuery } from "../../../shared/filter.js";

import { cacheMedia } from "../../../core/cache/media.js";

const regexPatternMediaPath = "^/.*?/.*?/custom";

/**
 * @param {object[]} fileArray
 * @param {object} [options]
 * @param {object} [options.context]
 * @param {"avatar" | "banner" | "cover" | "favicon" | "thumbnail" | "custom"} [options.type]
 * @param {string} [options.format]
 * @param {string} [options.name]
 * @param {"uuid" | "exists" | "base64" | "object" | "url" | "picture_element" | "source_element"} [options.as]
 * @param {number} [options.at]
 * @param {string} [options.filter]
 * @param {function} [options.fn]
 * @param {"array" | "first" | "index"} [options.output]
 * @param {string} [options.path]
 * @param {boolean} [options.recursive]
 * @param {"height" | "width"} [options.media_breakpoint]
 * @param {import("@hubsome/types").ResourceIdentifier} [options.resource]
 * @param {import("@hubsome/types").ResourceUUID} [options.resource_uuid]
 * @param {string} [options.size]
 * @returns
 */
export default function (fileArray, options) {
    /** @type {import("@hubsome/types").File[]} */
    let result = [];
    const setting = core.cache.core.get("setting");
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
        !config.file.media.convert.includes(options.format)
    ) {
        throw `unsupported format ${options.format} provided, valid formats are ${config.file.media.convert.join(", ")}`;
    }
    if (!options.context) {
        if (!options.resource) {
            throw "when no context object is provided, a resource must be defined";
        }
        if (!options.resource_uuid) {
            throw "when no context object is provided, a resource_uuid must be defined";
        }
        options.context = core.cache.core
            .get(options.resource)
            .find(function (item) {
                return item.uuid === options.resource_uuid;
            });
    }
    // get all matching files depending on the input
    switch (arguments.length) {
        case 1:
            {
                try {
                    const pathRoot = createMediaPathRelative(
                        options.context._resource_alias ??
                            options.context._resource,
                        options.context.uuid,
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
    switch (result.length) {
        case 0:
            throw `no matching media found`;
        case 1:
            result = processResultItem(result.at(0));
            break;
        default:
            const resultArray = [];

            /**
             * creates an array of <source> elements with the according media queries for all versions of the media found
             * @returns {string[]}
             */
            function getSourceTag() {
                const sourceString = [];
                let index = -1;
                for (const item of result) {
                    const mediaUrl = processResultItem(item);
                    if (!item.config.width || !item.config.height) {
                        sourceString.push(`<img src="${mediaUrl}">`);
                    } else {
                        const mediaBreakpoint =
                            options.media_breakpoint ?? "width";
                        sourceString.push(
                            `<source srcset="${mediaUrl}" media="(max-${mediaBreakpoint}: ${item.config[mediaBreakpoint]}px)">`
                        );
                    }
                    index++;
                }
                return sourceString;
            }

            switch (options.as) {
                case "picture_element":
                    resultArray.push(
                        ["<picture>", ...getSourceTag(), "</picture>"].join("")
                    );
                    break;
                case "source_element":
                    resultArray.push(getSourceTag().join(""));
                    break;
                default:
                    for (const item of result) {
                        resultArray.push(processResultItem(item));
                    }
                    break;
            }
            result = resultArray;
            break;
    }

    // bring the result into the requested output format
    switch (options.output) {
        case "array":
            if (Array.isArray(result)) {
                return result;
            }
            return [result];
        case "first":
            if (Array.isArray(result)) {
                return result.at(0);
            }
            return result;
        case "index":
            if (options.at === undefined) {
                throw "missing at property";
            }
            if (!Array.isArray(result)) {
                throw "result is no array";
            }
            if (typeof options.at !== "number") {
                throw "at must be of type number";
            }
            return result.at(options.at);
        default:
            return result;
    }

    /**
     * indicates wether or not all matching items independent of size should be output (e.g. for source maps) or only a specific size
     * @returns {boolean}
     */
    function getAsSourceTag() {
        return options.as && ["picture_element", "source_element"].includes(options.as)
    }

    /**
     *
     * @param {object[]} result
     * @returns {object[]} the filtered array of objects
     */
    function filterResults(result) {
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
                            return getAsSourceTag() ? item.name.includes(options.type) : item.name === options.type;
                        });
                        break;
                    default:
                        result = result.filter(function (item) {
                            return (
                                item.name === `${options.type}_${options.size}`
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
                            return getAsSourceTag() ? item.name.includes(options.type) : item.name === options.type;
                        });
                        break;
                    default:
                        result = result.filter(function (item) {
                            return (
                                item.name === `${options.type}_${options.size}`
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
                if (options.type !== "custom") {
                    options.type = "custom";
                }
                switch (options.path) {
                    case undefined:
                        break;
                    default:
                        const regexPath = new RegExp(
                            regexPatternMediaPath +
                                "/" +
                                options.path +
                                (options.recursive ? "" : "$"),
                            "i"
                        );
                        result = result.filter(function (item) {
                            return regexPath.test(item.path);
                        });
                        break;
                }
                switch (options.name) {
                    case undefined:
                        break;
                    default:
                        result = result.filter(function (item) {
                            return item.name.includes(options.name);
                        });
                        break;
                }
                switch (options.size) {
                    case undefined:
                        break;
                    case "original":
                        result = result.filter(function (item) {
                            return item.name === options.type;
                        });
                        break;
                    default:
                        result = result.filter(function (item) {
                            return options.name
                                ? item.name ===
                                      `${options.name}_${options.size}`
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
    function processResultItem(item) {
        const resourceMediaPathRelative =
            options.type === "custom"
                ? item.path.replace(new RegExp(regexPatternMediaPath), "")
                : null;
        const mediaPathRelative = `${item.internal ? item.path : createMediaPathRelative(options.context._resource_alias ?? options.context._resource, options.context.uuid, options.type)}${resourceMediaPathRelative && /^\//.test(resourceMediaPathRelative) ? "" : "/"}${resourceMediaPathRelative ? resourceMediaPathRelative + "/" : ""}${item.name}.${item.extension}`;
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
