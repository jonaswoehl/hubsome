import path from "path";
import connection from "../setup/connection.js";
import * as fileData from "./data.js";
import * as fileShared from "./shared.js";
const database = {
    file: {
        data: fileData,
        shared: fileShared
    }
}

function clearByResourceGroup(resourceGroup) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "DELETE FROM file WHERE resource_group=?",
            values: [resourceGroup]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function get() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM file"
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results.length > 0 ? results : null)
            }
        })
    })
}

function getByKind(kind) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM file WHERE kind=?",
            values: [kind]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    results.map(async function (resultItem) {
                        await database.file.shared.extend(resultItem)
                    })
                    resolve(results)
                } else {
                    resolve(null)
                }
            }
        })
    })
}

function getByPath(path) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM file WHERE path=? ORDER BY type ASC, name ASC",
            values: [path]
        }, async function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    for (const item of results) {
                        await database.file.shared.extend(item)
                    }
                    resolve(results)
                } else {
                    resolve(null)
                }
            }
        })
    })
}

function getByPathRegex(pathRegex) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM file WHERE path REGEXP ? ORDER BY type ASC, path ASC, name ASC",
            values: [pathRegex]
        }, async function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    for (const resultItem of results) {
                        resultItem.path_relative = resultItem.path.replace(pathRegex, "")
                        await database.file.shared.extend(resultItem)
                    }
                    resolve(results)
                } else {
                    resolve(null)
                }
            }
        })
    })
}

function getRecurring(fileUuid) {
    return new Promise(async function (resolve, reject) {
        try {
            const rootData = await database.file.data.get(fileUuid);
            resolve(await extendRecurring(rootData));
        } catch (error) {
            reject(error);
        }
    })
}

async function extendRecurring(rootData) {
    rootData.content = await getChildren(rootData, true);
    return rootData
}

/**
 * 
 * @param {*} fileItem 
 * @param {*} recursive defaults to true
 * @returns 
 */
async function getChildren(fileItem, recursive) {
    let siblings = [];
    if (fileItem.type === "directory") {
        const byPath = await getByPath(path.join(fileItem.path, fileItem.name));
        if (byPath) {
            for (const item of byPath) {
                siblings.push(item)
            }
        }
        if (recursive !== false && siblings.length > 0) {
            for (const item of siblings) {
                siblings = [...siblings, ...(await getChildren(item, recursive) ?? [])];
            }
        }
    }
    return siblings.length > 0 ? siblings : null;
}

export { 
    clearByResourceGroup, 
    get, 
    getByKind, 
    getByPath, 
    getByPathRegex, 
    getRecurring, 
    getChildren 
}