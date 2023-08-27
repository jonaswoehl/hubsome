// --------------------------------------------------
// required dependencies
// --------------------------------------------------
// built in modules
import express from "express";
const router = express.Router();
import fs from "fs";
import path from "path";
// custom modules
import * as database from "../../scripts/database/index.js";
import * as shared from "../../scripts/shared/index.js";
import * as config from "../../config.js";
import * as file from "../../scripts/file/index.js";


router.get("/:uuid", async function (req, res) {
    try {
        // get the data for the requested file from the database
        const fileData = await database.file.data.get(req.params.uuid);
        // evaluate wether a file was found for the uuid
        if (fileData === null) {
            throw new shared.status.Status(404);
        }
        let pathAbsolute;
        let deleteAfterDownload = false;
        switch (fileData.kind) {
            case "file":
                switch (fileData.type) {
                    // requested file is of type "file"
                    case "file":
                        pathAbsolute = file.utility.makePathAbsolute(path.join(fileData.path, `${fileData.name}.${fileData.extension}`), "file");
                        break;
                    // requested file is of type "directory"
                    // creates an archive
                    case "directory":
                        pathAbsolute = path.join(config.app.root, `content/temporary/${fileData.name}.zip`)
                        let zipBuffer = await file.archive.create([{
                            uuid: fileData.uuid,
                            type: fileData.type
                        }], "buffer");
                        await file.system.writeFile(zipBuffer, pathAbsolute);
                        deleteAfterDownload = true;
                        break;
                }
                break;
            case "backup":
                pathAbsolute = file.utility.makePathAbsolute(path.join(fileData.path, `${fileData.name}.${fileData.extension}`), "backup");
                break;
            case "media":
                pathAbsolute = file.utility.makePathAbsolute(path.join(fileData.path, `${fileData.name}.${fileData.extension}`), "media");
                break;
            default:
                throw new shared.status.Status(404);
        }
        if ("name" in req.query) {
            // set the custom filename provided via the url query inside the headers
            res.set("Content-Disposition", `attachment;filename=${req.query.name}.${fileData.extension}`);
            res.sendFile(pathAbsolute, function (error) {
                if (error) {
                    throw error
                }
                if (deleteAfterDownload === true) {
                    fs.rmSync(pathAbsolute)
                }
            });
            return
        }
        res.download(pathAbsolute, function (error) {
            if (error) {
                throw error
            }
            if (deleteAfterDownload == true) {
                fs.rmSync(pathAbsolute)
            }
        });
    } catch (error) {
        res.redirect("/error")
    }
})

export default router;
