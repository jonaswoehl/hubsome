import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

/**
 *
 * @param {import("@hubsome/types").File} fileData
 * @returns {Promise<void>}
 */
async function create(fileData) {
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
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} fileUuid
 * @returns {Promise<import("@hubsome/types").File | null>}
 */
async function get(fileUuid) {
    const [rows] = await connection.query("SELECT * FROM file WHERE uuid=?", [
        fileUuid
    ]);
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {string} pathName
 * @param {string} [pathPrefix]
 * @returns {Promise<import("@hubsome/types").File[] | null>}
 */
async function getPathLevel(pathName, pathPrefix) {
    // get all individual items of the path
    const pathLevel = pathName.split("/");
    // cut off the first element since it is always ""
    pathLevel.shift();
    const result = [];
    let index = 0;
    for (const pathLevelItem of pathLevel) {
        let pathLevelItemPath = pathLevel.slice(0, index);
        let pathLevelItemData = await getByNameAndPath(
            pathLevelItem,
            `${typeof pathPrefix !== "undefined" ? pathPrefix : "/"}${pathLevelItemPath.join("/")}`
        );
        result.push(pathLevelItemData);
        index++;
    }
    if (result.length === 0) {
        return null;
    }
    return result;
}

/**
 *
 * @param {string} pathName
 * @returns {Promise<import("@hubsome/types").File[] | null>}
 */
async function getByPath(pathName) {
    const [rows] = await connection.query("SELECT * FROM file WHERE path=?", [
        pathName
    ]);
    return rows.length > 0 ? rows : null;
}

/**
 *
 * @param {string} name
 * @param {string} pathName
 * @returns {Promise<import("@hubsome/types").File[] | null>}
 */
async function getByNameAndPath(name, pathName) {
    const [rows] = await connection.query(
        "SELECT * FROM file WHERE name=? AND path=?",
        [name, pathName]
    );
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {string} name
 * @param {string} extension
 * @param {string} pathName
 * @returns {Promise<import("@hubsome/types").File>}
 */
async function getByNameExtensionAndPath(name, extension, pathName) {
    const [rows] = await connection.query(
        "SELECT * FROM file WHERE name=? AND extension=? AND path=?",
        [name, extension, pathName]
    );
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} fileUuid
 * @returns {Promise<void>}
 */
async function remove(fileUuid) {
    const fileDataBefore = await get(fileUuid);
    await connection.query("DELETE FROM file WHERE uuid=?", [fileUuid]);
    if (fileDataBefore?.type === "directory") {
        await removeNestedFilePath(
            `${fileDataBefore.path}${fileDataBefore.path === "/" ? "" : "/"}${fileDataBefore.name}`
        );
    }
}

/**
 *
 * @param {string} parrentPath
 * @returns {Promise<void>}
 */
async function removeNestedFilePath(parrentPath) {
    const nestedFile = await getByPath(parrentPath);
    if (nestedFile.length === 0) {
        return;
    }
    for (const nestedFileItem of nestedFile) {
        await remove(nestedFileItem.uuid);
    }
}

/**
 *
 * @param {import("@hubsome/types").File} fileData
 * @returns {Promise<void>}
 */
async function replace(fileData) {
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
    const [rows] = await connection.query(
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
        typeof rows == "object" &&
        rows.affectedRows == 1 &&
        rows.changedRows == 0
    ) {
        // a row was matched, but all data is the same (e.g. avatar replacement with exact same file sizes)
        await connection.query(
            "UPDATE file SET updated_at=NOW(), updated_by=? WHERE uuid=?",
            [updated_by, uuid]
        );
    }
}

/**
 *
 * @param {import("@hubsome/types").File} fileData
 * @returns {Promise<void>}
 */
async function update(fileData) {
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

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} fileUuid
 * @param {string} pathNew
 * @returns {Promise<void>}
 */
async function updatePath(fileUuid, pathNew) {
    const fileDataBefore = await get(fileUuid);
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
 * @param {"move" | "rename"} method
 * @param {string} parrentPathOld
 * @param {string} parrentPathNew
 * @param {string} [parrentFileName]
 * @returns {Promise<void>}
 */
async function updateNestedFilePath(
    method,
    parrentPathOld,
    parrentPathNew,
    parrentFileName
) {
    // get all files that are directly nested under the  moved file item
    const nestedFile = await getByPath(parrentPathOld);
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
                if (parrentPathNew == "/") {
                    await updatePath(nestedFileItem.uuid, parrentPathNew);
                } else {
                    await updatePath(nestedFileItem.uuid, parrentPathNew);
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

export {
    create,
    get,
    getByNameAndPath,
    getByNameExtensionAndPath,
    getPathLevel,
    remove,
    replace,
    update,
    updateNestedFilePath,
    updatePath
};
