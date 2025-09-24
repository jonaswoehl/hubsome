import type { File, ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} fileUuid
 * @returns {Promise<File[]>}
 */
export default async function (fileUuid: ResourceUUID): Promise<File[] | null> {
    const fileData = await database.file.data.get(fileUuid);
    if (!fileData) {
        throw `file with uuid ${fileUuid} not found`;
    }
    const extended = await database.file.shared.extend(fileData);
    return extended.version;
}
