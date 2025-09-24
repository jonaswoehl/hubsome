import type {
    File,
    FileMedia,
    FileRaw,
    ResourceIdentifier,
    ResourceUUID
} from "@types";

import { promises as fs, createWriteStream } from "fs";
import path from "path";
import { Stream } from "stream";

import * as config from "@src/config.js";
import database from "@src/scripts/database/index.js";
import shared from "@src/scripts/shared/index.js";
import file from "@src/scripts/file/index.js";
import type { FormatEnum } from "sharp";

const filePathName = path.join(
    config.app.root,
    config.app.file.path,
    config.app.file.directory
);
const mediaPathName = path.join(
    config.app.root,
    config.app.media.path,
    config.app.media.directory
);
const themePathName = path.join(
    config.app.root,
    config.app.theme.path,
    config.app.theme.directory
);

type ThumbnailFormatSupported = "jpg" | "jpeg" | "png" | "gif" | "tiff" | "pdf";

// define the file types of the uploaded file that thumbnails can be generated for
const thumbnailSupportedExtensions: ThumbnailFormatSupported[] = [
    "jpg",
    "jpeg",
    "png",
    "gif",
    "tiff",
    "pdf"
];
const thumbnailFormat = ["png", "webp"];

export async function create(
    name: string,
    kind: File["kind"],
    type: File["type"],
    relativePath: string,
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    userUuid: File["created_by"]
): Promise<void> {
    let stat;
    let targetPath;
    let mediaPathRelative;
    switch (kind) {
        case "file":
            if (type == "directory") {
                mediaPathRelative = relativePath;
                targetPath = path.join(filePathName, mediaPathRelative, name);
            }
            break;
        case "media":
            if (type == "directory") {
                mediaPathRelative =
                    file.utility.createMediaPathRelative(
                        resource,
                        resourceUuid,
                        "custom"
                    ) + (relativePath !== "/" ? relativePath : "");
                targetPath = path.join(mediaPathName, mediaPathRelative, name);
            }
            break;
        default:
            throw `invalid kind ${kind}`;
    }
    if (!mediaPathRelative) {
        throw "could not construct relative media path";
    }
    if (!targetPath) {
        throw "could no construct target path";
    }
    try {
        await fs.access(targetPath);
        throw "already exists";
    } catch (error) {
        await fs.mkdir(targetPath, { recursive: true });
    }
    stat = await fs.stat(targetPath);
    await database.file.data.create({
        name,
        kind,
        type,
        path: mediaPathRelative,
        size: stat.size,
        active: true,
        created_by: userUuid
    });
}

export async function move(
    itemUuid: ResourceUUID,
    targetUuid: ResourceUUID
): Promise<void> {
    const itemData = await database.file.data.get(itemUuid);
    if (!itemData) {
        throw `file to move with uuid ${itemUuid} not found`;
    }
    const targetData = await database.file.data.get(targetUuid);
    if (!targetData) {
        throw `target file with uuid ${targetUuid} not found`;
    }

    let pathNew;
    let fileNameOld;
    let fileNameNew;
    // construct the path
    if (targetData.path == "/" && itemData.path == "/") {
        // moving files that are both located in the root directory
        pathNew = targetData.path + targetData.name;
        fileNameOld = itemData.path + itemData.name;
        fileNameNew = `${pathNew}/${itemData.name}`;
    } else if (targetData.path == "/") {
        // moving files to the root directory that are in nested directories
        pathNew = targetData.path + targetData.name;
        fileNameOld = `${itemData.path}/${itemData.name}`;
        fileNameNew = `${pathNew}/${itemData.name}`;
    } else {
        pathNew = `${targetData.path}/${targetData.name}`;
        fileNameOld = `${itemData.path}/${itemData.name}`;
        fileNameNew = `${pathNew}/${itemData.name}`;
    }
    if (itemData.type == "file") {
        fileNameOld += itemData.extension;
        fileNameNew += itemData.extension;
    }
    // absolute path
    await fs.rename(
        file.utility.makePathAbsolute(fileNameOld, "file"),
        file.utility.makePathAbsolute(fileNameNew, "file")
    );
    await database.file.data.updatePath(itemUuid, pathNew);
}

export async function read(fileUuid: ResourceUUID): Promise<{
    buffer: Buffer;
    name: string;
    extension: string | null;
}> {
    const fileData = await database.file.data.get(fileUuid);
    if (!fileData) {
        throw `file with uuid ${fileUuid} not found`;
    }
    const pathRelative = file.utility.createPathRelative(fileData);
    const buffer = await fs.readFile(
        file.utility.makePathAbsolute(pathRelative, fileData.kind)
    );
    return {
        buffer: buffer,
        name: fileData.name,
        extension: fileData.extension ?? null
    };
}

