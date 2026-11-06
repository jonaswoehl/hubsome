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
 * convert a relative file path into an absolut one, e.g. for fs operations
 */
export function makePathAbsolute(
    pathRelative: string,
    resourceGroup: "asset" | "file" | "media" | "theme" | "backup"
): string {
    switch (resourceGroup) {
        case "asset":
            return path.join(
                config.app.root,
                config.app.asset.path,
                config.app.asset.directory,
                pathRelative
            );
        case "file":
            // path is from a file of type "file" (user managable in the backend)
            return path.join(
                config.app.root,
                config.app.file.path,
                config.app.file.directory,
                pathRelative
            );
        case "media":
            // path is from a file of type "media" (not user managable in the backend)
            return path.join(
                config.app.root,
                config.app.media.path,
                config.app.media.directory,
                pathRelative
            );
        case "theme":
            return path.join(
                config.app.root,
                config.app.theme.path,
                config.app.theme.directory,
                pathRelative
            );
        case "backup":
            return path.join(
                config.app.root,
                config.app.backup.path,
                config.app.backup.directory,
                pathRelative
            );
    }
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
 * the parts of the name of a media file, see `createMediaName` - size null for an original
 */
export function parseMediaName(fileName: string): { name: string; size: string | null } {
    const [name = "", size] = fileName.split("_");
    return { name, size: size || null };
}

/**
 * the path a media file is served at, below the root url - `/media/<resource>/<uuid>/<type>/<name>.<extension>`
 */
export function createMediaUrlPath(fileData: Pick<File, "path" | "name" | "extension">): string {
    return `/media${fileData.path}/${fileData.name}.${fileData.extension}`;
}
