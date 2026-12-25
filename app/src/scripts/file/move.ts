import type { PoolClient } from "pg";

import fs from "fs/promises";

import { transaction } from "@src/scripts/database/setup/connection.js";

/**
 * moves a file or a directory - fails when there is one at the new place already
 */
export type FileMove = (before: string, after: string) => Promise<void>;

/**
 * whether there is a file or a directory at a path
 */
export async function pathExists(pathAbsolute: string): Promise<boolean> {
    return await fs.access(pathAbsolute).then(() => true, () => false);
}

/**
 * runs `callback` within a transaction of the database, which moves files with `move` - should it fail, they are moved
 * back, the last one first, so the files stay where the records say they are. `log` names the caller in the log of a
 * file that could not be moved back
 */
export async function transactionWithFiles<T>(log: string, callback: (client: PoolClient, move: FileMove) => Promise<T>): Promise<T> {
    const done: [string, string][] = [];
    const move: FileMove = async function (before, after) {
        await fs.rename(before, after);
        done.push([before, after]);
    };
    try {
        return await transaction(client => callback(client, move));
    } catch (error) {
        for (const [before, after] of done.reverse()) {
            await fs.rename(after, before).catch(failure => console.error(`[${log}] ${after} could not be moved back to ${before}`, failure));
        }
        throw error;
    }
}
