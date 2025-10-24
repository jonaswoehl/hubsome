import type { File } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import file from "@src/scripts/file/index.js";

export default async function (fileData: File): Promise<File> {
    const { name, path } = fileData;
    for (const property of ["name", "path", "created_by"]) {
        if (property in fileData === false) {
            throw `missing file directory property ${property}`;
        }
    }
    await file.system.createDirectory(
        file.utility.makePathAbsolute(`${path}/${name}`, "file")
    );
    const uuid = await database.file.data.create({
        ...fileData,
        kind: "file",
        type: "directory"
    });
    await core.cache.core.addResource("file", uuid);
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("file", "uuid", uuid);
}
