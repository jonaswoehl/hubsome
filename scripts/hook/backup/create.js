import * as config from "../../../config.js";
import { create as createUuid } from "../../shared/uuid.js";

import { promises as fs } from "fs";
import { makePathAbsolute } from "../../file/utility.js";

import * as database from "../../database/index.js";

class BackupInit {
    constructor(data) {
        this.meta = {
            created_at: new Date(),
            app: config.app,
            database: config.database,
            ssh: config.ssh2
        };
        this.data = data;
    }
}

import {
    getResourceByKey,
    initializeResource,
    addResource
} from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
};

/**
 * creates a database backup
 * @param {import("@hubsome/types").Backup} backupData
 * @returns {Promise<import("@hubsome/types").Backup>}
 */
export default async function (backupData) {
    const uuid = createUuid();
    backupData.uuid = uuid;
    const resources = await database.resource.all.get();
    const tables = await database.setup.backup.getTableAll();
    const data = {};
    for (const table of tables) {
        const resourceAlias = resources?.find(function (item) {
            return item.code === table;
        });
        data[table] = await database[resourceAlias?.template ?? table].all.get(
            resourceAlias?.code ?? undefined
        );
    }
    const backupContent = new BackupInit(data);

    // const fileData = await fileBackupCreate(backupData, backupContent);
    // backupData.file_uuid = fileData.uuid;
    const fileUuid = createUuid();
    backupData.file_uuid = fileUuid;
    if (!backupData.name) {
        backupData.name = new Date().toISOString();
    }
    const pathAbsolute = makePathAbsolute(`${backupData.name}.json`, "backup");
    await fs.writeFile(pathAbsolute, JSON.stringify(backupContent, null, 4), {
        encoding: "utf-8"
    });
    const stat = await fs.stat(pathAbsolute);
    const fileData = {
        uuid: fileUuid,
        name: backupData.name,
        kind: "backup",
        type: "file",
        extension: "json",
        path: "/",
        size: stat.size,
        created_by: backupData.created_by
    };
    await database.file.data.create(fileData);
    await addResource("file", fileUuid);

    await database.backup.data.create(backupData);
    await initializeResource("backup");
    await core.cache.session.rebuild("backend");
    return getResourceByKey("backup", "uuid", uuid);
}
