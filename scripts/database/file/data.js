import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

/**
 * 
 * @param {import("@hubsome/types").File} fileData 
 * @returns {Promise<void>}
 */
function create(fileData) {
    return new Promise(function (resolve, reject) {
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
            throw "missing name"
        }
        if (!kind) {
            throw "missing kind"
        }
        if (!type) {
            throw "missing type"
        }
        if (!path) {
            throw "missing path"
        }
        if (!created_by) {
            throw "missing created_by"
        }
        connection.query({
            sql: "INSERT INTO file (uuid, name, display_name, description, kind, type, path, extension, size, config, active, created_at, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            values: [uuid, name, display_name, description, kind, type, path, extension, size, config ? JSON.stringify(config) : null, active, created_at, created_by]
        }, async function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} fileUuid 
 * @returns {Promise<File | null>}
 */
function get(fileUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM file WHERE uuid=?",
            values: [fileUuid]
        }, async function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    resolve(results[0])
                } else {
                    resolve(null)
                }
            }
        })
    })
}

/**
 * 
 * @param {string} pathName 
 * @param {string} [pathPrefix] 
 * @returns {Promise<File[] | null>}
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
        let pathLevelItemData = await getByNameAndPath(pathLevelItem, `${typeof pathPrefix !== "undefined" ? pathPrefix : "/"}${pathLevelItemPath.join("/")}`);
        result.push(pathLevelItemData);
        index++;
    }
    if (result.length === 0) {
        return null
    }
    return result
}

/**
 * 
 * @param {string} pathName 
 * @returns {Promise<File[] | null>}
 */
function getByPath(pathName) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM file WHERE path=?",
            values: [pathName]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results.length > 0 ? results : null)
            }
        })
    })
}

/**
 * 
 * @param {string} name 
 * @param {string} pathName 
 * @returns {Promise<File[] | null>}
 */
function getByNameAndPath(name, pathName) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM file WHERE name=? AND path=?",
            values: [name, pathName]
        }, async function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    resolve(results[0])
                } else {
                    resolve(null)
                }
            }
        })
    })
}

/**
 * 
 * @param {string} name 
 * @param {string} extension 
 * @param {string} pathName 
 * @returns {Promise<import("@hubsome/types").File>}
 */
function getByNameExtensionAndPath(name, extension, pathName) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM file WHERE name=? AND extension=? AND path=?",
            values: [name, extension, pathName]
        }, async function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    resolve(results[0])
                } else {
                    resolve(null)
                }
            }
        })
    })
}

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} fileUuid 
 * @returns {Promise<void>}
 */
function remove(fileUuid) {
    return new Promise(async function (resolve, reject) {
        let fileDataBefore = await get(fileUuid);
        connection.query({
            sql: "DELETE FROM file WHERE uuid=?",
            values: [fileUuid]
        }, async function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (fileDataBefore?.type === "directory") {
                    await removeNestedFilePath(`${fileDataBefore.path}${fileDataBefore.path === "/" ? "" : "/"}${fileDataBefore.name}`);
                }
                resolve()
            }
        })
    })
}

/**
 * 
 * @param {string} parrentPath 
 * @returns {Promise<void>}
 */
function removeNestedFilePath(parrentPath) {
    return new Promise(async function (resolve, reject) {
        let nestedFile = await getByPath(parrentPath);
        if (nestedFile.length > 0) {
            for (const nestedFileItem of nestedFile) {
                await remove(nestedFileItem.uuid)
            }
            resolve()
        } else {
            resolve()
        }
    })
}

/**
 * 
 * @param {import("@hubsome/types").File} fileData 
 * @returns {Promise<void>}
 */
