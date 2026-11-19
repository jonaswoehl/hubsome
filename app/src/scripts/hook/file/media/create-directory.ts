import type { DirectoryMedia, File } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import file from "@src/scripts/file/index.js";

import path from "path";

export default async function (fileData: DirectoryMedia): Promise<File> {
    if (!fileData.path) {
        throw "missing file path";
    }
    if (!fileData.resource) {
        throw "missing media resource";
    }
    if (!fileData.resource_uuid) {
        throw "missing media resource uuid";
    }
    if (!fileData.name) {
        throw "missing file name";
    }
    file.utility.assertFileName(fileData.name);
    for (const property of [
        "name",
        "path",
        "resource",
        "resource_uuid",
        "created_by"
    ]) {
        if (property in fileData === false) {
            throw `missing media directory property ${property}`;
        }
    }
    const mediaRootPath = file.utility.createMediaPathRelative(
        fileData.resource,
        fileData.resource_uuid,
        "custom"
    );
    if (new RegExp("^" + mediaRootPath, "i").test(fileData.path) === false) {
        fileData.path = path.join(
            mediaRootPath,
            !fileData.path || fileData.path === "/" ? "" : fileData.path
        );
    }
    delete fileData.resource;
    delete fileData.resource_uuid;
    await file.system.createDirectory(
        file.utility.makePathAbsolute(
            path.join(fileData.path, fileData.name),
            "media"
        )
    );
    const uuid = await database.file.data.create({
        ...fileData,
        name: fileData.name,
        path: fileData.path,
        kind: "media",
        type: "directory",
        created_by: fileData.created_by
    });
    await core.cache.core.initializeResource<File>("file");
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey<File>("file", "uuid", uuid);
}
