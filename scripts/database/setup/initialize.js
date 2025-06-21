import connection from "./connection.js";
import { connectionOptions } from "./connection.js";
import * as config from "../../../config.js";
import mysql from "mysql2/promise";
/** @type {Object.<string,import("@hubsome/types").DatabaseCoreTableDefinition>} */
import * as tablesCore from "../index.js";

/**
 *
 * @param {import("@hubsome/types").DatabaseTablesDefinition | import("@hubsome/types").DatabaseCoreTableDefinition | null} [tables]
 * @param {object} [options]
 * @param {boolean} [options.simulate] if true, actions are only logged to the console but no changes are made to the database
 * @param {import("@hubsome/types").DatabaseConnectionOptions} [options.connection] connection options to a database other than the core one can be passed in alongside the custom tables object
 * @param {boolean} [options.internal] indicates, wether the core database should be initialized, thus no tables input required in this case
 * @param {boolean} [options.throw] asd
 * @returns {Promise<void>}
 */
export default async function (tables, options) {
    let {
        simulate = false,
        connection: customConnection = null,
        internal: internalCall = false
    } = options ?? {};
    if (internalCall) {
        tables = tablesCore;
    }
    if (customConnection) {
        const { database: database_name } = customConnection;
        /** @type {import("mysql2/promise").Connection} */
        customConnection = await mysql.createConnection({
            ...customConnection,
            database: undefined
        });
        await createDatabase(database_name, customConnection);
        await useDatabase(database_name, customConnection);
    }

    if (simulate) {
        const { character_set, collation } = await getDatabaseFormat(
            customConnection?.database ?? connectionOptions.database,
            customConnection
        );
        if (character_set !== config.database.format.character_set) {
            const message = `would update character set (${character_set} not matching required character set ${config.database.format.character_set})`;
            if (options.throw) {
                throw message;
            }
            console.log(message);
        }
        if (collation !== config.database.format.collation) {
            const message = `would update collation (${collation} not matching required collation ${config.database.format.collation})`;
            if (options.throw) {
                throw message;
            }
            console.log(message);
        }
    } else {
        await updateDatabaseFormat(
            customConnection?.database ?? connectionOptions.database,
            customConnection
        );
    }

    for (const table in tables) {
        if (internalCall) {
            switch (table) {
                case "setup":
                    continue;
                case "shared":
                    const customResources = await getCustomResources(
                        tables,
                        customConnection
                    );
                    for (const resource of customResources) {
                        const resourceData = await getCustomResourceData(
                            resource,
                            customConnection
                        );
                        if (!resourceData) {
                            if (simulate) {
                                console.log(`would delete table ${resource}`)
                                continue
                            }
                            await deleteTable(resource, customConnection)
                            continue
                        }
                        await checkTable(
                            resourceData.template,
                            resourceData.code
                        );
                    }
                    continue;
                default:
                    await checkTable(table);
                    break;
            }
        }
    }

    /**
     *
     * @param {string} table
     * @param {string} [resource]
     * @returns {Promise<void>}
     */
    async function checkTable(table, resource) {
        const tableSetupInformation = internalCall
            ? tables[table].setup
            : tables[table];
        const columns = structuredClone(tableSetupInformation.column);
        const {
            insert: inserts,
            defaultInsertCheck,
            deleteColumnCheck
        } = tableSetupInformation;
        const exists = await tableExists(resource ?? table, customConnection);
        if (!exists) {
            if (simulate) {
                const message = `would create table ${table}`;
                if (options.throw) {
                    throw message;
                }
                console.log(message);
                return;
            }
            await createTable(resource ?? table, columns, customConnection);
            if (inserts) {
                for (const insert of inserts) {
                    await createDefaultInsert(
                        resource ?? table,
                        insert,
                        customConnection
                    );
                }
            }
            return;
        }
        for (const name in columns) {
            columns[name].name = name;
            const exists = await columnExists(
                resource ?? table,
                columns[name],
                customConnection
            );
            if (exists) {
                continue;
            }
            if (simulate) {
                const message = `would create column ${name} in table ${resource ?? table}`;
                if (options.throw) {
                    throw message;
                }
                console.log(message);
                continue;
            }
            await createColumn(
                resource ?? table,
                columns[name],
                customConnection
            );
        }
        const columnsExisting = await getColumns(
            resource ?? table,
            customConnection
        );
        for (const item of columnsExisting) {
            const { name } = item;
            if (name in columns) {
                continue;
            }
            if (deleteColumnCheck) {
                const passes =
                    deleteColumnCheck[Symbol.toStringTag] === "AsyncFunction"
                        ? await deleteColumnCheck(name)
                        : deleteColumnCheck(name);
                if (!passes) {
                    continue;
                }
            }
            if (resource) {
                const resourceFields = await getCustomFields(
                    resource,
                    customConnection
                );
                if (!resourceFields || resourceFields.includes(item["Field"])) {
                    continue;
                }
            }
            if (simulate) {
                const message = `would delete column ${name} from table ${resource ?? table}`;
                if (options.throw) {
                    throw message;
                }
                console.log(message);
                continue;
            }
            await deleteColumn(
                resource ?? table,
                item["Field"],
                customConnection
            );
        }
        if (
            inserts &&
            defaultInsertCheck &&
            typeof defaultInsertCheck === "function"
        ) {
            const [records, fields] = await getAllRecords(
                resource ?? table,
                customConnection
            );
            const [insertArray, deleteArray] = defaultInsertCheck(
                records,
                fields
            );
            if (insertArray) {
                for (const item of insertArray) {
                    await createDefaultInsert(
                        resource ?? table,
                        item,
                        customConnection
                    );
                }
            }
            if (deleteArray) {
                for (const item of deleteArray) {
                    await deleteDefaultInsert(
                        resource ?? table,
                        "id",
                        item.id,
                        customConnection
                    );
                }
            }
        }
    }
}

