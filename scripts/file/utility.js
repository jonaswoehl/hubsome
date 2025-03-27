import * as config from "../../config.js";
import fs from "fs";
import path from "path";

/**
 * constructs the relative media path by the given resource and media information
 * @param {import("@hubsome/types").Resource} resource
 * @param {import("@hubsome/types").ResourceUUID} resourceUuid
 * @param {import("@hubsome/types").MediaType} mediaType
 * @returns {string}
 */
function createMediaPathRelative(resource, resourceUuid, mediaType) {
    return "/" + path.join(resource, resourceUuid, mediaType);
}

/**
 * constructs the relative media path for a given file object
 * @param {import("@hubsome/types").File} fileData
 * @returns {string} the path relative to the media directory set in the app config
 */
function createPathRelative(fileData) {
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

/**
 * create an overview of all items (files and directorys) of a given path
 * @param {string} pathName
 * @returns {object}
 */
function createPathTree(pathName) {
    const stat = fs.statSync(pathName);
    const pathTree = {};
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
    // evaluate if the path is a directory
    if (stat.isDirectory()) {
        // information for directorys
        pathTree.type = "directory";
        pathTree.extension = null;
        pathTree.content = fs.readdirSync(pathName).map(function (subpathName) {
            return createPathTree(path.join(pathName, subpathName));
        });
    } else {
        // information for files
        pathTree.type = "file";
        pathTree.extension = path.extname(pathName);
    }
    // information for both file and directory
    pathTree.path = path.dirname(relativePathName);
    pathTree.name = path.basename(pathName);
    pathTree.information = {
        size: stat.size,
        created_at: stat.birthtime,
        updated_at: stat.mtime
    };
    return pathTree;
}

/**
 * convert a relative file path into an absolut one, e.g. for fs operations
 * @param {string} pathRelative
 * @param {"asset" | "file" | "media" | "theme" | "backup"} resourceGroup
 * @returns {string}
 */
function makePathAbsolute(pathRelative, resourceGroup) {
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
 *
 * @param {string} path
 * @returns {object}
 */
function getResourceDataFromPath(path) {
    const pathComponents = path.split("/");
    return {
        resource: pathComponents.at(1),
        uuid: pathComponents.at(2),
        media_type: pathComponents.at(3)
    };
}

export {
    createMediaPathRelative,
    createPathRelative,
    createPathTree,
    makePathAbsolute,
    getResourceDataFromPath
};
