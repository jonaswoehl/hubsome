import * as config from "@src/config.js";
import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";

import fs from "fs/promises";
import { makePathAbsolute } from "../../file/utility.js";
import file from "@src/scripts/file/index.js";
import { getEncryptedKeyIdAll } from "@src/scripts/shared/password.js";

import database from "../../database/index.js";
import type {
    Backup,
    BackupDataset,
    BackupInsert,
    SharedTemplateRaw
} from "@src/types/index.js";

/**
 * the tables a backup leaves out - the runs of the schedules and the background jobs hold for the moment only (one
 * restored would go on), the sessions would let whoever has it take over the signed in ones, the migrations that ran
 * belong to this database and not to its data (a restore runs the automatic ones again). the stock of open checkouts
 * goes along: it is taken off the articles of the backup already
 */
export const backupTableSkip = ["session", "migration", "schedule_run", "background_job", "background_task"];

class BackupInit implements BackupDataset {
    meta: BackupDataset["meta"];
    data: BackupDataset["data"];
    constructor(data: BackupDataset["data"]) {
        this.meta = {
            created_at: new Date(),
            app: config.app,
            key: getEncryptedKeyIdAll(JSON.stringify(data))
        };
        this.data = data;
    }
}

/**
 * a binary column (the document of an invoice) as base64 - `decodeBinary` turns it back when it is restored
 */
function encodeBinary<T>(rows: T[] | null): T[] | null {
    for (const row of rows ?? []) {
        for (const [key, value] of Object.entries(row as Record<string, unknown>)) {
            if (Buffer.isBuffer(value)) {
                (row as Record<string, unknown>)[key] = { _binary: value.toString("base64") };
            }
        }
    }
    return rows;
}

export function decodeBinary(row: Record<string, unknown>): void {
    for (const [key, value] of Object.entries(row)) {
        if (value && typeof value === "object" && typeof (value as { _binary?: unknown })._binary === "string") {
            row[key] = Buffer.from((value as { _binary: string })._binary, "base64");
        }
    }
}

/**
 * creates a database backup
 */
export default async function (backupData: BackupInsert): Promise<Backup> {
    const uuid = shared.uuid.create();
    backupData.uuid = uuid;
    const resources = await database.resource.all.get();
    const tables = await database.setup.utility.getTableAll();
    // @ts-ignore
    const data: BackupDataset["data"] = {};
    for (const table of tables) {
        if (backupTableSkip.includes(table)) {
            continue;
        }
        const resourceAlias = resources?.find(function (item) {
            return item.code === table;
        });
        data[table] = encodeBinary(await database.shared.all.get<SharedTemplateRaw>(
            resourceAlias?.code ?? table
        ));
    }
    const backupContent = new BackupInit(data);

    // const fileData = await fileBackupCreate(backupData, backupContent);
    // backupData.file_uuid = fileData.uuid;
    const fileUuid = shared.uuid.create();
    backupData.file_uuid = fileUuid;
    if (!backupData.name) {
        backupData.name = new Date().toISOString();
    }
    // the name of its file in content/backup - one plain name
    file.utility.assertFileName(backupData.name);
    const pathAbsolute = makePathAbsolute(`${backupData.name}.json`, "backup");
    await fs.writeFile(pathAbsolute, JSON.stringify(backupContent, null, 4), {
        encoding: "utf-8"
    });
    const stat = await fs.stat(pathAbsolute);
    await database.file.data.create({
        uuid: fileUuid,
        name: backupData.name,
        kind: "backup",
        type: "file",
        extension: "json",
        path: "/",
        size: stat.size,
        created_by: backupData.created_by
    });
    await core.cache.core.addResource("file", fileUuid);

    await database.backup.data.create(backupData);
    await core.cache.core.initializeResource("backup");
    await core.cache.session.rebuild("backend");
    return core.cache.core.getResourceByKey<Backup>("backup", "uuid", uuid);
}
