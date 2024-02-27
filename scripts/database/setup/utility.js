import * as shared from "../../shared/index.js";
import connection from "./connection.js";
import * as config from "../../../config.js";

function getColumn(tableName) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SHOW COLUMNS FROM ??",
            values: [tableName]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results)
            }
        })
    })
}

function getTableAll() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SHOW TABLES"
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results)
            }
        })
    })
}

function getPropertyAll() {
    return new Promise(async function (resolve, reject) {
        try {
            const tableAll = await getTableAll();
            const propertyResource = ["file", "membership", "tag"]
            const propertyRelationship = ["children", "parent"];
            const property = [...propertyResource, ...propertyRelationship];
            for (const table of tableAll) {
                const tableName = Object.values(table)[0];
                const column = await getColumn(tableName);
                column.forEach(function (item) {
                    property.push(item.Field)
                })
            }
            resolve([...new Set(property)])
        } catch (error) {
            reject(error)
        }
    })
}

function getTableSize(tableName) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT TABLE_NAME AS ?, ROUND(DATA_LENGTH + INDEX_LENGTH) AS ? FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_NAME=?",
            values: ["name", "size", config.database.connection.name, tableName]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results)
            }
        })
    })
}

function getTableAllSize() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT TABLE_NAME AS ?, ROUND(DATA_LENGTH + INDEX_LENGTH) AS ?, TABLE_ROWS AS ? FROM information_schema.TABLES WHERE TABLE_SCHEMA=?",
            values: ["name", "size", "amount", config.database.connection.name]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results)
            }
        })
    })
}

export { 
    getColumn, 
    getTableAll, 
    getPropertyAll, 
    getTableSize, 
    getTableAllSize 
}