import * as database from "../index.js";

/**
 *
 * @param {import("@hubsome/types").Backup} backupItem
 * @returns {Promise<import("@hubsome/types").Backup>}
 */
async function extend(backupItem) {
    backupItem.file = await database.file.data.get(backupItem.file_uuid);
    await database.file.shared.extend(backupItem.file);
    backupItem._resource = "backup";
    return backupItem;
}

export { extend };
