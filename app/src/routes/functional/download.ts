import type { FileRaw, HTTPRequest, HTTPResponse, ResourceBase } from "@types";

import express from "express";
const router = express.Router();
import fs from "fs/promises";
import path from "path";

import database from "@src/scripts/database/index.js";
import shared from "@src/scripts/shared/index.js";
import * as config from "@src/config.js";
import file from "@src/scripts/file/index.js";
import hook from "@src/scripts/hook/index.js";
import { getResourceByKey } from "@src/scripts/core/cache/core.js";

router.get("/:uuid", async function (req: HTTPRequest<{ uuid: string }>, res: HTTPResponse) {
    try {
        // get the data for the requested file from the database
        const fileData = await database.file.data.get(req.params.uuid);
        // evaluate wether a file was found for the uuid
        if (!fileData) {
            throw new shared.status.Status(404);
        }
        const fileDataExtended = await database.file.shared.extend(fileData);
        let pathAbsolute: string;
        let deleteAfterDownload = false;
        if (!res.locals.session.issuer?.frontend?.uuid) {
            throw "can not determine session issuer";
        }
        const passes = hook["policy/verify"](
            fileDataExtended,
            res.locals.session.issuer?.frontend,
            res.locals.session.issuer?.frontend?.resource
        );
        if (!passes) {
            throw new shared.status.Status(404, null, "policy not passed");
        }
        switch (fileDataExtended.kind) {
            case "file":
                switch (fileDataExtended.type) {
                    // requested file is of type "file"
                    case "file":
                        pathAbsolute = file.utility.makePathAbsolute(
                            path.join(
                                fileDataExtended.path,
                                `${fileDataExtended.name}.${fileDataExtended.extension}`
                            ),
                            "file"
                        );
                        break;
                    // requested file is of type "directory"
                    // creates an archive
                    case "directory": {
                        // the archive holds every file within - each one has to pass its own policy as well
                        const tree = await database.file.all.getRecurring(fileData.uuid);
                        const queue = [...((tree?.content as FileRaw[] | null | undefined) ?? [])];
                        while (queue.length > 0) {
                            const item = queue.shift() as FileRaw & { content?: FileRaw[] | null };
                            const itemExtended = await database.file.shared.extend({ ...item });
                            if (!hook["policy/verify"](
                                itemExtended,
                                res.locals.session.issuer?.frontend,
                                res.locals.session.issuer?.frontend?.resource
                            )) {
                                throw new shared.status.Status(404, null, "policy not passed");
                            }
                            queue.push(...(item.content ?? []));
                        }
                        pathAbsolute = path.join(
                            config.app.temporary.path_absolute,
                            `${fileData.name}.zip`
                        );
                        let zipBuffer = await file.archive.create(
                            [fileData.uuid],
                            "buffer"
                        );
                        await file.system.writeFile(zipBuffer, pathAbsolute);
                        deleteAfterDownload = true;
                        break;
                    }
                }
                break;
            case "backup":
                if (!req.session.signin?.backend || !req.session.user) {
                    throw new shared.status.Status(404);
                }
                pathAbsolute = file.utility.makePathAbsolute(
                    path.join(
                        fileDataExtended.path,
                        `${fileDataExtended.name}.${fileDataExtended.extension}`
                    ),
                    "backup"
                );
                break;
            case "media":
                const { resource, uuid } = file.utility.getResourceDataFromPath(
                    fileData.path
                );
                const resourceData = getResourceByKey<ResourceBase>(
                    resource,
                    "uuid",
                    uuid
                );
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
            res.attachment(`${String(req.query.name)}.${fileData.extension}`);
            res.status(200).sendFile(pathAbsolute, async function (error) {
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
