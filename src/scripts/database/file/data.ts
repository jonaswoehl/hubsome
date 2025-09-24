import type {
    File,
    FileInsert,
    FileRaw,
    FileUpdate,
    ResourceUUID
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";
import type { OkPacket, ResultSetHeader } from "mysql2";

export async function create(fileData: FileInsert): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        name,
        display_name = null,
        description = null,
        kind,
        type,
        path,
        extension = null,
        size = null,
        config = null,
        active = true,
        created_at = new Date(),
        created_by
    } = fileData;
    if (!name) {
        throw "missing name";
    }
    if (!kind) {
        throw "missing kind";
    }
    if (!type) {
        throw "missing type";
    }
    if (!path) {
        throw "missing path";
    }
    if (!created_by) {
        throw "missing created_by";
    }
    await connection.query(
        "INSERT INTO file (uuid, name, display_name, description, kind, type, path, extension, size, config, active, created_at, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
            uuid,
            name,
            display_name,
            description,
            kind,
            type,
            path,
            extension,
            size,
            config ? JSON.stringify(config) : null,
            active,
            created_at,
            created_by
        ]
    );
    return uuid;
}

export async function get(fileUuid: ResourceUUID): Promise<FileRaw | null> {
    const [rows] = await connection.query<FileRaw[]>(
        "SELECT * FROM file WHERE uuid=?",
        [fileUuid]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
}

export async function getPathLevel(
    pathName: string,
    pathPrefix?: string
): Promise<FileRaw[] | null> {
    // get all individual items of the path
    const pathLevel = pathName.split("/");
    // cut off the first element since it is always ""
    pathLevel.shift();
    const result: FileRaw[] = [];
    let index = 0;
    for (const pathLevelItem of pathLevel) {
        const pathLevelItemPath = pathLevel.slice(0, index);
        const path = `${typeof pathPrefix !== "undefined" ? pathPrefix : "/"}${pathLevelItemPath.join("/")}`;
        let pathLevelItemData = await getByNameAndPath(pathLevelItem, path);
        if (!pathLevelItemData) {
            throw `file at path ${path} not found`;
        }
        result.push(pathLevelItemData);
        index++;
    }
    if (result.length === 0) {
        return null;
    }
    return result;
}

export async function getByPath(
    pathName: File["path"]
): Promise<FileRaw[] | null> {
    const [rows] = await connection.query<FileRaw[]>(
        "SELECT * FROM file WHERE path=?",
        [pathName]
    );
    return rows.length > 0 ? rows : null;
}

export async function getByNameAndPath(
    name: File["name"],
    pathName: File["path"]
): Promise<FileRaw | null> {
    const [rows] = await connection.query<FileRaw[]>(
        "SELECT * FROM file WHERE name=? AND path=?",
        [name, pathName]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
}

export async function getByNameExtensionAndPath(
    name: File["name"],
    extension: File["extension"],
    pathName: File["path"]
): Promise<FileRaw | null> {
    const [rows] = await connection.query<FileRaw[]>(
        "SELECT * FROM file WHERE name=? AND extension=? AND path=?",
        [name, extension, pathName]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
}

export async function remove(fileUuid: ResourceUUID): Promise<void> {
    const fileDataBefore = await get(fileUuid);
    await connection.query("DELETE FROM file WHERE uuid=?", [fileUuid]);
    if (fileDataBefore?.type === "directory") {
        await removeNestedFilePath(
            `${fileDataBefore.path}${fileDataBefore.path === "/" ? "" : "/"}${fileDataBefore.name}`
        );
    }
}

export async function removeNestedFilePath(
    parrentPath: File["path"]
): Promise<void> {
    const nestedFile = await getByPath(parrentPath);
    if (!nestedFile) {
        return;
    }
    for (const nestedFileItem of nestedFile) {
        await remove(nestedFileItem.uuid);
    }
}

export async function replace(fileData: FileUpdate): Promise<void> {
    const {
        uuid,
        name,
        display_name,
        description,
        size,
        config = null,
        active,
        updated_by
    } = fileData;
    const [rows] = await connection.query<ResultSetHeader>(
        "UPDATE file SET name=?, display_name=?, description=?, size=?, config=?, active=?, updated_by=? WHERE uuid=?",
        [
            name,
            display_name,
            description,
            size,
            config ? JSON.stringify(config) : null,
            active,
            updated_by,
            uuid
        ]
    );
    if (typeof rows === "object" && rows.affectedRows == 1) {
        // a row was matched, but all data is the same (e.g. avatar replacement with exact same file sizes)
        await connection.query(
            "UPDATE file SET updated_at=NOW(), updated_by=? WHERE uuid=?",
            [updated_by, uuid]
        );
    }
}

export async function update(fileData: FileUpdate): Promise<void> {
    const {
        uuid,
        name,
        display_name = null,
        description = null,
        size = null,
        config = null,
        active = true,
        updated_by
    } = fileData;
    const fileDataBefore = await get(uuid);
    if (!fileDataBefore) {
        throw "original file not found";
    }
    await connection.query(
        "UPDATE file SET name=?, display_name=?, description=?, size=?, config=?, active=?, updated_by=? WHERE uuid=?",
        [
            name,
            display_name,
            description,
            size,
            config ? JSON.stringify(config) : null,
            active,
            updated_by,
            uuid
        ]
    );
    if (
        fileDataBefore.kind === "file" &&
        fileDataBefore.type == "directory" &&
        fileDataBefore.name !== name
    ) {
        await updateNestedFilePath(
            "rename",
            fileDataBefore.path +
                (fileDataBefore.path === "/" ? "" : "/") +
                fileDataBefore.name
        );
    }
}

export async function updatePath(
    fileUuid: ResourceUUID,
    pathNew: File["path"]
): Promise<void> {
    const fileDataBefore = await get(fileUuid);
    if (!fileDataBefore) {
        throw "file not found";
    }
    await connection.query("UPDATE file SET path=? WHERE uuid=?", [
        pathNew,
        fileUuid
    ]);
    if (fileDataBefore.type === "directory") {
        await updateNestedFilePath(
            "move",
            fileDataBefore.path +
                (fileDataBefore.path === "/" ? "" : "/") +
                fileDataBefore.name,
            pathNew,
            fileDataBefore.name
        );
    }
}

/**
 * generic function for updating the paths of all nested items of a moved directory
 */
export async function updateNestedFilePath(
    method: "move" | "rename",
    parrentPathOld: File["path"],
    parrentPathNew?: File["path"],
    parrentFileName?: File["name"]
) {
    // get all files that are directly nested under the  moved file item
    const nestedFile = await getByPath(parrentPathOld);
    if (!nestedFile) {
        throw "no nested files found";
    }
    // make sure there is at least one nested file
    if (nestedFile.length === 0) {
        return;
    }
    // iterate over the directly nested files
    let index = 0;
    for (const nestedFileItem of nestedFile) {
        switch (method) {
            // paths need to be updated after a parrent was moved (name stays the same)
            // update the path of each nested file by recalling the parent function
            case "move":
                if (parrentPathNew == "/") {
                    await updatePath(
                        nestedFileItem.uuid,
                        parrentPathNew + parrentFileName
                    );
                } else {
                    await updatePath(
                        nestedFileItem.uuid,
                        parrentPathNew + "/" + parrentFileName
                    );
                }
                break;
            // paths need to be updated after a parrent was renamed (location stays the same)
            case "rename":
                if (parrentPathNew === undefined) {
                }
                switch (parrentPathNew) {
                    case undefined:
                        throw "missing new parrent path";
                    case "/":
                        await updatePath(nestedFileItem.uuid, parrentPathNew);
                        break;
                    default:
                        await updatePath(nestedFileItem.uuid, parrentPathNew);
                        break;
                }
                break;
        }
        // if all nested files where processed, resolve the child function and hence the parent function as well
        if (index == nestedFile.length - 1) {
            return;
        }
        index++;
    }
}
