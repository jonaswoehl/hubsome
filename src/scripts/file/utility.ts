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

export function getResourceDataFromPath(path: string): {
    resource: string;
    uuid: string;
    media_type: MediaType;
} {
    const [prefix, resource, uuid, media_type] = path.split("/");
    if (!resource) {
        throw "can not determine resource";
    }
    if (!uuid) {
        throw "can not determine uuid";
    }
    if (!media_type) {
        throw "can not determine media type";
    }
    return {
        resource,
        uuid,
        media_type
    };
}
