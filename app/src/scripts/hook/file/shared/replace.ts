import type { File, FileRaw, FileReplace } from "@types";

import database from "@src/scripts/database/index.js";
import file from "@src/scripts/file/index.js";
import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";

import path from "path";
import fs from "fs/promises";

export default async function (buffer: Buffer, fileData: FileReplace): Promise<File> {
    await file.system.remove(fileData.uuid);
    const pathAbsolute = file.utility.makePathAbsolute(
        path.join(fileData.path, `${fileData.name}.${fileData.extension}`),
        fileData.kind
    );
    switch (fileData.kind) {
        case "media":
            const {
                media_type: mediaType,
                resource,
                uuid
            } = file.utility.getResourceDataFromPath(fileData.path);
            const mediaData = {
                ...fileData,
                uuid,
                type: mediaType,
                resource,
                resize: fileData.config?.resize ?? false,
                extension: fileData.extension ?? "",
                created_by: fileData.updated_by
            };
            if (!fileData.extension) {
                throw "missing file extension";
            }
            await hook["file/media/create-file"](buffer, mediaData);
            break;
        case "file":
            await file.system.writeFile(buffer, pathAbsolute);
            const stat = await fs.stat(pathAbsolute);
            await database.file.data.replace({
                ...fileData,
                size: stat.size
            });
            const fileDataCreated = await database.file.data.get(fileData.uuid);
            if (!fileDataCreated) {
                throw `can not find file with uuid ${fileData.uuid}`;
            }
            await hook["file/media/delete-for-resource"]("file", fileData.uuid);
            try {
                const thumbNailUuids = await file.system.generateThumbnail(
                    buffer,
                    fileDataCreated
                );
                for (const uuid of thumbNailUuids ?? []) {
                    await core.cache.core.addResource("file", uuid);
                }
            } catch (error) {}
            await core.cache.core.updateResource("file", fileData.uuid);
            break;
    }
    await core.cache.core.initializeResource("file");
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("file", "uuid", fileData.uuid);
}
