import type { Backup, BackupRaw } from "@types";

import database from "@src/scripts/database/index.js";

export async function extend(backupItem: BackupRaw): Promise<Backup> {
    backupItem.file = await database.file.data.get(backupItem.file_uuid);
    await database.file.shared.extend(backupItem.file);
    backupItem._resource = "backup";
    return backupItem as Backup;
}
