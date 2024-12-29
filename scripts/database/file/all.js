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
/**
 * 
 * @returns {Promise<import("@hubsome/types").File[] | null>}
 */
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

/**
 * 
 * @param {string} kind 
 * @returns {Promise<import("@hubsome/types").File[] | null>}
 */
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
                    resolve(results)
                } else {
                    resolve(null)
                }
            }
        })
    })
}

/**
 * 
 * @param {string} path 
 * @returns {Promise<import("@hubsome/types").File[] | null>}
 */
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
                    resolve(results)
                } else {
                    resolve(null)
                }
            }
        })
    })
}

/**
 * 
 * @param {string} pathRegex 
 * @returns {Promise<import("@hubsome/types").File[] | null>}
 */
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
                    resolve(results)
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
 * @returns {Promise<>}
 */
async function getRecurring(fileUuid) {
    const rootData = await database.file.data.get(fileUuid);
    return await extendRecurring(rootData);
}

/**
 * 
 * @param {import("@hubsome/types").File} rootData 
 * @returns {Promise<import("@hubsome/types").File>}
 */
async function extendRecurring(rootData) {
    rootData.content = await getChildren(rootData, true);
    return rootData
}

/**
 * 
 * @param {import("@hubsome/types").File} fileItem 
 * @param {boolean} recursive defaults to true
 * @returns {Promise<File[] | null>}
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
    get, 
    getByKind, 
    getByPath, 
    getByPathRegex, 
    getRecurring, 
    getChildren 
}