/**
 *
 * @param {import("@hubsome/types").DatabaseTablesDefinition} tables
 * @param {import("@hubsome/types").ResourceTemplate} template
 * @param {import("mysql2/promise").Connection} [customConnection]
 * @returns {Promise<string[]>}
 */
async function getCustomResources(tables, template, customConnection) {
    const tablesExisting = await getAllTables(customConnection);
    return tablesExisting.filter(function (item) {
        return item !== "setup" && !(item in tables);
    });
}

/**
 *
 * @param {import("@hubsome/types").ResourceIdentifier} resource
 * @param {import("mysql2/promise").Connection} customConnection
 * @returns {Promise<import("@hubsome/types").Resource>}
 */
async function getCustomResourceData(resource, customConnection) {
    const [rows] = await (customConnection ?? connection).query(
        "SELECT * FROM resource WHERE code=?",
        [resource]
    );
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {import("@hubsome/types").ResourceIdentifier} resource
 * @param {import("mysql2/promise").Connection} customConnection
 * @returns {Promise<string[]>}
 */
async function getCustomFields(resource, customConnection) {
    const [rows] = await (customConnection ?? connection).query(
        "SELECT * FROM field WHERE resource=?",
        [resource]
    );
    return rows.length > 0
        ? rows.map(function (item) {
            return item.code;
        })
        : null;
}

/**
 *
 * @param {string} tableName
 * @param {import("mysql2/promise").Connection} [customConnection]
 * @returns
 */
async function tableExists(tableName, customConnection) {
    const [rows] = await (customConnection ?? connection).query(
        "SHOW TABLES LIKE ?",
        [tableName]
    );
    switch (rows.length) {
        case 0:
            return false;
        case 1:
            return true;
        default:
            throw "invalid result";
    }
}

/**
 *
 * @param {string} name
 * @param {import("mysql2/promise").Connection} customConnection
 * @returns {Promise<void>}
 */
async function createDatabase(name, customConnection) {
    await customConnection.query(
        "CREATE DATABASE IF NOT EXISTS ?? CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci",
        [name]
    );
}

/**
 *
 * @param {string} name
 * @param {import("mysql2/promise").Connection} customConnection
 * @returns {Promise<void>}
 */
async function useDatabase(name, customConnection) {
    await customConnection.query("USE ??", [name]);
}

/**
 *
 * @param {string} name
 * @param {import("mysql2/promise").Connection} customConnection
 * @returns {Promise<import("@hubsome/types").DatabaseFormat>}
 */
async function getDatabaseFormat(name, customConnection) {
    const [rows] = await (customConnection ?? connection).query(
        "SELECT * FROM INFORMATION_SCHEMA.SCHEMATA"
    );
    const schemaInformationDataset = rows.find(function (item) {
        return item.SCHEMA_NAME === name;
    });
    if (!schemaInformationDataset) {
        throw `no schema information found for ${name}`;
    }
    const schemaInformation = {
        character_set: schemaInformationDataset.DEFAULT_CHARACTER_SET_NAME,
        collation: schemaInformationDataset.DEFAULT_COLLATION_NAME
    };
    return schemaInformation;
}

/**
 *
 * @param {string} name
 * @param {import("mysql2/promise").Connection} customConnection
 * @returns
 */
async function updateDatabaseFormat(name, customConnection) {
    const { character_set, collation } = await getDatabaseFormat(
        name,
        customConnection
    );
    if (
        character_set === config.database.format.character_set &&
        collation === config.database.format.collation
    ) {
        console.log("character set and collation are up to date");
        return;
    }
    await (customConnection ?? connection).query(
        "ALTER DATABASE ?? CHARACTER SET ?? COLLATE ??",
        [
            name,
            config.database.format.character_set,
            config.database.format.collation
        ]
    );
}

/**
 * creates a table and creates the provided columns inside it
 * @param {string} tableName
 * @param {Object.<string,import("@hubsome/types").DatabaseColumnDefinition>} columns
 * @param {import("mysql2/promise").Connection} [customConnection]
 * @returns
 */
async function createTable(tableName, columns, customConnection) {
    const primaryKey = [];
    const uniqueKey = [];
    const lines = [];
    for (const item of Object.keys(columns)) {
        let string = `${item} ${columns[item].type}`;
        if (columns[item].unsigned) {
            string += " UNSIGNED";
        }
        if (columns[item].auto_increment) {
            string += " AUTO_INCREMENT";
            primaryKey.push(item);
        }
        if (columns[item].unique && !columns[item].auto_increment) {
            uniqueKey.push(item);
        }
        if (columns[item].default) {
            switch (columns[item].default) {
                case "CURRENT_TIMESTAMP":
                    string += ` DEFAULT ${columns[item].default}`;
                    break;
                default:
                    string += ` DEFAULT '${columns[item].default}'`;
                    break;
            }
        }
        if (columns[item].on_update) {
            string += ` ON UPDATE ${columns[item].on_update}`;
        }
        lines.push(string);
    }
    if (primaryKey.length > 0) {
        lines.push(`PRIMARY KEY (${primaryKey.join(", ")})`);
    }
    if (uniqueKey.length > 0) {
        lines.push(`UNIQUE (${uniqueKey.join(", ")})`);
    }
    const queryCompiled = "CREATE TABLE ?? (" + lines.join(`,\n`) + "\n)";
    const querySanitized = sanitizeQuery(queryCompiled);
    await (customConnection ?? connection).query(querySanitized, [tableName]);
}

/**
 * sanitizes an SQL query by checking for reserved keywords and escaping them
 * @param {string} query
 * @returns {string} the sanitized query
 */
function sanitizeQuery(query) {
    const querySanitized = query.replaceAll(
        /(?<=^|\s)(default|code)(?=\s)/gm,
        function (match) {
            return `\`${match}\``;
        }
    );
    return querySanitized;
}

/**
 *
 * @param {string} table
 * @param {object} insertObject
 * @param {import("mysql2/promise").Connection} [customConnection]
 * @returns
 */
async function createDefaultInsert(table, insertObject, customConnection) {
    await (customConnection ?? connection).query("INSERT INTO ?? SET ?", [
        table,
        insertObject
    ]);
}

/**
 * create a column in a specific table
 * @param {string} tableName
 * @param {import("@hubsome/types").DatabaseColumnDefinition} columnData
 * @param {import("mysql2/promise").Connection} [customConnection]
 * @returns {Promise<void>}
 */
async function createColumn(tableName, columnData, customConnection) {
    let queryString = `ALTER TABLE ?? ADD COLUMN ${columnData.name} ${columnData.type}`;
    if (columnData.unsigned) {
        queryString += " UNSIGNED";
    }
    if (columnData.auto_increment) {
        queryString += " AUTO INCREMENT";
    }
    if (columnData.default) {
        queryString += ` DEFAULT ${columnData.default}`;
    }
    if (columnData.on_update) {
        queryString += ` ON UPDATE ${columnData.on_update}`;
    }
    if (columnData.required) {
        queryString += ` NOT NULL`;
    }
    if (columnData.unique) {
        queryString += ` UNIQUE`;
    }
    const querySanitized = sanitizeQuery(queryString);
    await (customConnection ?? connection).query(querySanitized, [tableName]);
}

/**
 * @typedef {object} DatabaseMYSQLColumnDefinition
 * @property {string} name
 * @property {string} type
 */

/**
 * gets all column names from a specific table
 * @param {string} tableName
 * @param {import("mysql2/promise").Connection} [customConnection]
 * @returns {Promise<DatabaseMYSQLColumnDefinition[]>}
 */
async function getColumns(tableName, customConnection) {
    const [rows] = await (customConnection ?? connection).query(
        "SHOW COLUMNS FROM ??",
        [tableName]
    );
    switch (rows.length) {
        case 0:
            throw "no columns found";
        default:
            return rows.map(function(item) {
                return {
                    name: item["Field"],
                    type: item["Type"]
                }
            });
    }
}

/**
 * deletes a specific column from a specific table
 * @param {string} tableName
 * @param {string} columnName
 * @param {import("mysql2/promise").Connection} [customConnection]
 * @returns {Promise<void>}
 */
async function deleteColumn(tableName, columnName, customConnection) {
    try {
        await dropIndex(tableName, columnName);
    } catch (error) { }
    await (customConnection ?? connection).query(
        "ALTER TABLE ?? DROP COLUMN ??",
        [tableName, columnName]
    );
}

/**
 *
 * @param {string} tableName
 * @param {string} columnIdentifier
 * @param {any} valueIdentifier
 * @param {import("mysql2/promise").Connection} [customConnection]
 * @returns {Promise<void>}
 */
async function deleteDefaultInsert(
    tableName,
    columnIdentifier,
    valueIdentifier,
    customConnection
) {
    await (customConnection ?? connection).query("DELETE FROM ?? WHERE ??=?", [
        tableName,
        columnIdentifier,
        valueIdentifier
    ]);
}

/**
 *
 * @param {string} tableName
 * @param {string} columnName
 * @param {import("mysql2/promise").Connection} [customConnection]
 * @returns {Promise<void>}
 */
async function dropIndex(tableName, columnName, customConnection) {
    await (customConnection ?? connection).query(
        "ALTER TABLE ?? DROP INDEX ??",
        [tableName, columnName]
    );
}

/**
 * checks if a specific column exists in a specific table
 * @param {string} tableName
 * @param {object} columnData
 * @param {import("mysql2/promise").Connection} [customConnection]
 * @returns {Promise<boolean>}
 */
async function columnExists(tableName, columnData, customConnection) {
    const [rows] = await (customConnection ?? connection).query(
        "SHOW COLUMNS FROM ?? LIKE ?",
        [tableName, columnData.name]
    );
    switch (rows.length) {
        case 0:
            return false;
        case 1:
            return true;
        default:
            throw "invalid result";
    }
}

/**
 * gets all rows from a specific table
 * @param {string} tableName
 * @param {import("mysql2/promise").Connection} [customConnection]
 * @returns {Promise<[[], []] | null>}
 */
async function getAllRecords(tableName, customConnection) {
    const [rows, fields] = await (customConnection ?? connection).query(
        "SELECT * FROM ??",
        [tableName]
    );
    return rows.length > 0 ? [rows, fields] : null;
}

/**
 * gets all table names
 * @param {import("mysql2/promise").Connection} [customConnection]
 * @returns {Promise<string[]>}
 */
async function getAllTables(customConnection) {
    const [rows] = await (customConnection ?? connection).query("SHOW TABLES");
    return rows.map(function (item) {
        return Object.values(item).at(0);
    });
}

/**
 * renames a specific table to the provided new name
 * @param {string} nameOld
 * @param {string} nameNew
 * @param {import("mysql2/promise").Connection} [customConnection]
 * @returns {Promise<void>}
 */
async function renameTable(nameOld, nameNew, customConnection) {
    await (customConnection ?? connection).query("RENAME TABLE ?? TO ??", [
        nameOld,
        nameNew
    ]);
}

/**
 * deletes a specific table
 * @param {string} tableName
 * @param {import("mysql2/promise").Connection} [customConnection]
 * @returns {Promise<void>}
 */
async function deleteTable(tableName, customConnection) {
    await (customConnection ?? connection).query("DROP TABLE ??", [tableName]);
}

export { createTable, renameTable, deleteTable, getColumns, tableExists };
