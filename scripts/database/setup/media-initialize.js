import { app } from "../../../config.js";
import { promises as fs } from "fs";
import path from "path";
import { create } from "../file/data.js";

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
                async function processFiles(files, newPath) {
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
                        const config = {};
                        if (extension === "png" && !/_[s|m|l]/.test(fileName)) {
                            config.original = true;
                        } else {
                            config.hidden = true;
                        }
                        const fileData = {
                            name: fileName,
                            kind: "media",
                            type: "file",
                            path: newPath.replace(
                                app.root + "content/media",
                                ""
                            ),
                            extension,
                            config,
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
