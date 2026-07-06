import type { File, FileRaw, FileRecurred, ResourceUUID } from "@types";

import path from "path";

import connection from "@src/scripts/database/setup/connection.js";
import database from "@src/scripts/database/index.js";

export async function get(): Promise<FileRaw[] | null> {
    const result = await connection.query<FileRaw>("SELECT * FROM file");
    return result.rows.length > 0 ? result.rows : null;
}

export async function getByKind(kind: File["kind"]): Promise<FileRaw[] | null> {
    const result = await connection.query<FileRaw>(
        "SELECT * FROM file WHERE kind = $1",
        [kind]
    );
    return result.rows.length > 0 ? result.rows : null;
}

export async function getByPath(path: File["path"]): Promise<FileRaw[] | null> {
    const result = await connection.query<FileRaw>(
        "SELECT * FROM file WHERE path = $1 ORDER BY type ASC, name ASC",
        [path]
    );
    return result.rows.length > 0 ? result.rows : null;
}

export async function getByPathRegex(
    pathRegex: string
): Promise<FileRaw[] | null> {
    const result = await connection.query<FileRaw>(
        "SELECT * FROM file WHERE path REGEXP $1 ORDER BY type ASC, path ASC, name ASC",
        [pathRegex]
    );
    return result.rows.length > 0 ? result.rows : null;
}

export async function getRecurring(
    fileUuid: ResourceUUID
): Promise<FileRecurred | null> {
    const rootData = await database.file.data.get(fileUuid);
    if (!rootData) {
        throw `no root file found with uuid ${fileUuid}`;
    }
    return await extendRecurring(rootData);
}

export async function extendRecurring(
    rootData: FileRaw
): Promise<FileRecurred | null> {
    rootData.content = await getChildren(rootData, true);
    return rootData;
}

export async function getChildren(
    fileItem: FileRaw,
    recursive?: boolean
): Promise<FileRaw[] | null> {
    let siblings: FileRaw[] = [];
    if (fileItem.type === "directory") {
        const byPath = await getByPath(path.join(fileItem.path, fileItem.name));
        if (byPath) {
            for (const item of byPath) {
                siblings.push(item);
            }
        }
        if (recursive && siblings.length > 0) {
            for (const item of siblings) {
                siblings = [
                    ...siblings,
                    ...((await getChildren(item, recursive)) ?? [])
                ];
            }
        }
    }
    return siblings.length > 0 ? siblings : null;
}
