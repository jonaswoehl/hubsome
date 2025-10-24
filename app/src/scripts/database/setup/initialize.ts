import type {
    CoreResource,
    DatabaseColumnDefinition,
    DatabaseConnectionOptions,
    DatabaseCoreTableDefinition,
    DatabaseCoreTableDefinitionList,
    DatabaseFormat,
    DatabaseResource,
    DatabaseTableDefinition,
    DatabaseTableDefinitionList,
    FieldRaw,
    Resource,
    ResourceIdentifier,
    ResourceRaw,
    ResourceTemplate
} from "@types";
import type { Connection, RowDataPacket } from "mysql2/promise";

import mysql from "mysql2/promise";

import connection, {
    connectionOptions
} from "@src/scripts/database/setup/connection.js";
import * as config from "@src/config.js";
import database from "@src/scripts/database/index.js";

export default async function (
    tables: DatabaseCoreTableDefinitionList,
    options: {
        simulate?: boolean;
        connection?: DatabaseConnectionOptions;
        internal: true;
        throw?: boolean;
    }
): Promise<void>;
export default async function (
    tables: DatabaseTableDefinitionList,
    options: {
        simulate?: boolean;
        connection: DatabaseConnectionOptions;
        internal?: boolean;
        throw?: boolean;
    }
): Promise<void>;
export default async function (
    tables: DatabaseCoreTableDefinitionList | DatabaseTableDefinitionList,
    options?: {
        /** if true, actions are only logged to the console but no changes are made to the database */
        simulate?: boolean;
        /** connection options to a database other than the core one can be passed in alongside the custom tables object */
        connection?: DatabaseConnectionOptions;
        /** indicates, wether the core database should be initialized, thus no tables input required in this case */
        internal?: boolean;
        /** wether an error should be logged or the whole function call should be exited */
        throw?: boolean;
    }
): Promise<void> {
    let {
        simulate = false,
        connection: customConnectionOptions = null,
        internal: internalCall = false,
        throw: throwOnError = false
    } = options ?? {};
    let tablesToUse:
        | DatabaseTableDefinitionList
        | DatabaseCoreTableDefinitionList =
        internalCall || !tables
            ? (database as unknown as DatabaseCoreTableDefinition)
            : tables;
    tablesToUse.api;
    let customConnection: Connection | undefined;
    if (customConnectionOptions) {
        const { database: database_name } = customConnectionOptions;
        customConnection = await mysql.createConnection({
            ...customConnectionOptions
            // database: undefined
        });
        await createDatabase(database_name, customConnection);
        await useDatabase(database_name, customConnection);
    }

    if (simulate) {
        const { character_set, collation } = await getDatabaseFormat(
            customConnectionOptions?.database ?? connectionOptions.database,
            customConnection
        );
        if (character_set !== config.database.format.character_set) {
            const message = `would update character set (${character_set} not matching required character set ${config.database.format.character_set})`;
            if (throwOnError) {
                throw message;
            }
            console.log(message);
        }
        if (collation !== config.database.format.collation) {
            const message = `would update collation (${collation} not matching required collation ${config.database.format.collation})`;
            if (throwOnError) {
                throw message;
            }
            console.log(message);
        }
    } else {
        await updateDatabaseFormat(
            customConnectionOptions?.database ?? connectionOptions.database,
            customConnection
        );
    }

    for (const table in tablesToUse) {
        if (internalCall) {
            switch (table as DatabaseResource) {
                case "setup":
                    continue;
                case "shared":
                    const customResources = await getCustomResources(
                        tablesToUse,
                        customConnection
                    );
                    for (const resource of customResources) {
                        const resourceData = await getCustomResourceData(
                            resource,
                            customConnection
                        );
                        if (!resourceData) {
                            if (simulate) {
                                console.log(`would delete table ${resource}`);
                                continue;
                            }
                            await deleteTable(resource, customConnection);
                            continue;
                        }
                        await checkTable(
                            resourceData.template,
                            resourceData.code
                        );
                    }
                    continue;
                default:
                    await checkTable(table as ResourceTemplate);
                    break;
            }
        }
    }

    async function checkTable(
        table: ResourceTemplate,
        resource?: string
    ): Promise<void> {
        const tableSetupInformation = internalCall
            ? (tablesToUse as DatabaseCoreTableDefinitionList)[table].setup
            : (tablesToUse as DatabaseTableDefinitionList)[table];
        if (!tableSetupInformation) {
            throw "unable to get table setup information";
        }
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
                if (throwOnError) {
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
            if (!columns[name]) {
                throw `can not find column ${name} in actual columns`;
            }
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
                if (throwOnError) {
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
                const passes = await deleteColumnCheck(name);
                if (!passes) {
                    continue;
                }
            }
            if (resource) {
                const resourceFields = await getCustomFields(
                    resource,
                    customConnection
                );
                if (!resourceFields || resourceFields.includes(item.name)) {
                    continue;
                }
            }
            if (simulate) {
                const message = `would delete column ${name} from table ${resource ?? table}`;
                if (throwOnError) {
                    throw message;
                }
                console.log(message);
                continue;
            }
            await deleteColumn(resource ?? table, item.name, customConnection);
        }
        if (
            inserts &&
            defaultInsertCheck &&
            typeof defaultInsertCheck === "function"
        ) {
            const [records] = (await getAllRecords(
                resource ?? table,
                customConnection
            )) ?? [null, null];
            const [insertArray, deleteArray] =
                await defaultInsertCheck(records);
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

async function getCustomResources(
    tables: DatabaseTableDefinitionList | DatabaseCoreTableDefinitionList,
    customConnection?: Connection
): Promise<string[]> {
    const tablesExisting = await getAllTables(customConnection);
    return tablesExisting.filter(function (item) {
        return item !== "setup" && !(item in tables);
    });
}

async function getCustomResourceData(
    resource: ResourceIdentifier,
    customConnection?: Connection
): Promise<ResourceRaw | null> {
    const [rows] = await (customConnection ?? connection).query<ResourceRaw[]>(
        "SELECT * FROM resource WHERE code=?",
        [resource]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
}

async function getCustomFields(
    resource: ResourceIdentifier,
    customConnection?: Connection
): Promise<FieldRaw["code"][] | null> {
    const [rows] = await (customConnection ?? connection).query<FieldRaw[]>(
        "SELECT * FROM field WHERE resource=?",
        [resource]
    );
    return rows.length > 0
        ? rows.map(function (item) {
              return item.code;
          })
        : null;
}

export async function tableExists(
    tableName: string,
    customConnection?: Connection
): Promise<boolean> {
    const [rows] = await (customConnection ?? connection).query<
        RowDataPacket[]
    >("SHOW TABLES LIKE ?", [tableName]);
    switch (rows.length) {
        case 0:
            return false;
        case 1:
            return true;
        default:
            throw "invalid result";
    }
}

async function createDatabase(
    name: string,
    customConnection: Connection
): Promise<void> {
    await customConnection.query(
        "CREATE DATABASE IF NOT EXISTS ?? CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci",
        [name]
    );
}

async function useDatabase(
    name: string,
    customConnection: Connection
): Promise<void> {
    await customConnection.query("USE ??", [name]);
}

async function getDatabaseFormat(
    name: string,
    customConnection?: Connection
): Promise<DatabaseFormat> {
    const [rows] = await (customConnection ?? connection).query<
        RowDataPacket[]
    >("SELECT * FROM INFORMATION_SCHEMA.SCHEMATA");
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

async function updateDatabaseFormat(
    name: string,
    customConnection?: Connection
): Promise<void> {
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
 */
export async function createTable(
    tableName: string,
    columns: Record<string, DatabaseColumnDefinition>,
    customConnection?: Connection
): Promise<void> {
    const primaryKey = [];
    const uniqueKey = [];
    const lines = [];
    for (const item of Object.keys(columns)) {
        if (!columns[item]) {
            throw `column name not found for ${item}`;
        }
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
 */
function sanitizeQuery(query: string): string {
    const querySanitized = query.replaceAll(
        /(?<=^|\s)(default|code|unique)(?=\s)/gm,
        function (match) {
            return `\`${match}\``;
        }
    );
    return querySanitized;
}

async function createDefaultInsert(
    table: string,
    insertObject: Record<string, any>,
    customConnection?: Connection
): Promise<void> {
    await (customConnection ?? connection).query("INSERT INTO ?? SET ?", [
        table,
        insertObject
    ]);
}

/**
 * create a column in a specific table
 */
async function createColumn(
    tableName: string,
    columnData: DatabaseColumnDefinition,
    customConnection?: Connection
) {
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
 * gets all column names from a specific table
 */
export async function getColumns(
    tableName: string,
    customConnection?: Connection
): Promise<
    {
        name: string;
        type: string;
    }[]
> {
    const [rows] = await (customConnection ?? connection).query<
        RowDataPacket[]
    >("SHOW COLUMNS FROM ??", [tableName]);
    switch (rows.length) {
        case 0:
            throw "no columns found";
        default:
            return rows.map(function (item) {
                return {
                    name: item["Field"],
                    type: item["Type"]
                };
            });
    }
}

/**
 * deletes a specific column from a specific table
 */
async function deleteColumn(
    tableName: string,
    columnName: string,
    customConnection?: Connection
): Promise<void> {
    try {
        await dropIndex(tableName, columnName);
    } catch (error) {}
    await (customConnection ?? connection).query(
        "ALTER TABLE ?? DROP COLUMN ??",
        [tableName, columnName]
    );
}

async function deleteDefaultInsert(
    tableName: string,
    columnIdentifier: string,
    valueIdentifier: any,
    customConnection?: Connection
): Promise<void> {
    await (customConnection ?? connection).query("DELETE FROM ?? WHERE ??=?", [
        tableName,
        columnIdentifier,
        valueIdentifier
    ]);
}

async function dropIndex(
    tableName: string,
    columnName: string,
    customConnection?: Connection
) {
    await (customConnection ?? connection).query(
        "ALTER TABLE ?? DROP INDEX ??",
        [tableName, columnName]
    );
}

/**
 * checks if a specific column exists in a specific table
 */
async function columnExists(
    tableName: string,
    columnData: DatabaseColumnDefinition,
    customConnection?: Connection
): Promise<boolean> {
    const [rows] = await (customConnection ?? connection).query<
        RowDataPacket[]
    >("SHOW COLUMNS FROM ?? LIKE ?", [tableName, columnData.name]);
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
 */
async function getAllRecords(
    tableName: string,
    customConnection?: Connection
): Promise<[Record<string, any>[], Record<string, any>[]] | null> {
    const [rows, fields] = await (customConnection ?? connection).query<
        RowDataPacket[]
    >("SELECT * FROM ??", [tableName]);
    return rows.length > 0 ? [rows, fields] : null;
}

/**
 * gets all table names
 */
async function getAllTables(customConnection?: Connection): Promise<string[]> {
    const [rows] = await (customConnection ?? connection).query<
        RowDataPacket[]
    >("SHOW TABLES");
    return rows.map(function (item) {
        return Object.values(item).at(0);
    });
}

/**
 * renames a specific table to the provided new name
 */
export async function renameTable(
    nameOld: string,
    nameNew: string,
    customConnection?: Connection
): Promise<void> {
    await (customConnection ?? connection).query("RENAME TABLE ?? TO ??", [
        nameOld,
        nameNew
    ]);
}

/**
 * deletes a specific table
 */
export async function deleteTable(
    tableName: string,
    customConnection?: Connection
): Promise<void> {
    await (customConnection ?? connection).query("DROP TABLE ??", [tableName]);
}
