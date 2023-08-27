import * as file from "../file/index.js";
import fs from "fs";
import { cache as cacheCore } from "../core/cache/core.js"
import { createMediaPathRelative } from "../file/utility.js";

const cacheMedia = new Map();

export default function (type, options) {
    try {
        let uuid;
        let pathRequest;
        let resource = null;
        let pathRelative = "";
        let mediaPathRelative = "";
        switch (arguments.length) {
            case 1: {
                options = arguments[0];
                const regexMediaPath = new RegExp(createMediaPathRelative(this._resource, this.uuid, options.hash.type ?? ""), "gm");
                return [...cacheMedia.values()].filter(function(item) {
                    return regexMediaPath.test(item.path)
                })
            }
            case 2: {
                if (typeof type !== "string" && Array.isArray(type)) {
                    const array = [...type];
                    type = "custom";
                    const result = [];
                    for (const item of array) {
                        if (item.type === "directory") {
                            continue
                        }
                        if (item.config && !item.config.resize.original) {
                            continue
                        }
                        options.hash.name = item.name;
                        options.hash.path = item.path_relative !== "" ? item.path_relative : null;
                        pathRequest = item.path;
                        result.push(getPath.bind(this)(options));
                    }
                    return result
                }
            }
        }
        return getPath.bind(this)(...arguments);

        function getPath(type, options) {
            if (arguments.length === 1) {
                type = "custom";
                options = arguments[0];
            }

            /**
             * shared function to check if a file is indexed in the database and therefore exists
             * @param {String} resource a string representing the media resource, e.g. "article" or "page"
             * @param {String} pathRelative an optional string for media of type "custom" that allows subpaths
             * @returns 
             */
            function mediaExists(resource, pathRelative) {
                try {
                    let fileName;
                    let fileExtension = "";
                    if (/\./gm.test(options.hash.name) === false) {
                        fileExtension = "format" in options.hash ? "." + options.hash.format : ".webp";
                    }
                    switch (type) {
                        case "custom":
                            fileName = "size" in options.hash ? `${options.hash.name}_${options.hash.size}` : options.hash.name;
                            if (!pathRequest) {
                                pathRequest = file.utility.createMediaPathRelative(resource, uuid, type) + pathRelative;
                            }
                            break;
                        default:
                            fileName = "size" in options.hash ? `${type}_${options.hash.size}` : type;
                            if (!pathRequest) {
                                pathRequest = file.utility.createMediaPathRelative(resource, uuid, type);
                            }
                            break;
                    }
                    let exists = false;
                    mediaPathRelative = `/media${pathRequest}/${fileName}${fileExtension}`;
                    const mediaCached = cacheMedia.get(mediaPathRelative);
                    if (mediaCached !== undefined) {
                        exists = mediaCached.exists
                    } else {
                        console.log(`media path ${mediaPathRelative} not found in cache`)
                        const pathAbsolute = file.utility.makePathAbsolute(`${pathRequest}/${fileName}${fileExtension}`, "media");
                        const existsFileSystem = fs.existsSync(pathAbsolute);
                        cacheMedia.set(mediaPathRelative, existsFileSystem)
                        exists = existsFileSystem
                    }
                    if (exists) {
                        return true
                    } else {
                        mediaPathRelative = "";
                        return false
                    }
                } catch (error) {
                    console.log("MEDIA HELPER ERROR at mediaExists", error)
                    return false
                }
            }

            try {
                if ("resource" in options.hash) {
                    resource = options.hash.resource
                } else if (this._resource) {
                    resource = this._resource
                } else if ("context" in options.data) {
                    resource = options.data.context
                } else if ("context" in options.data.root) {
                    resource = options.data.root.context
                }
                if ("site" in options.data.root && "current" in options.data.root.site) {
                    uuid = options.data.root.site.current.uuid
                }
                if ("uuid" in this) {
                    uuid = this.uuid
                }
                if ("uuid" in options.hash) {
                    uuid = options.hash.uuid
                }
                switch (resource) {
                    case "brand":
                        if (options.data.root._locals?.brand && options.data.root._locals?.business) {
                            uuid = options.data.root._locals.brand.business.uuid
                        } else if (options.data.root.brand?.business) {
                            uuid = options.data.root.brand.business.uuid;
                        }
                        break;
                }
                switch (type) {
                    case "cover":
                        mediaExists(resource ?? "post", pathRelative)
                        break;
                    case "avatar":
                        mediaExists(resource ?? "advisor", pathRelative)
                        break;
                    case "thumbnail":
                        mediaExists("file", pathRelative)
                        break;
                    case "custom":
                        if (options.hash.path) {
                            pathRelative = options.hash.path
                        }
                        mediaExists(resource, pathRelative)
                        break;
                    case "favicon":
                        mediaPathRelative = "/media/core/favicon/favicon.png";
                        break;
                    case "signin_background":
                        mediaPathRelative = `/media/core/signin/background_${options.hash.size}.webp`
                        break;
                }
                // returning of the result
                if ("output" in options.hash) {
                    switch (options.hash.output) {
                        case "uuid":
                            return cacheMedia.get(mediaPathRelative).uuid;
                        case "exists":
                            return cacheMedia.get(mediaPathRelative) !== false ? true : false
                        case "url":
                            return options.data.root.site.url.root.url + mediaPathRelative;
                        case "base64":
                            return "data:image/webp;base64, " + fs.readFileSync(file.utility.makePathAbsolute(pathRequest, "media"), {
                                encoding: "base64"
                            })
                        case "object":
                            const output = {
                                ...cacheMedia.get(mediaPathRelative),
                                url: mediaPathRelative
                            };
                            if (options.fn) {
                                return options.fn(output)
                            }
                            return output
                    }
                }
                // check if the helper was used as block helper
                if (options.fn) {
                    if (mediaPathRelative !== "") {
                        return options.fn({
                            url: options.data.root.site.url.root.url + mediaPathRelative,
                            url_relative: mediaPathRelative,
                            uuid: cacheMedia.get(mediaPathRelative).uuid
                        })
                    } else {
                        return options.inverse(this)
                    }
                }
    
                // if no explicite format was provided, return the path string
                return mediaPathRelative;

            } catch(error) {
                console.log(error)
            }
        }
    } catch (error) {
        return false
    }
}

function initializeCache() {
    try {
        const cacheCoreFile = cacheCore.get("file");
        if (!cacheCoreFile) {
            return
        }
        for (const fileItem of cacheCoreFile) {
            if (fileItem.kind === "media") {
                cacheMedia.set(`/media${fileItem.path}/${fileItem.name}.${fileItem.extension}`, {
                    ...fileItem,
                    exists: true
                })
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
