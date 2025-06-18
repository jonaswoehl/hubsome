import { create as createUuid } from "../../../shared/uuid.js";
import * as file from "../../../file/index.js";
import * as database from "../../../database/index.js";
import path from "path";
import {
    getResourceByKey,
    addResource,
    updateResource
} from "../../../core/cache/core.js";
import { promises as fs } from "fs";
import { getSize } from "../../../database/setting/core/image.js";
import { initializeCache as initializeMediaCache } from "../../../core/cache/media.js";
import * as config from "../../../../config.js";

import {
    createMediaPathRelative,
    makePathAbsolute
} from "../../../file/utility.js";

import { rebuild } from "../../../core/cache/session.js";
import { rebuildAliasMap } from "../../../../routes/frontend/site.js";

const mediaTypeValid = ["avatar", "cover", "custom", "favicon", "banner"];

const core = {
    cache: {
        core: {
            getResourceByKey
        },
        session: {
            rebuild
        }
    }
};

/**
 *
 * @param {Buffer} buffer
 * @param {import("@hubsome/types").FileMedia} mediaData
 * @param {object} [options]
 * @param {boolean} [options.skip_type_check]
 * @param {boolean} [options.rebuild_cache]
 * @param {string} [options.source]
 * @returns {Promise<boolean>}
 */
