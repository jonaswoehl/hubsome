import connection from "./connection.js";
import * as config from "../../../config.js";

async function getColumn(tableName) {
    const [rows] = await connection.query("SHOW COLUMNS FROM ??", [tableName]);
    return rows.length > 0 ? rows : null;
}

async function getTableAll() {
    const [rows] = await connection.query("SHOW TABLES");
    return rows.length > 0 ? rows : null;
}

async function getPropertyAll() {
    const tableAll = await getTableAll();
    const propertyResource = ["file", "membership", "tag"];
    const propertyRelationship = ["children", "parent"];
    const property = [...propertyResource, ...propertyRelationship];
    for (const table of tableAll) {
        const tableName = Object.values(table)[0];
        const column = await getColumn(tableName);
        for (const item of column) {
            property.push(item.Field);
        }
    }
    return [...new Set(property)];
}

async function getTableSize(tableName) {
    const [rows] = await connection.query(
        "SELECT TABLE_NAME AS ?, ROUND(DATA_LENGTH + INDEX_LENGTH) AS ? FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_NAME=?",
        ["name", "size", config.database.connection.name, tableName]
    );
    return rows.length > 0 ? rows : null;
}

/***
 * 
 * @returns {Promise<import("@hubsome/types").DatabaseTableSizeDataset[]>}
 */
async function getTableAllSize() {
    const [rows] = await connection.query(
        "SELECT TABLE_NAME AS ?, ROUND(DATA_LENGTH + INDEX_LENGTH) AS ?, TABLE_ROWS AS ? FROM information_schema.TABLES WHERE TABLE_SCHEMA=?",
        ["name", "size", "amount", config.database.connection.name]
    );
    return rows.length > 0 ? rows : null;
}

export {
    getColumn,
    getTableAll,
    getPropertyAll,
    getTableSize,
    getTableAllSize
};
