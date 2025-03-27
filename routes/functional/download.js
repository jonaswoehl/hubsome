// --------------------------------------------------
// required dependencies
// --------------------------------------------------
// built in modules
import express from "express";
const router = express.Router();
import { promises as fs } from "fs";
import path from "path";
// custom modules
import * as database from "../../scripts/database/index.js";
import * as shared from "../../scripts/shared/index.js";
import * as config from "../../config.js";
import * as file from "../../scripts/file/index.js";
import hook from "../../scripts/hook/index.js";
import { getResourceByKey } from "../../scripts/core/cache/core.js";

router.get("/:uuid", async function (req, res) {
    try {
        // get the data for the requested file from the database
        const fileData = await database.file.data.get(req.params.uuid);
        // evaluate wether a file was found for the uuid
        if (!fileData) {
            throw new shared.status.Status(404);
        }
        let pathAbsolute;
        let deleteAfterDownload = false;
        const passes = hook["policy/verify"](
            fileData,
            res.locals.session.issuer?.frontend,
            res.locals.session.issuer?.frontend?.resource
        );
        if (!passes) {
            throw new shared.status.Status(404, null, "policy not passed");
        }
        switch (fileData.kind) {
            case "file":
                switch (fileData.type) {
                    // requested file is of type "file"
                    case "file":
                        pathAbsolute = file.utility.makePathAbsolute(
                            path.join(
                                fileData.path,
                                `${fileData.name}.${fileData.extension}`
                            ),
                            "file"
                        );
                        break;
                    // requested file is of type "directory"
                    // creates an archive
                    case "directory":
                        pathAbsolute = path.join(
                            config.app.root,
                            `content/temporary/${fileData.name}.zip`
                        );
                        let zipBuffer = await file.archive.create(
                            [fileData.uuid],
                            "buffer"
                        );
                        await file.system.writeFile(zipBuffer, pathAbsolute);
                        deleteAfterDownload = true;
                        break;
                }
                break;
            case "backup":
                pathAbsolute = file.utility.makePathAbsolute(
                    path.join(
                        fileData.path,
                        `${fileData.name}.${fileData.extension}`
                    ),
                    "backup"
                );
                break;
            case "media":
                const { resource, uuid } = file.utility.getResourceDataFromPath(
                    fileData.path
                );
                const resourceData = getResourceByKey(resource, "uuid", uuid);
                const passes = hook["policy/verify"](
                    resourceData,
                    res.locals.session.issuer?.frontend,
                    res.locals.session.issuer?.frontend?.resource
                );
                if (!passes) {
                    throw new shared.status.Status(404);
                }
                pathAbsolute = file.utility.makePathAbsolute(
                    path.join(
                        fileData.path,
                        `${fileData.name}.${fileData.extension}`
                    ),
                    "media"
                );
                break;
            default:
                throw new shared.status.Status(
                    404,
                    null,
                    `invalid file kind ${fileData.kind} requested`
                );
        }
        if ("name" in req.query) {
            // set the custom filename provided via the url query inside the headers
            res.set(
                "Content-Disposition",
                `attachment;filename=${req.query.name}.${fileData.extension}`
            );
            res.sendFile(pathAbsolute, async function (error) {
                if (error) {
                    throw error;
                }
                if (deleteAfterDownload) {
                    await fs.rm(pathAbsolute);
                }
            });
            return;
        }
        res.download(pathAbsolute, async function (error) {
            if (error) {
                throw error;
            }
            if (deleteAfterDownload) {
                await fs.rm(pathAbsolute);
            }
        });
    } catch (error) {
        res.redirect("/error");
    }
});

export default router;
