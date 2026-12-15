import type {
    File,
    FileRaw,
    MediaType,
    ResourceIdentifier,
    ResourceUUID
} from "@types";

import fs from "fs";
import path from "path";

import * as config from "@src/config.js";

/**
 * constructs the relative media path by the given resource and media information
 */
export function createMediaPathRelative(
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    mediaType: MediaType
): string {
    return "/" + path.join(resource, resourceUuid, mediaType);
}

/**
 * constructs the relative media path (the path relative to the media directory set in the app config) for a given file object
 */
export function createPathRelative(fileData: File | FileRaw): string {
    let pathRelative;
    switch (fileData.path) {
        case "/":
            pathRelative = fileData.path + fileData.name;
            break;
        default:
            pathRelative = fileData.path + "/" + fileData.name;
            break;
    }
    switch (fileData.type) {
        case "file":
            pathRelative = `${pathRelative}.${fileData.extension}`;
            break;
    }
    return pathRelative;
}

type PathTree = {
    type: File["type"];
    extension: File["extension"] | null;
    path: string;
    name: string;
    information: {
        size: number;
        created_at: Date;
        updated_at: Date;
    };
    content: PathTree[] | null;
};

/**
 * create an overview of all items (files and directorys) of a given path
 */
export function createPathTree(pathName: string): PathTree {
    const stat = fs.statSync(pathName);
    let relativePathName = "/";
    const filePathName = path.join(
        config.app.root,
        config.app.file.path,
        config.app.file.directory
    );
    // cut the root path from the path name so only the relative path is resolved
    if (pathName !== filePathName) {
        relativePathName = pathName.replace(filePathName, "");
    }
    const shared = {
        path: path.dirname(relativePathName),
        name: path.basename(pathName),
        information: {
            size: stat.size,
            created_at: stat.birthtime,
            updated_at: stat.mtime
        }
    };
    // evaluate if the path is a directory
    if (stat.isDirectory()) {
        return {
            type: "directory",
            extension: null,
            content: fs.readdirSync(pathName).map(function (subpathName) {
                return createPathTree(path.join(pathName, subpathName));
            }),
            ...shared
        };
    } else {
        return {
            type: "file",
            extension: path.extname(pathName),
            content: null,
            ...shared
        };
    }
}

/**
 * throws unless the name of a file or directory is one plain name - no path, no `..` - and its extension letters and
 * digits only, so neither moves it to another directory
 */
export function assertFileName(name: unknown, extension?: unknown): void {
    if (typeof name !== "string" || !name.trim() || /[\\/\0]/.test(name) || name === "." || name === "..") {
        throw `invalid file name ${String(name)}`;
    }
    if (extension !== undefined && extension !== null && (typeof extension !== "string" || !/^[a-z0-9]{1,16}$/i.test(extension))) {
        throw `invalid file extension ${String(extension)}`;
    }
}

/**
 * convert a relative file path into an absolute one, e.g. for fs operations - within the directory of its group:
 * a path that leaves it (`..`, e.g. in the name of an upload) is refused, so no file outside of it is written,
 * moved or deleted
 */
export function makePathAbsolute(
    pathRelative: string,
    resourceGroup: "asset" | "file" | "media" | "theme" | "backup"
): string {
    const directory = {
        asset: config.app.asset,
        // files of type "file" (user managable in the backend)
        file: config.app.file,
        // files of type "media" (not user managable in the backend)
        media: config.app.media,
        theme: config.app.theme,
        backup: config.app.backup
    }[resourceGroup];
    const base = path.resolve(config.app.root, directory.path ?? "", directory.directory);
    const pathAbsolute = path.resolve(base, `.${path.sep}${pathRelative}`);
    if (pathAbsolute !== base && !pathAbsolute.startsWith(base + path.sep)) {
        throw `the path ${pathRelative} leaves the directory of ${resourceGroup}`;
    }
    return pathAbsolute;
}

/**
 * the parts of a media path - `/<resource>/<uuid>/<media type>[/<path>]`, e.g. `/recipe/<uuid>/avatar` or
 * `/page/<uuid>/custom/screenshot`. null when the path is no media path of a resource item (one of its parts is missing)
 */
export function parseMediaPath(pathRelative: string): {
    resource: ResourceIdentifier;
    uuid: ResourceUUID;
    media_type: MediaType;
    path: string | null;
} | null {
    const [prefix, resource, uuid, mediaType, ...rest] = pathRelative.split("/");
    if (prefix !== "" || !resource || !uuid || !mediaType) {
        return null;
    }
    return {
        resource,
        uuid,
        media_type: mediaType,
        path: rest.length > 0 ? rest.join("/") : null
    };
}

/**
 * the parts of a media path, see `parseMediaPath` - throws when the path is no media path
 */
export function getResourceDataFromPath(pathRelative: string): {
    resource: string;
    uuid: string;
    media_type: MediaType;
} {
    const parsed = parseMediaPath(pathRelative);
    if (!parsed) {
        throw `can not determine resource, uuid and media type of ${pathRelative}`;
    }
    return {
        resource: parsed.resource,
        uuid: parsed.uuid,
        media_type: parsed.media_type
    };
}

/**
 * a media path moved to another resource, e.g. when the code of a custom resource changes - the rest stays
 */
export function replaceMediaPathResource(pathRelative: string, resource: ResourceIdentifier): string {
    return pathRelative.replace(/(?<=^\/)[^/]*/, resource);
}

/**
 * the name of a media file: the name of the image (its type, or the name a caller gave it) and, for a resized
 * version, the size after an underscore - `avatar` is the original, `avatar_m` its version in size m
 */
export function createMediaName(name: string, size?: string | null): string {
    return size ? `${name}_${size}` : name;
}

/**
 * the parts of the name of a media file, see `createMediaName` - size null for an original. the size is the part
 * after the last underscore, and only when it is one of `sizeAll` (the names of the image sizes of the settings): a
 * name of its own may hold underscores as well - `team_photo` is an original, `team_photo_m` its version in size m.
 * without `sizeAll`, every part after the last underscore counts as a size
 */
export function parseMediaName(fileName: string, sizeAll?: readonly string[] | null): { name: string; size: string | null } {
    const index = fileName.lastIndexOf("_");
    if (index <= 0) {
        return { name: fileName, size: null };
    }
    const size = fileName.slice(index + 1);
    if (!size || (sizeAll && !sizeAll.includes(size))) {
        return { name: fileName, size: null };
    }
    return { name: fileName.slice(0, index), size };
}

/**
 * the names of the image sizes of the settings (`core.image.size`) - for `parseMediaName`
 */
export function getMediaSizeName(setting: { core?: { image?: { size?: { name: string }[] } } } | null | undefined): string[] {
    return setting?.core?.image?.size?.map((item) => item.name) ?? [];
}

/**
 * the path a media file is served at, below the root url - `/media/<resource>/<uuid>/<type>/<name>.<extension>`
 */
export function createMediaUrlPath(fileData: Pick<File, "path" | "name" | "extension">): string {
    return `/media${fileData.path}/${fileData.name}.${fileData.extension}`;
}
