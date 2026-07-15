import type { HTTPRequest, HTTPResponse, File, HelperOptions } from "@types";

import express from "express";
import fs from "fs";
import path from "path";
const router = express.Router();

import database from "@src/scripts/database/index.js";
import shared from "@src/scripts/shared/index.js";
import core from "@src/scripts/core/index.js";

router.get("/:token", async function (req: HTTPRequest<{ token: string }, {}, {}, { path?: string }>, res: HTTPResponse) {
    const themeActive = core.cache.theme.get("data");
    if (!themeActive) {
        throw "no active theme found";
    }
    const themeViewsDirectory = path.join(
        themeActive.file.path_absolute,
        "views"
    );
    try {
        // request data
        const token = req.params.token;
        const pathRequest = "path" in req.query ? req.query.path : null;
        // data from database
        const tokenData = await database.token.data.getByToken(token);
        if (tokenData == null) {
            throw new shared.status.Status(404);
        }
        const shareData = await database.share.data.get(
            tokenData.resource_uuid
        );
        if (shareData == null) {
            throw new shared.status.Status(404);
        }
        const resourceData = await database.file.data.get(
            shareData.resource_uuid
        );
        if (!resourceData) {
            throw "file data not found";
        }
        let resourceDataPathTree;
        if (pathRequest !== null && pathRequest !== "/") {
            const fileName = pathRequest.split("/").pop();
            if (!fileName) {
                throw "unable to get file name"
            }
            const filePathRequest = path.join(
                resourceData.path,
                resourceData.name,
                pathRequest.replace(new RegExp("/" + fileName + "$", "g"), "")
            );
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
            resourceDataPathTree = await database.file.all.getRecurring(
                shareData.resource_uuid
            );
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
                const pathRelative = path.join(
                    resourceData.path,
                    resourceData.name
                );
                const regexPathRelative = new RegExp(`^${pathRelative}`, "gm");
                fileItem.path = fileItem.path.replace(regexPathRelative, "");
                if ("content" in fileItem && Array.isArray(fileItem.content)) {
                    fileItem.content.forEach(function (contentItem) {
                        makePathRelative(contentItem);
                    });
                }
            }
        });
        const context = Object.assign(
            {
                share: shareData,
                helpers: {
                    file: function (options: HelperOptions) {
                        let data;
                        if (options.data) {
                            data = core.engine.frontend.handlebars.createFrame(
                                options.data
                            );
                        }
                        data.request = {
                            path: pathRequest,
                            token: token
                        };
                        return options.fn(resourceDataPathTree, {
                            data: data
                        });
                    }
                }
            },
            res.locals
        );
        if (
            fs.existsSync(path.join(themeViewsDirectory, "share.hbs")) == true
        ) {
            res.render("share", context);
        } else {
            res.render("default", context);
        }
    } catch (error) {
        if (fs.existsSync(path.join(themeViewsDirectory, "error.hbs"))) {
            res.render("status", {
                error: error
            });
        } else {
            res.render("default", {
                content: error
            });
        }
    }
});

export default router;