function replace(fileData) {
    return new Promise(function (resolve, reject) {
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
        connection.query({
            sql: "UPDATE file SET name=?, display_name=?, description=?, size=?, config=?, active=?, updated_by=? WHERE uuid=?",
            values: [name, display_name, description, size, config ? JSON.stringify(config) : null, active, updated_by, uuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (typeof results == "object" && results.affectedRows == 1 && results.changedRows == 0) {
                    // a row was matched, but all data is the same (e.g. avatar replacement with exact same file sizes)
                    connection.query({
                        sql: "UPDATE file SET updated_at=NOW(), updated_by=? WHERE uuid=?",
                        values: [updated_by, uuid]
                    }, function (error, results, fields) {
                        if (error) {
                            reject(error)
                        } else {
                            resolve()
                        }
                    })
                }
                resolve()
            }
        })
    })
}

/**
 * 
 * @param {import("@hubsome/types").File} fileData 
 * @returns {Promise<void>}
 */
function update(fileData) {
    return new Promise(async function (resolve, reject) {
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
        connection.query({
            sql: "UPDATE file SET name=?, display_name=?, description=?, size=?, config=?, active=?, updated_by=? WHERE uuid=?",
            values: [name, display_name, description, size, config ? JSON.stringify(config) : null, active, updated_by, uuid]
        }, async function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (fileDataBefore.kind === "file" && fileDataBefore.type == "directory" && fileDataBefore.name !== name) {
                    if (fileDataBefore.path === "/") {
                        await updateNestedFilePath("rename", fileDataBefore.path + fileDataBefore.name, fileDataBefore.path + name)
                    } else {
                        await updateNestedFilePath("rename", fileDataBefore.path + "/" + fileDataBefore.name, fileDataBefore.path + "/" + name)
                    }
                }
                resolve()
            }
        })
    })
}

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} fileUuid 
 * @param {string} pathNew 
 * @returns {Promise<void>}
 */
function updatePath(fileUuid, pathNew) {
    return new Promise(async function (resolve, reject) {
        let fileDataBefore = await get(fileUuid);
        // update the path of the moved file item
        connection.query({
            sql: "UPDATE file SET path=? WHERE uuid=?",
            values: [pathNew, fileUuid]
        }, async function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (fileDataBefore.type == "directory") {
                    // if the moved file item is a directory all nested files need to be updated
                    if (fileDataBefore.path == "/") {
                        await updateNestedFilePath("move", fileDataBefore.path + fileDataBefore.name, pathNew, fileDataBefore.name);
                    } else {
                        await updateNestedFilePath("move", fileDataBefore.path + "/" + fileDataBefore.name, pathNew, fileDataBefore.name);
                    }
                    resolve();
                } else {
                    // moved file is of type "file"
                    resolve()
                }
            }
        })
    })
}

/**
 * generic function for updating the paths of all nested items of a moved directory
 * @param {"move" | "rename"} method 
 * @param {string} parrentPathOld 
 * @param {string} parrentPathNew 
 * @param {string} parrentFileName 
 * @returns {Promise<void>}
 */
async function updateNestedFilePath(method, parrentPathOld, parrentPathNew, parrentFileName) {
    // get all files that are directly nested under the  moved file item
    const nestedFile = await getByPath(parrentPathOld);
    // make sure there is at least one nested file
    if (nestedFile.length === 0) {
        return
    }
    // iterate over the directly nested files
    let index = 0;
    for (const nestedFileItem of nestedFile) {
        switch (method) {
            // ----------
            // paths need to be updated after a parrent was moved (name stays the same)
            // update the path of each nested file by recalling the parent function
            // ----------
            case "move":
                if (parrentPathNew == "/") {
                    await updatePath(nestedFileItem.uuid, parrentPathNew + parrentFileName)
                } else {
                    await updatePath(nestedFileItem.uuid, parrentPathNew + "/" + parrentFileName)
                }
                break;
            // ----------
            // paths need to be updated after a parrent was renamed (location stays the same)
            // ----------
            case "rename":
                if (parrentPathNew == "/") {
                    await updatePath(nestedFileItem.uuid, parrentPathNew)
                } else {
                    await updatePath(nestedFileItem.uuid, parrentPathNew)
                }
                break;
        }
        // if all nested files where processed, resolve the child function and hence the parent function as well
        if (index == nestedFile.length - 1) {
            return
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