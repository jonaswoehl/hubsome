import type { File } from "@types";

import fs from "fs/promises";
import path from "path";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import file from "@src/scripts/file/index.js";

export default async function (buffer: Buffer, fileData: File): Promise<File> {
    let { name, path: filePath, extension } = fileData;

    for (const property of ["name", "path", "created_by", "extension"]) {
        if (property in fileData === false) {
            throw `missing file property ${property}`;
        }
    }
    const pathTarget = file.utility.makePathAbsolute(
        path.join(filePath, name + "." + extension),
        "file"
    );
    await file.system.writeFile(buffer, pathTarget);
    const stat = await fs.stat(pathTarget);
    const uuid = await database.file.data.create({
        ...fileData,
        kind: "file",
        type: "file",
        size: stat.size
    });
    const fileDataCreated = await database.file.data.get(uuid);
    if (!fileDataCreated) {
        throw `can not find file with uuid ${uuid}`;
    }
    const fileDataExtended = await database.file.shared.extend(fileDataCreated);
    await core.cache.core.addResource("file", fileData.uuid);
    try {
        const thumbNailUuids = await file.system.generateThumbnail(
            buffer,
            fileDataExtended
        );
        if (!thumbNailUuids) {
            throw "no thumbnail uuids received";
        }
        for (const uuid of thumbNailUuids) {
            await core.cache.core.addResource("file", uuid);
        }
    } catch (error) {}
    await core.cache.session.rebuild();
    core.cache.media.initializeCache();
    return core.cache.core.getResourceByKey<File>("file", "uuid", uuid, false);
}
