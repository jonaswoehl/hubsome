import type {
    File,
    FileInsert,
    FileRaw,
    FileUpdate,
    ResourceIdentifier,
    ResourceUUID
} from "@types";

import connection, { type Queryable } from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";
import { getCreatedBy, getUpdatedBy } from "@src/scripts/shared/issuer.js";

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
        published = true,
        created_at = new Date(),
    } = fileData;
    const created_by = getCreatedBy(fileData);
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
        "INSERT INTO file (uuid, name, display_name, description, kind, type, path, extension, size, config, published, created_at, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)",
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
            published,
            created_at,
            created_by
        ]
    );
    return uuid;
}

export async function get(fileUuid: ResourceUUID): Promise<FileRaw | null> {
    const result = await connection.query<FileRaw>(
        "SELECT * FROM file WHERE uuid = $1",
        [fileUuid]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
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
    const result = await connection.query<FileRaw>(
        "SELECT * FROM file WHERE path = $1",
        [pathName]
    );
    return result.rows.length > 0 ? result.rows : null;
}

export async function getByNameAndPath(
    name: File["name"],
    pathName: File["path"]
): Promise<FileRaw | null> {
    const result = await connection.query<FileRaw>(
        "SELECT * FROM file WHERE name = $1 AND path = $2",
        [name, pathName]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function getByNameExtensionAndPath(
    name: File["name"],
    extension: File["extension"],
    pathName: File["path"]
): Promise<FileRaw | null> {
    const result = await connection.query<FileRaw>(
        "SELECT * FROM file WHERE name = $1 AND extension = $2 AND path = $3",
        [name, extension, pathName]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function remove(fileUuid: ResourceUUID): Promise<void> {
    const fileDataBefore = await get(fileUuid);
    await connection.query("DELETE FROM file WHERE uuid = $1", [fileUuid]);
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
        published,
    } = fileData;
    const updated_by = getUpdatedBy(fileData);
    const result = await connection.query(
        "UPDATE file SET name = $1, display_name = $2, description = $3, size = $4, config = $5, published = $6, updated_by = $7 WHERE uuid = $8",
        [
            name,
            display_name,
            description,
            size,
            config ? JSON.stringify(config) : null,
            published,
            updated_by,
            uuid
        ]
    );
    if (result.rowCount === 1) {
        // a row was matched, but all data is the same (e.g. avatar replacement with exact same file sizes)
        await connection.query(
            "UPDATE file SET updated_at=NOW(), updated_by = $1 WHERE uuid = $2",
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
        published = true,
    } = fileData;
    const updated_by = getUpdatedBy(fileData);
    const fileDataBefore = await get(uuid);
    if (!fileDataBefore) {
        throw "original file not found";
    }
    await connection.query(
        "UPDATE file SET name = $1, display_name = $2, description = $3, size = $4, config = $5, published = $6, updated_by = $7 WHERE uuid = $8",
        [
            name,
            display_name,
            description,
            size,
            config ? JSON.stringify(config) : null,
            published,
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
    await connection.query("UPDATE file SET path = $1 WHERE uuid = $2", [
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

/**
 * the id of a field changed that holds images or a file - it is the directory of its files (`/<resource>/<uuid>/<id>`),
 * and with `rename_file` the beginning of their names as well. returns the uuids of the items that have some
 */
export async function renameMediaType(
    resource: ResourceIdentifier,
    from: string,
    to: string,
    options: { rename_file: boolean },
    client: Queryable = connection
): Promise<ResourceUUID[]> {
    const result = await client.query<{ uuid: ResourceUUID }>(
        `UPDATE file SET
            path = '/' || $1::text || '/' || split_part(path, '/', 3) || '/' || $3::text || substr(path, length('/' || $1::text || '/' || split_part(path, '/', 3) || '/' || $2::text) + 1),
            name = CASE WHEN $4::boolean AND (name = $2::text OR starts_with(name, $2::text || '_')) THEN $3::text || substr(name, length($2::text) + 1) ELSE name END
         WHERE kind = 'media' AND split_part(path, '/', 2) = $1::text AND split_part(path, '/', 4) = $2::text
         RETURNING split_part(path, '/', 3) AS uuid`,
        [resource, from, to, options.rename_file]
    );
    return [...new Set(result.rows.map(item => item.uuid))];
}
