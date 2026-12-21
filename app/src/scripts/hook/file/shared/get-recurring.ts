import type { FileRaw, ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";

/**
 * the uuids of every file and directory below a directory, on every level - parents before what they hold. a file
 * holds nothing, so it gives an empty list
 */
export default async function (fileUuid: ResourceUUID): Promise<ResourceUUID[]> {
    const root = await database.file.data.get(fileUuid);
    if (!root) {
        throw `no file found with uuid ${fileUuid}`;
    }
    if (root.type !== "directory") {
        return [];
    }
    const result: ResourceUUID[] = [];
    const seen = new Set<ResourceUUID>([root.uuid]);
    const queue: FileRaw[] = [root];
    while (queue.length > 0) {
        const directory = queue.shift() as FileRaw;
        for (const item of (await database.file.all.getChildren(directory)) ?? []) {
            if (seen.has(item.uuid)) {
                continue;
            }
            seen.add(item.uuid);
            result.push(item.uuid);
            if (item.type === "directory") {
                queue.push(item);
            }
        }
    }
    return result;
}
