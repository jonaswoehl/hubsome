import path from "path";
import connection from "../setup/connection.js";
import * as fileData from "./data.js";
import * as fileShared from "./shared.js";
const database = {
    file: {
        data: fileData,
        shared: fileShared
    }
};
/**
 *
 * @returns {Promise<import("@hubsome/types").File[] | null>}
 */
async function get() {
    const [rows] = await connection.query("SELECT * FROM file");
    return rows.length > 0 ? rows : null;
}

/**
 *
 * @param {string} kind
 * @returns {Promise<import("@hubsome/types").File[] | null>}
 */
async function getByKind(kind) {
    const [rows] = await connection.query("SELECT * FROM file WHERE kind=?", [
        kind
    ]);
    return rows.length > 0 ? rows : null;
}

/**
 *
 * @param {string} path
 * @returns {Promise<import("@hubsome/types").File[] | null>}
 */
async function getByPath(path) {
    const [rows] = await connection.query(
        "SELECT * FROM file WHERE path=? ORDER BY type ASC, name ASC",
        [path]
    );
    return rows.length > 0 ? rows : null;
}

/**
 *
 * @param {string} pathRegex
 * @returns {Promise<import("@hubsome/types").File[] | null>}
 */
async function getByPathRegex(pathRegex) {
    const [rows] = await connection.query(
        "SELECT * FROM file WHERE path REGEXP ? ORDER BY type ASC, path ASC, name ASC",
        [pathRegex]
    );
    return rows.length > 0 ? rows : null;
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
    return rootData;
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
                siblings.push(item);
            }
        }
        if (recursive !== false && siblings.length > 0) {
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

export { get, getByKind, getByPath, getByPathRegex, getRecurring, getChildren };
