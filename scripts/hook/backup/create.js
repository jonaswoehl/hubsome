import * as config from "../../../config.js";
import fileBackupCreate from "../file/backup/create.js";
import { create as createUuid } from "../../shared/uuid.js";

import * as database from "../../database/index.js";

class BackupInit {
    constructor(data) {
        this.meta = {
            app: config.app,
            database: config.database,
            mail: config.email,
            security: config.security,
            ssh: config.ssh2
        }
        this.data = data;
    }
}

import { initializeDatabaseBackup, getResourceByKey } from "../../core/cache/core.js";

export default async function(backupData) {
    const uuid = createUuid();
    backupData.uuid = uuid;
    const tables = await database.setup.backup.getTableAll();
    const data = {};
    for (const table of tables) {
        data[table] = await database[table].all.get();
    }
    const backupContent = new BackupInit(data);
    const fileData = await fileBackupCreate(backupData, backupContent);
    backupData.file_uuid = fileData.uuid;
    await database.backup.data.create(backupData);
    await initializeDatabaseBackup();
    return getResourceByKey("backup", "uuid", uuid)
}