import type { File, FileInsert } from "@types";

import fs from "fs/promises";
import path from "path";

import { app } from "@src/config.js";
import * as config from "@src/config.js";
import { create } from "@src/scripts/database/file/data.js";

try {
    const rootPath = path.join(app.root, "content", "media");
    const content = await fs.readdir(rootPath);
    const insertArray = [];
    for (const resource of content) {
        if (resource === "README.md") {
            continue;
        }
        const resourceUuids = await fs.readdir(path.join(rootPath, resource));
        for (const resourceUuid of resourceUuids) {
            const mediaTypes = await fs.readdir(
                path.join(rootPath, resource, resourceUuid)
            );
            for (const mediaType of mediaTypes) {
                const mediaPathRelative = path.join(
                    resource,
                    resourceUuid,
                    mediaType
                );
                const stats = await fs.stat(
                    path.join(rootPath, mediaPathRelative)
                );
                if (!stats.isDirectory()) {
                    continue;
                }
                const files = await fs.readdir(
                    path.join(rootPath, mediaPathRelative)
                );
                await processFiles(
                    files,
                    path.join(rootPath, mediaPathRelative)
                );
                async function processFiles(files: string[], newPath: string) {
                    if (newPath.includes("@eaDir")) {
                        return;
                    }
                    for (const file of files) {
                        const stats = await fs.stat(path.join(newPath, file));
                        if (stats.isDirectory()) {
                            await processFiles(
                                await fs.readdir(path.join(newPath, file)),
                                path.join(newPath, file)
                            );
                        }
                        const [fileName, extension] = file.split(".");
                        if (!fileName || !extension) {
                            throw `no file name and/or extension found in ${file}`;
                        }
                        const fileConfig: File["config"] = {};
                        if (extension === "png" && !/_[s|m|l]/.test(fileName)) {
                            fileConfig.original = true;
                        } else {
                            fileConfig.hidden = true;
                        }
                        const fileData: FileInsert = {
                            name: fileName,
                            kind: "media",
                            type: "file",
                            path: newPath.replace(
                                config.app.media.path_absolute,
                                ""
                            ),
                            extension,
                            config: fileConfig,
                            size: stats.size,
                            created_by: "import",
                            created_at: new Date(stats.birthtime)
                        };
                        insertArray.push(fileData);
                        await create(fileData);
                    }
                }
            }
        }
    }
    console.log(
        `media successfully initialized, ${insertArray.length} files processed`
    );
} catch (error) {
    console.trace(error);
}
