import type { File, FileRecurred, HTTPRequest, HTTPResponse } from "@types";

import express, { type NextFunction } from "express";
import path from "path";
const router = express.Router();

import database from "@src/scripts/database/index.js";
import shared from "@src/scripts/shared/index.js";
import hook from "@src/scripts/hook/index.js";
import { Status } from "@src/scripts/shared/status.js";

/**
 * the directory tree a `file` share shows, at the directory the request asks for, with every path
 * made relative to the shared directory
 */
async function getFileTree(resourceUuid: string, pathRequest: string | null): Promise<FileRecurred> {
    const resourceData = await database.file.data.get(resourceUuid);
    if (!resourceData) {
        throw "file data not found";
    }
    let resourceDataPathTree;
    // the shared directory - a requested path stays within it, `..` included
    const pathShared = path.posix.join(resourceData.path, resourceData.name);
    if (pathRequest !== null && pathRequest !== "/") {
        const pathRequested = path.posix.join(pathShared, pathRequest);
        if (!pathRequested.startsWith(`${pathShared}/`)) {
            throw "the path leaves the shared directory";
        }
        const fileName = path.posix.basename(pathRequested);
        const filePathRequest = path.posix.dirname(pathRequested);
        const fileRequestData = await database.file.data.getByNameAndPath(
            fileName,
            filePathRequest
        );
        if (!fileRequestData) {
            throw "file data not found";
        }
        resourceDataPathTree = await database.file.all.getRecurring(
            fileRequestData.uuid
        );
    } else {
        resourceDataPathTree = await database.file.all.getRecurring(resourceUuid);
    }
    if (!resourceDataPathTree) {
        throw "resource data path tree not found";
    }
    resourceDataPathTree.content?.forEach(function (item) {
        makePathRelative(item);
        function makePathRelative(fileItem: File) {
            if (!resourceData) {
                throw "file data not found";
            }
            if (fileItem.path.startsWith(pathShared)) {
                fileItem.path = fileItem.path.slice(pathShared.length);
            }
            if ("content" in fileItem && Array.isArray(fileItem.content)) {
                fileItem.content.forEach(function (contentItem) {
                    makePathRelative(contentItem);
                });
            }
        }
    });
    return resourceDataPathTree;
}

/**
 * opens a share link
 * usage:
 * https://[domain]/share?token=token
 * https://[domain]/share?token=token&path=/sub/directory (a `file` share)
 */
router.get("/", async (
    req: HTTPRequest<{}, {}, {}, { token?: string; path?: string }>,
    res: HTTPResponse,
    next: NextFunction
) => {
    const token = req.query.token;
    if (!token) {
        return next();
    }
    try {
        const { share, data } = await hook["share/resolve"](token);
        const pathRequest = req.query.path ?? null;
        req.share = {
            share,
            data,
            file_tree: share.resource === "file"
                ? await getFileTree(share.resource_uuid, pathRequest)
                : null,
            path: pathRequest
        };
    } catch (error) {
        req.share = {
            error: error instanceof Status
                ? error
                : new shared.status.Status(404, null, typeof error === "string" ? error : null)
        };
    }
    next();
});

export default router;