export default async function (buffer, mediaData, options) {
    try {
        let {
            type,
            uuid,
            resource,
            name,
            path: filePath,
            extension,
            created_by,
            resize
        } = mediaData;

        if (!options?.skip_type_check) {
            if (
                !mediaTypeValid.some(function (item) {
                    return item === type;
                })
            ) {
                throw `media type ${type} is invalid`;
            }
        }

        const uuidCreated = [];
        const uuidUpdated = [];
        const mediaRootPath = createMediaPathRelative(
            resource ?? "",
            uuid ?? "",
            type
        );
        let pathRelative = new RegExp("^" + mediaRootPath, "i").test(filePath)
            ? filePath
            : path.join(
                  mediaRootPath,
                  filePath && filePath !== "/" ? filePath : ""
              );
        switch (type) {
            case "favicon": {
                const sizeFavicon = [
                    {
                        dimension: 20,
                        name: "s"
                    },
                    {
                        dimension: 50,
                        name: "m"
                    },
                    {
                        dimension: 100,
                        name: "l"
                    },
                    {
                        dimension: 32,
                        name: "original"
                    }
                ];
                for (const { dimension, name } of sizeFavicon) {
                    const bufferFavicon = await file.image.createFavicon(
                        buffer,
                        dimension
                    );
                    const fileName = `favicon${name !== "original" ? `_${name}` : ""}`;
                    const pathRelative = "/core/favicon";
                    const pathAbsolute = makePathAbsolute(
                        `${pathRelative}/${fileName}.png`,
                        "media"
                    );
                    await file.system.writeFile(bufferFavicon, pathAbsolute);
                    const { width, height } =
                        await file.image.getDimensions(bufferFavicon);
                    const stat = await fs.stat(pathAbsolute);
                    await writeToDatabase({
                        name: fileName,
                        extension: "png",
                        path: pathRelative,
                        stat,
                        width,
                        height
                    });
                }
                break;
            }
            case "banner":
                name = "banner";
                pathRelative = "/core/banner";
                resize = true;
            case "custom": {
                if (resize) {
                    await resizeMedia();
                    break;
                }
                const pathAbsolute = makePathAbsolute(
                    path.join(pathRelative, `${name}.${extension}`),
                    "media"
                );
                await file.system.writeFile(buffer, pathAbsolute);
                const stat = await fs.stat(pathAbsolute);
                const uuid = createUuid();
                await writeToDatabase({
                    uuid,
                    name,
                    extension,
                    path: pathRelative,
                    stat
                });
                uuidCreated.push(uuid);
                break;
            }
            default: {
                if (options?.source === "field") {
                    if (resize) {
                        await resizeMedia();
                        break;
                    }
                    const pathAbsolute = makePathAbsolute(
                        path.join(pathRelative, `${type}.${extension}`),
                        "media"
                    );
                    await file.system.writeFile(buffer, pathAbsolute);
                    const stat = await fs.stat(pathAbsolute);
                    const uuid = createUuid();
                    const fileExisting =
                        await database.file.data.getByNameExtensionAndPath(
                            type,
                            extension,
                            pathRelative
                        );
                    await writeToDatabase({
                        uuid,
                        name: type,
                        extension,
                        path: pathRelative,
                        stat
                    });
                    if (fileExisting) {
                        uuidUpdated.push(fileExisting.uuid)
                    } else {
                        uuidCreated.push(uuid)
                    }
                    break;
                }
                await resizeMedia();
                break;
            }
        }

        async function resizeMedia() {
            const originalFileUuid = createUuid();
            const imageConvertSize = await getSize();
            for (const convertExtension of config.file.media.convert) {
                const fileNameRoot = type === "custom" ? name : type;
                for (const size of imageConvertSize) {
                    const fileName = `${fileNameRoot}_${size.name}`;
                    const pathAbsolute = makePathAbsolute(
                        path.join(
                            pathRelative,
                            `${fileName}.${convertExtension}`
                        ),
                        "media"
                    );
                    const bufferResize = await file.image.resize(
                        buffer,
                        extension,
                        convertExtension,
                        size.width
                    );
                    await file.system.writeFile(bufferResize, pathAbsolute);
                    const stat = await fs.stat(pathAbsolute);
                    const { width, height } =
                        await file.image.getDimensions(bufferResize);
                    await writeToDatabase({
                        name: fileName,
                        extension: convertExtension,
                        path: pathRelative,
                        stat,
                        resize: "version",
                        width,
                        height
                    });
                }
                const pathAbsolute = makePathAbsolute(
                    path.join(
                        pathRelative,
                        `${fileNameRoot}.${convertExtension}`
                    ),
                    "media"
                );
                const bufferConvert = await file.image.convert(
                    buffer,
                    extension,
                    convertExtension
                );
                await file.system.writeFile(bufferConvert, pathAbsolute);
                const stat = await fs.stat(pathAbsolute);
                const isOriginal = convertExtension === "png";
                await writeToDatabase({
                    uuid: isOriginal ? originalFileUuid : undefined,
                    name: fileNameRoot,
                    extension: convertExtension,
                    path: pathRelative,
                    stat,
                    resize: isOriginal ? "original" : "version"
                });
            }
            uuidCreated.push(originalFileUuid);
            await database.resource_has_resource.all.update(
                "file",
                originalFileUuid,
                "version",
                uuidCreated.map(function (item) {
                    return {
                        target_resource_uuid: item,
                        target_resource: "file"
                    };
                })
            );
        }

        /**
         *
         * @param {object} fileData
         * @returns {Promise<void>}
         */
        async function writeToDatabase(fileData) {
            const { uuid, name, extension, path, stat, resize, height, width } =
                fileData;
            const fileExisting =
                await database.file.data.getByNameExtensionAndPath(
                    name,
                    extension,
                    path
                );
            if (fileExisting) {
                const fileDataReplacement = {
                    uuid: fileExisting.uuid,
                    name,
                    display_name: fileExisting.display_name,
                    description: fileExisting.description,
                    size: stat.size,
                    config: fileExisting.config,
                    active: fileExisting.active,
                    updated_by: created_by
                };
                await database.file.data.replace(fileDataReplacement);
                uuidUpdated.push(fileExisting.uuid);
                return;
            }
            /** @type {object | null} */
            let config = {};
            const insertUuid = uuid ?? createUuid();
            switch (resize) {
                case undefined:
                    config = null;
                    break;
                case "original":
                    config.original = true;
                    break;
                case "version":
                    config.hidden = true;
                    config.width = width;
                    config.height = height;
                    uuidCreated.push(insertUuid);
                    break;
            }
            await database.file.data.create({
                uuid: insertUuid,
                name,
                kind: "media",
                type: "file",
                path,
                size: stat.size,
                extension,
                config,
                created_at: stat.ctime,
                created_by
            });
        }

        // allow control over caching
        if (
            !options ||
            options.rebuild_cache === undefined ||
            options.rebuild_cache === true
        ) {
            if (uuidCreated.length > 0) {
                for (const uuid of uuidCreated) {
                    await addResource("file", uuid);
                }
            }
            if (uuidUpdated.length > 0) {
                for (const uuid of uuidUpdated) {
                    await updateResource("file", uuid);
                }
            }
            await core.cache.session.rebuild();
            initializeMediaCache();
            rebuildAliasMap();
        }
        return true;
    } catch (error) {
        throw error;
    }
}