export async function remove(fileUuid: ResourceUUID): Promise<void> {
    const fileData = await database.file.data.get(fileUuid);
    if (!fileData) {
        throw `file with uuid ${fileUuid} not found`;
    }
    await database.file.shared.extend(fileData);
    // evaluate wether there are versions linked to the file that need to be removed, too
    if (fileData.version) {
        for (const item of fileData.version) {
            await removeFileItem(item);
        }
        return;
    }
    await removeFileItem(fileData);
    // shared function that removes a file from the disk and from the database
    async function removeFileItem(fileData: File | FileRaw) {
        const pathRelative = file.utility.createPathRelative(fileData);
        switch (fileData.type) {
            case "file":
                await fs.rm(
                    file.utility.makePathAbsolute(pathRelative, fileData.kind)
                );
                break;
            case "directory":
                await fs.rm(
                    file.utility.makePathAbsolute(pathRelative, fileData.kind),
                    {
                        recursive: true
                    }
                );
                break;
        }
        await database.file.data.remove(fileData.uuid);
    }
}

export async function rename(
    fileData: File | FileRaw,
    nameNew: string
): Promise<void> {
    if (fileData.name === nameNew) {
        return;
    }
    let fileNameOld;
    let fileNameNew;
    switch (fileData.path) {
        case "/":
            fileNameOld = fileData.path + fileData.name;
            fileNameNew = fileData.path + nameNew;
            break;
        default:
            fileNameOld = `${fileData.path}/${fileData.name}`;
            fileNameNew = `${fileData.path}/${nameNew}`;
            break;
    }
    switch (fileData.type) {
        case "file":
            fileNameOld = `${fileNameOld}.${fileData.extension}`;
            fileNameNew = `${fileNameNew}.${fileData.extension}`;
            break;
    }
    await fs.rename(
        file.utility.makePathAbsolute(fileNameOld, "file"),
        file.utility.makePathAbsolute(fileNameNew, "file")
    );
}

/**
 * returns the uuids of the generated thumbnail files
 */
export async function generateThumbnail(
    buffer: Buffer,
    fileData: File | FileRaw
): Promise<ResourceUUID[] | null> {
    if (fileData.type !== "file") {
        throw `file must be of type "file"`;
    }
    function thumbnailSupported(thumbnailExtension: ThumbnailFormatSupported) {
        if (!fileData.extension) {
            throw "can not detect file type";
        }
        // make sure that all cases are processed, e.g. .JPG instead of .jpg
        return fileData.extension.toLowerCase() == thumbnailExtension;
    }

    // check if a thumbnail can be generated
    if (!thumbnailSupportedExtensions.some(thumbnailSupported)) {
        throw `can not generate thumbnail for format ${fileData.extension}; supported extensions are ${thumbnailSupportedExtensions.join(", ")}`;
    }

    // check if there is already an entry matching the name and relative path
    const createdFile = await database.file.data.getByNameExtensionAndPath(
        fileData.name,
        fileData.extension,
        fileData.path
    );
    if (!createdFile) {
        throw "can not find original file to create thumbnail for";
    }
    // get the relative path in the media directory for the file to be uploaded
    const mediaPathRelative = file.utility.createMediaPathRelative(
        "file",
        createdFile.uuid,
        "thumbnail"
    );
    const imageSize = await database.setting.core.image.getSize();
    let index = 0;
    const thumbnailUuid = [];
    for (const imageSizeItem of imageSize) {
        let fileName = "thumbnail";
        if (!imageSizeItem.width) {
            throw "no width found";
        }
        let width = 250;
        if (index < imageSize.length) {
            fileName += "_" + imageSizeItem.name;
            width = imageSizeItem.width;
        }
        for (const thumbnailFormatItem of thumbnailFormat) {
            if (!fileData.extension) {
                throw "can not determine file extension";
            }
            const thumbnailBuffer = await file.image.resize(
                buffer,
                fileData.extension as keyof FormatEnum,
                thumbnailFormatItem as keyof FormatEnum,
                width
            );
            const thumbnailPath = file.utility.makePathAbsolute(
                path.join(
                    mediaPathRelative,
                    fileName + "." + thumbnailFormatItem
                ),
                "media"
            );
            await writeFile(thumbnailBuffer, thumbnailPath);
            const stat = await fs.stat(thumbnailPath);
            const uuid = shared.uuid.create();
            await database.file.data.create({
                uuid,
                name: fileName,
                kind: "media",
                type: "file",
                path: mediaPathRelative,
                extension: thumbnailFormatItem,
                size: stat.size,
                active: true,
                created_at: new Date(),
                created_by: "core"
            });
            thumbnailUuid.push(uuid);
        }
        index++;
    }
    return thumbnailUuid.length > 0 ? thumbnailUuid : null;
}

export async function createDirectory(directoryPath: string): Promise<void> {
    try {
        await fs.access(directoryPath);
        throw "directory already exists";
    } catch (error) {
        console.log(error);
    }
    await fs.mkdir(directoryPath, { recursive: true });
}

export function writeFile(buffer: Buffer, targetPath: string): Promise<void> {
    return new Promise(async function (resolve, reject) {
        // get the target directory
        const targetDirectory = path.dirname(targetPath);
        // check if it already exists
        try {
            await fs.access(targetDirectory);
        } catch (error) {
            await fs.mkdir(targetDirectory, { recursive: true });
        }
        const writestream = createWriteStream(targetPath);
        if (buffer instanceof Stream.Readable) {
            buffer.pipe(writestream);
        } else {
            writestream.write(buffer);
            writestream.end();
        }
        writestream.on("finish", function () {
            resolve();
        });
        writestream.on("error", function (error) {
            throw error;
        });
    });
}
