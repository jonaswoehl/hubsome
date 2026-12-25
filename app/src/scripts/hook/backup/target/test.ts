import type { ResourceUUID, Setting } from "@src/types/index.js";

import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import core from "@src/scripts/core/index.js";
import { getStorage } from "@src/scripts/backup/storage/index.js";
import { StatusError, getErrorMessage } from "@src/scripts/shared/status.js";

/**
 * checks a target of the backups: writes a small file, finds it and deletes it again. throws what the storage answers
 */
export default async function (targetUuid: ResourceUUID): Promise<void> {
    const target = core.cache.core.get<Setting>("setting").core.backup.target?.find(item => item.uuid === targetUuid);
    if (!target) {
        throw new StatusError(404, "not_found", `target ${targetUuid} not found`);
    }
    const directory = await fs.mkdtemp(path.join(os.tmpdir(), "hubsome-"));
    try {
        const name = `hubsome-test-${Date.now()}.txt`;
        const filePath = path.join(directory, name);
        await fs.writeFile(filePath, "hubsome");
        const storage = getStorage(target);
        await storage.upload({ path: filePath, name, size: 7 });
        const found = (await storage.list()).find(item => item.name === name);
        if (!found) {
            throw "the file was written, but is not in the list of the storage";
        }
        await storage.remove(found.id);
    } catch (error) {
        throw error instanceof StatusError ? error : new StatusError(502, "backup_target_failed", getErrorMessage(error));
    } finally {
        await fs.rm(directory, { recursive: true, force: true });
    }
}
