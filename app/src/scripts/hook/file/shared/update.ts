import type { File, FileUpdate } from "@types";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import file from "@src/scripts/file/index.js";

export default async function (fileData: FileUpdate): Promise<File> {
    const fileDataCurrent = await database.file.data.get(fileData.uuid);
    if (!fileDataCurrent) {
        throw `file with uuid ${fileData.uuid} not found`;
    }
    if (fileDataCurrent.name !== fileData.name) {
        await file.system.rename(fileDataCurrent, fileData.name);
    }
    await database.file.data.update(fileData);
    await database.resource_has_resource.all.updateExtendableResources(
        "file",
        fileData,
        database.file.shared.extendableResources
    );
    await core.cache.core.updateResource("file", fileData.uuid);
    for (const resource of ["policy"]) {
        await core.cache.core.initializeResource(resource);
    }
    await core.cache.session.rebuild();
    if (fileDataCurrent.kind === "media") {
        core.cache.media.initializeCache();
    }
    return core.cache.core.getResourceByKey("file", "uuid", fileData.uuid);
}
