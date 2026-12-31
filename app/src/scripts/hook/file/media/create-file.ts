import type { EventOption, File, FileMedia, ResourceUUID } from "@src/types/index.js";
import type { FormatEnum } from "sharp";
import type { Stats } from "fs";

import path from "path";
import fs from "fs/promises";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import file from "@src/scripts/file/index.js";
import shared from "@src/scripts/shared/index.js";
import { isMediaTypeCore, isMediaTypeReserved, mediaTypeValid } from "@src/scripts/file/media-type.js";
import { rebuildAliasMap } from "@src/routes/frontend/site.js";
import * as config from "@src/config.js";

import { recordEvent } from "../../event/shared.js";
import { iconSize } from "@src/routes/functional/pwa.js";

export default async function (
    buffer: Buffer,
    mediaData: FileMedia,
    options?: {
        skip_type_check?: boolean;
        rebuild_cache?: boolean;
        source?: string;
        /** recorded as `media/create` of the resource the media belongs to */
        event?: EventOption;
    }
): Promise<void> {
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

    // a name of the upload - the others (favicon, banner, the type, the sizes) are the instance's own
    if (name) {
        file.utility.assertFileName(name, extension);
    } else if (extension) {
        file.utility.assertFileName("x", extension);
    }
    if (!options?.skip_type_check) {
        if (
            !mediaTypeValid.some(function (item) {
                return item === type;
            })
        ) {
            throw `media type ${type} is invalid`;
        }
    }

    // a field from before its id was checked, or an item named with the media of the website - it would replace that one
    if ((options?.source === "field" && isMediaTypeReserved(type)) || (resource && uuid && isMediaTypeCore(type))) {
        throw `an item can not have a media of the type ${type} - it is reserved, a field of this id has to be renamed`;
    }

    const uuidCreated: ResourceUUID[] = [];
    const uuidUpdated: ResourceUUID[] = [];
    const mediaRootPath = file.utility.createMediaPathRelative(
        resource ?? "",
        uuid ?? "",
        type
    );
    let pathRelative = filePath && new RegExp("^" + mediaRootPath, "i").test(filePath)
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
            // pwa icons
            sizeFavicon.push({
                dimension: 180,
                name: "apple"
            })
            for (const size of iconSize) {
                sizeFavicon.push({
                    dimension:size,
                    name: size.toString()
                })
            }
            for (const { dimension, name } of sizeFavicon) {
                const bufferFavicon = await file.image.createFavicon(
                    buffer,
                    dimension
                );
                const fileName = `favicon${name !== "original" ? `_${name}` : ""}`;
                const pathRelative = "/core/favicon";
                const pathAbsolute = file.utility.makePathAbsolute(
                    `${pathRelative}/${fileName}.png`,
                    "media"
                );
                await file.system.writeFile(bufferFavicon, pathAbsolute);
                const { width, height } =
                    await file.image.getDimensions(bufferFavicon);
                if (!width || !height) {
                    throw "can not determine image dimensions";
                }
                const stat = await fs.stat(pathAbsolute);
                const written = await writeToDatabase({
                    name: fileName,
                    extension: "png",
                    path: pathRelative,
                    stat,
                    width,
                    height
                });
                if (written.created) {
                    uuidCreated.push(written.uuid);
                }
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
            if (!name) {
                throw "no file name provided";
            }
            const pathAbsolute = file.utility.makePathAbsolute(
                path.join(pathRelative, `${name}.${extension}`),
                "media"
            );
            await file.system.writeFile(buffer, pathAbsolute);
            const stat = await fs.stat(pathAbsolute);
            const written = await writeToDatabase({
                name,
                extension,
                path: pathRelative,
                stat
            });
            if (written.created) {
                uuidCreated.push(written.uuid);
            }
            break;
        }
        default: {
            if (options?.source === "field") {
                if (resize) {
                    await resizeMedia();
                    break;
                }
                const pathAbsolute = file.utility.makePathAbsolute(
                    path.join(pathRelative, `${type}.${extension}`),
                    "media"
                );
                await file.system.writeFile(buffer, pathAbsolute);
                const stat = await fs.stat(pathAbsolute);
                const written = await writeToDatabase({
                    name: type,
                    extension,
                    path: pathRelative,
                    stat
                });
                if (written.created) {
                    uuidCreated.push(written.uuid);
                }
                break;
            }
            await resizeMedia();
            break;
        }
    }

    async function resizeMedia() {
        // the original and its versions - of an existing media they keep their uuid, its files are replaced
        let originalFileUuid: ResourceUUID | null = null;
        const versionUuid: ResourceUUID[] = [];
        const imageConvertSize = await database.setting.core.image.getSize();
        for (const convertExtension of config.file.media.convert) {
            // a custom media is named by the caller, the others by their type - unless they are named
            // as well, like the images of a `multi_media` field, several of which share a type
            const fileNameRoot = type === "custom" ? name : (name ?? type);
            if (!fileNameRoot) {
                throw "can not find file root name";
            }
            for (const size of imageConvertSize) {
                const fileName = file.utility.createMediaName(fileNameRoot, size.name);
                const pathAbsolute = file.utility.makePathAbsolute(
                    path.join(pathRelative, `${fileName}.${convertExtension}`),
                    "media"
                );
                if (!size.width) {
                    throw "can not find with definition";
                }
                const bufferResize = await file.image.resize(
                    buffer,
                    extension as keyof FormatEnum,
                    convertExtension,
                    size.width
                );
                await file.system.writeFile(bufferResize, pathAbsolute);
                const stat = await fs.stat(pathAbsolute);
                const { width, height } =
                    await file.image.getDimensions(bufferResize);
                if (!width || !height) {
                    throw "can not determine image dimensions";
                }
                const written = await writeToDatabase({
                    name: fileName,
                    extension: convertExtension,
                    path: pathRelative,
                    stat,
                    resize: "version",
                    width,
                    height
                });
                versionUuid.push(written.uuid);
            }
            const pathAbsolute = file.utility.makePathAbsolute(
                path.join(pathRelative, `${fileNameRoot}.${convertExtension}`),
                "media"
            );
            const bufferConvert = await file.image.convert(
                buffer,
                extension as keyof FormatEnum,
                convertExtension
            );
            await file.system.writeFile(bufferConvert, pathAbsolute);
            const stat = await fs.stat(pathAbsolute);
            const isOriginal = convertExtension === "png";
            const written = await writeToDatabase({
                name: fileNameRoot,
                extension: convertExtension,
                path: pathRelative,
                stat,
                resize: isOriginal ? "original" : "version"
            });
            if (isOriginal) {
                originalFileUuid = written.uuid;
                if (written.created) {
                    uuidCreated.push(written.uuid);
                }
            } else {
                versionUuid.push(written.uuid);
            }
        }
        if (!originalFileUuid) {
            throw "can not find the original of the media";
        }
        await database.resource_has_resource.all.update(
            "file",
            originalFileUuid,
            "version",
            versionUuid.map(function (item) {
                return {
                    target_resource_uuid: item,
                    target_resource: "file",
                    config: null
                };
            })
        );
    }

    /** the uuid of the file - `created` when it is new, not when an existing one (same name, extension and path) was replaced */
    async function writeToDatabase(fileData: {
        name: File["name"];
        extension: File["extension"];
        path: File["path"];
        stat: Stats;
        resize?: "original" | "version";
        height?: number;
        width?: number;
    }): Promise<{ uuid: ResourceUUID; created: boolean }> {
        const { name, extension, path, stat, resize, height, width } =
            fileData;
        const fileExisting = await database.file.data.getByNameExtensionAndPath(
            name,
            extension,
            path
        );
        if (fileExisting) {
            // a version made of another image may have other dimensions
            const configExisting = fileExisting.config;
            const fileDataReplacement = {
                uuid: fileExisting.uuid,
                name,
                display_name: fileExisting.display_name,
                description: fileExisting.description,
                size: stat.size,
                config: configExisting && (width || height)
                    ? { ...configExisting, ...(width ? { width } : {}), ...(height ? { height } : {}) }
                    : configExisting,
                published: fileExisting.published,
                updated_by: created_by
            };
            await database.file.data.replace(fileDataReplacement);
            uuidUpdated.push(fileExisting.uuid);
            return { uuid: fileExisting.uuid, created: false };
        }
        let config: File["config"] | null = null;
        const insertUuid = shared.uuid.create();
        switch (resize) {
            case "original":
                config = {
                    original: true
                };
                break;
            case "version":
                config = {
                    hidden: true
                };
                if (width) {
                    config.width = width
                }
                if (height) {
                    config.height = height
                }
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
            config: config ?? undefined,
            created_at: stat.ctime,
            created_by
        });
        return { uuid: insertUuid, created: true };
    }

    // allow control over caching
    if (
        !options ||
        options.rebuild_cache === undefined ||
        options.rebuild_cache === true
    ) {
        if (uuidCreated.length > 0) {
            for (const uuid of uuidCreated) {
                await core.cache.core.addResource("file", uuid);
            }
        }
        if (uuidUpdated.length > 0) {
            for (const uuid of uuidUpdated) {
                await core.cache.core.updateResource("file", uuid);
            }
        }
        await core.cache.session.rebuild();
        core.cache.media.initializeCache();
        rebuildAliasMap();
    }

    // the media of a field is part of the dataset it belongs to, whose update is recorded instead -
    // and the files of the file browser and the core media (favicon, banner) belong to no resource
    if (resource && uuid && resource !== "file" && options?.source !== "field") {
        await recordEvent({
            resource,
            resource_uuid: uuid,
            event: "media/create",
            created_by: created_by ?? null,
            data: { type }
        }, options?.event);
    }
}
