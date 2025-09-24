import type { File } from "@src/types/index.js";

import fs from "fs/promises";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import file from "@src/scripts/file/index.js";

/**
 * moves a file to a directory and returns the updated file dataset of the moved file
 */
export default async function (
    fileData: File,
    target: File | string
): Promise<File> {
    const targetIsFileData =
        typeof target === "object" && target.type === "directory";
    const pathNew: string = targetIsFileData
        ? `${target.path}/${target.name}`
        : (target as string);
    const fileDataCurrent = await database.file.data.get(fileData.uuid);
    if (!fileDataCurrent) {
        throw `can not find file with uuid ${fileData.uuid}`;
    }
    const pathAbsoluteOld = file.utility.makePathAbsolute(
        `${fileDataCurrent.path}/${fileDataCurrent.name}.${fileDataCurrent.extension}`,
        fileData.kind
    );
    const pathAbbsoluteNew = file.utility.makePathAbsolute(
        `${pathNew}/${fileDataCurrent.name}.${fileDataCurrent.extension}`,
        fileData.kind
    );
    await fs.mkdir(file.utility.makePathAbsolute(pathNew, fileData.kind), {
        recursive: true
    });
    await fs.rename(pathAbsoluteOld, pathAbbsoluteNew);
    await database.file.data.updatePath(fileData.uuid, pathNew);
    for (const resource of ["file", "policy"]) {
        await core.cache.core.initializeResource(resource);
    }
    await core.cache.session.rebuild();
    if (fileData.kind === "media") {
        core.cache.media.initializeCache();
    }
    return core.cache.core.getResourceByKey<File>(
        "file",
        "uuid",
        fileData.uuid
    );
}
