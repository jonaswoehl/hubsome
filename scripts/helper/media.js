import * as file from "../file/index.js";
import fs from "fs";
import { get } from "../core/cache/core.js";
const core = {
    cache: {
        core: {
            get
        }
    }
}
import { createMediaPathRelative } from "../file/utility.js";
import * as config from "../../config.js";
import { filterByQuery } from "../shared/filter.js";

const cacheMedia = new Map();

const regexPatternMediaPath = "^/.*?/.*?/custom";

export default function (options) {
    try {
        let result;
        let parent = this;
        const setting = core.cache.core.get("setting");
        if (!options) {
            throw "missing options"
        }
        if (options.hash?.type !== "custom" && options.hash?.format && !config.file.media.convert.includes(options.hash.format)) {
            throw `unsupported format ${options.hash.format} provided, valid formats are ${config.file.media.convert.join(", ")}`
        }
        if (!options.hash) {
            options.hash = {}
        }
        if (!options.hash.type) {
            options.hash.type = "custom"
        }
        switch (arguments.length) {
            case 1: {
                if (("_resource" in parent === false || "uuid" in parent === false) && options.data?.context) {
                    parent = options.data.context
                }
                if (options.hash?.context) {
                    parent = options.hash.context
                }
                options = arguments[0];
                try {
                    const pathRoot = createMediaPathRelative(parent._resource_alias ?? parent._resource, parent.uuid, options.hash.type);
                    result = [...cacheMedia.values()].filter(function(item) {
                        return item.path === pathRoot || item.path?.includes(pathRoot)
                    });
                } catch(error) {};
                result = filterResults(result);
            }
            break;
            case 2: {
                options = arguments[1];
                let context = arguments[0];
                if (!Array.isArray(context)) {
                    throw `expecting array as input`
                }
                result = filterResults(context);
            }
            break;
        }
        if (options.fn) {
            options.hash.as = "object"
        }
        switch (result.length) {
            case 0:
                if (options.inverse) {
                    result = options.inverse(this);
                    break;
                }
                throw `no matching media found`
            case 1:
                result = processResultItem(result.at(0));
                break;
            default:
                const resultArray = [];
                for (const item of result) {
                    resultArray.push(processResultItem(item))
                }
                result = resultArray;
                break;
        }

        switch (options.hash.output) {
            case "array":
                if (Array.isArray(result)) {
                    return result
                }
                return [result]
            case "first":
                if (Array.isArray(result)) {
                    return result.at(0)
                }
                return result
            case "index":
                if (options.hash.at === undefined) {
                    throw "missing at property"
                }
                if (!Array.isArray(result)) {
                    throw "result is no array"
                }
                if (typeof options.hash.at !== "number") {
                    throw "at must be of type number"
                }
                return result.at(options.hash.at)
            default:
                return result
        }

        function filterResults(result) {
            switch (options.hash.type) {
                case "banner":
                case "favicon":
                    result = [...cacheMedia.values()].filter(function(item) {
                        return item.path === `/core/${options.hash.type}`
                    });
                    for (const item of result) {
                        item.internal = true;
                    }
                    switch (options.hash.size) {
                        case undefined:
                            result = result.filter(function(item) {
                                return item.name === options.hash.type
                            })
                            break;
                        default:
                            result = result.filter(function(item) {
                                return item.name === `${options.hash.type}_${options.hash.size}`
                            })
                            break;
                    }
                    if (options.hash.type === "banner") {
                        switch (options.hash.format) {
                            case undefined:
                                result = result.filter(function(item) {
                                    return item.extension === "webp"
                                })
                                break;
                            default:
                                result = result.filter(function(item) {
                                    return item.extension === options.hash.format
                                })
                                break;
                        }
                    }
                    break;
                case "avatar":
                case "cover":
                case "thumbnail":
                    switch (options.hash.size) {
                        case undefined:
                            result = result.filter(function(item) {
                                return item.name === options.hash.type
                            })
                            break;
                        default:
                            result = result.filter(function(item) {
                                return item.name === `${options.hash.type}_${options.hash.size}`
                            })
                            break;
                    }
                    switch (options.hash.format) {
                        case undefined:
                            result = result.filter(function(item) {
                                return item.extension === "webp"
                            })
                            break;
                        default:
                            result = result.filter(function(item) {
                                return item.extension === options.hash.format
                            })
                            break;
                    }
                    break;
                case "custom":
                default:
                    switch (options.hash.path) {
                        case undefined:
                            break;
                        default:
                            const regexPath = new RegExp(regexPatternMediaPath + "/" + options.hash.path + (options.hash.recursive ? "" : "$"), "i");
                            result = result.filter(function(item) {
                                return regexPath.test(item.path)
                            })
                            break;
                    }
                    switch (options.hash.name) {
                        case undefined:
                            break;
                        default:
                            result = result.filter(function(item) {
                                return item.name.includes(options.hash.name)
                            })
                            break;
                    }
                    switch (options.hash.size) {
                        case undefined:
                            break;
                        case "original":
                            result = result.filter(function(item) {
                                return item.name === options.hash.type
                            })
                            break;
                        default:
                            result = result.filter(function(item) {
                                return options.hash.name ? item.name === `${options.hash.name}_${options.hash.size}` : new RegExp(String.raw`_${options.hash.size}$`, "i").test(item.name)
                            })
                            break;
                    }
                    switch (options.hash.format) {
                        case undefined:
                            // if automatically resized media is requested, a size property must be present and then the fallback format can be webp
                            if (options.hash.size) {
                                result = result.filter(function(item) {
                                    return item.extension === "webp"
                                })
                            }
                            break;
                        default:
                            result = result.filter(function(item) {
                                return item.extension === options.hash.format
                            })
                            break;
                    }
                    break;
            }
            switch (options.hash.filter) {
                case undefined:
                    break;
                default:
                    result = filterByQuery(result, options.hash.filter)
                    break;
            }
            return result
        }

        function processResultItem(item) {
            const resourceMediaPathRelative = options.hash.type === "custom" ? item.path.replace(new RegExp(regexPatternMediaPath), "") : null;
            const mediaPathRelative = `${item.internal ? item.path : createMediaPathRelative(parent._resource_alias ?? parent._resource, parent.uuid, options.hash.type)}${resourceMediaPathRelative && /^\//.test(resourceMediaPathRelative) ? "" : "/"}${resourceMediaPathRelative ? resourceMediaPathRelative + "/" : ""}${item.name}.${item.extension}`;
            const mediaPathPublic = setting.core.link.root.url ? `${setting.core.link.root.url}/media${mediaPathRelative}` : `/media${mediaPathRelative}`;
            switch (options.hash.as) {
                case "uuid":
                    return item.uuid
                case "exists":
                    return true
                case "base64":
                    return "data:image/webp;base64, " + fs.readFileSync(file.utility.makePathAbsolute(mediaPathRelative, "media"), {
                        encoding: "base64"
                    })
                case "object":
                    const output = {
                        ...item,
                        url: mediaPathPublic
                    };
                    if (options.fn) {
                        return options.fn(output)
                    }
                    return output
                case undefined:
                case "url":
                default:
                    return item.url ?? mediaPathPublic
            }
        }

    } catch(error) {
        return ""
    }
}


function initializeCache() {
    try {
        cacheMedia.clear();
        const cacheCoreFile = core.cache.core.get("file", false);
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
    initializeCache
}
