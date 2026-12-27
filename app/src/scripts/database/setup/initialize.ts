import type { Client, PoolClient } from "pg";

import type {
    DatabaseColumnDefinition,
    DatabasePoolConnectionOptions,
    DatabaseCoreTableDefinition,
    DatabaseCoreTableDefinitionList,
    DatabaseFormat,
    DatabaseIndexDefinition,
    DatabaseResource,
    DatabaseTableDefinition,
    DatabaseTableDefinitionList,
    FieldRaw,
    ResourceIdentifier,
    ResourceRaw,
    ResourceTemplate
} from "@types";

import format from "pg-format";

import connection, {
    connectionOptions,
    createConnection
} from "@src/scripts/database/setup/connection.js";
import * as config from "@src/config.js";
import database from "@src/scripts/database/index.js";
import * as issuer from "@src/scripts/database/setup/issuer.js";

export default async function (
    tables: DatabaseCoreTableDefinitionList,
    options: {
        simulate?: boolean;
        connection?: DatabasePoolConnectionOptions;
        internal: true;
        throw?: boolean;
    }
): Promise<void>;
export default async function (
    tables: DatabaseTableDefinitionList,
    options: {
        simulate?: boolean;
        connection: DatabasePoolConnectionOptions;
        internal?: boolean;
        throw?: boolean;
    }
): Promise<void>;
export default async function (
    tables: DatabaseCoreTableDefinitionList | DatabaseTableDefinitionList,
    options?: {
        simulate?: boolean;
        connection?: DatabasePoolConnectionOptions;
        internal?: boolean;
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
    let customConnection: any;
    if (customConnectionOptions) {
        const { database: database_name } = customConnectionOptions;
        // In PostgreSQL, database creation needs to connect to database "postgres" first
        const pgTempConnection = await createConnection({
            ...customConnectionOptions,
            database: "postgres"
        });
        if (simulate) {
            // a dry run creates nothing - and a database that is not there has nothing to check yet
            const exists = await databaseExists(database_name, pgTempConnection);
            await pgTempConnection.end();
            if (!exists) {
                const message = `would create database ${database_name}`;
                if (throwOnError) {
                    throw message;
                }
                console.log(message);
                return;
            }
        } else {
            await createDatabase(database_name, pgTempConnection);
            await pgTempConnection.end();
        }

        customConnection = await createConnection(customConnectionOptions);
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

    // every table with issuer columns - also those of custom resources and extensions
    if (!simulate) {
        await issuer.ensure(customConnection);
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
        // with the issuer resource columns, which the column sync below would delete otherwise
        const columns = issuer.withColumns(structuredClone(tableSetupInformation.column));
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
            await createIndexes(resource ?? table, tableSetupInformation.index ?? [], false, throwOnError, customConnection);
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
        // before the sync below, which would drop the old column and add the new one empty
        await renameColumns(
            resource ?? table,
            tableSetupInformation.columnRenamed,
            { simulate, throw: throwOnError },
            customConnection
        );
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
        await relaxRequiredColumns(
            resource ?? table,
            columns,
            { simulate, throw: throwOnError },
            customConnection
        );
        const columnsExisting = await getColumns(
            resource ?? table,
            customConnection
        );

        for (const item of columnsExisting) {
            const { name } = item;
            if (name in columns) {
                continue;
            }
            if (!await columnDeletable(name, deleteColumnCheck, resource, customConnection)) {
                continue;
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

        const uniqueConstraints = await getUniqueConstraints(
            resource ?? table,
            customConnection
        );
        const validUniqueColumns = new Set<string>();
        for (const constraint of uniqueConstraints) {
            const columnName = constraint.columns[0];
            const columnDefinition = columnName
                ? columns[columnName]
                : undefined;
            const shouldExist =
                constraint.columns.length === 1 &&
                !!columnDefinition?.unique &&
                !columnDefinition?.auto_increment;
            if (shouldExist && columnName) {
                validUniqueColumns.add(columnName);
                continue;
            }
            if (simulate) {
                const message = `would delete constraint ${constraint.name} from table ${resource ?? table}`;
                if (throwOnError) {
                    throw message;
                }
                console.log(message);
                continue;
            }
            await deleteConstraint(
                resource ?? table,
                constraint.name,
                customConnection
            );
        }
        // a primary key of one column makes it unique already
        const primaryKey = await getPrimaryKeyColumns(resource ?? table, customConnection);
        const primaryKeyColumns = primaryKey.length === 1 ? primaryKey : [];
        for (const name in columns) {
            const columnDefinition = columns[name];
            if (!columnDefinition?.unique || columnDefinition.auto_increment) {
                continue;
            }
            if (validUniqueColumns.has(name) || primaryKeyColumns.includes(name)) {
                continue;
            }
            if (simulate) {
                const message = `would create unique constraint on column ${name} in table ${resource ?? table}`;
                if (throwOnError) {
                    throw message;
                }
                console.log(message);
                continue;
            }
            try {
                await createUniqueConstraint(
                    resource ?? table,
                    name,
                    customConnection
                );
            } catch (err: any) {
                if (err?.code !== "23505") {
                    throw err;
                }
                const message = `could not create unique constraint on column ${name} in table ${resource ?? table}: duplicate values exist (${err.detail ?? "no detail"})`;
                if (throwOnError) {
                    throw message;
                }
                console.log(message);
            }
        }
        const primaryKeyColumn = Object.keys(columns).find(function (name) {
            return !!columns[name]?.auto_increment;
        });
        if (
            primaryKeyColumn &&
            !(await hasPrimaryKey(resource ?? table, customConnection))
        ) {
            if (simulate) {
                const message = `would create primary key on column ${primaryKeyColumn} in table ${resource ?? table}`;
                if (throwOnError) {
                    throw message;
                }
                console.log(message);
            } else {
                try {
                    await createPrimaryKey(
                        resource ?? table,
                        primaryKeyColumn,
                        customConnection
                    );
                } catch (err: any) {
                    if (err?.code !== "23505" && err?.code !== "23502") {
                        throw err;
                    }
                    const message = `could not create primary key on column ${primaryKeyColumn} in table ${resource ?? table}: duplicate or missing values exist (${err.detail ?? "no detail"})`;
                    if (throwOnError) {
                        throw message;
                    }
                    console.log(message);
                }
            }
        }
        await createIndexes(
            resource ?? table,
            tableSetupInformation.index ?? [],
            simulate,
            throwOnError,
            customConnection
        );
        if (
            inserts &&
            defaultInsertCheck &&
            typeof defaultInsertCheck === "function"
        ) {
            const records = await getAllRecords(
                resource ?? table,
                customConnection
            );
            const [insertArray, deleteArray] =
                await defaultInsertCheck(records);
            if (simulate) {
                // the records the defaults are synced with - e.g. a setting is replaced by one that
                // has the keys added since, so it shows up as deleted and inserted
                for (const item of deleteArray ?? []) {
                    const message = `would delete record ${describeRecord(item)} from table ${resource ?? table}`;
                    if (throwOnError) {
                        throw message;
                    }
                    console.log(message);
                }
                for (const item of insertArray ?? []) {
                    const message = `would insert record ${describeRecord(item)} into table ${resource ?? table}`;
                    if (throwOnError) {
                        throw message;
                    }
                    console.log(message);
                }
                return;
            }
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
    customConnection?: Client
): Promise<string[]> {
    const tablesExisting = await getAllTables(customConnection);
    return tablesExisting.filter(function (item) {
        return item !== "setup" && !(item in tables);
    });
}

async function getCustomResourceData(
    resource: ResourceIdentifier,
    customConnection?: Client
): Promise<ResourceRaw | null> {
    const result = await ((customConnection ?? connection)).query<ResourceRaw>(
        "SELECT * FROM resource WHERE code = $1",
        [resource]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

async function getCustomFields(
    resource: ResourceIdentifier,
    customConnection?: Client
): Promise<FieldRaw["code"][] | null> {
    const result = await ((customConnection ?? connection)).query<FieldRaw>(
        "SELECT * FROM field WHERE resource = $1",
        [resource]
    );
    return result.rows.length > 0
        ? result.rows.map(function (item: FieldRaw) {
              return item.code;
          })
        : null;
}

/**
 * creates the indexes of a table definition that do not exist yet
 */
export async function createIndexes(
    tableName: string,
    indexes: DatabaseIndexDefinition[],
    simulate: boolean,
    throwOnError: boolean,
    customConnection?: Client
): Promise<void> {
    for (const { name: nameDefined, column, unique } of indexes) {
        // postgres cuts identifiers at 63 characters - the name is looked up the way it is stored
        const name = (nameDefined ?? `${tableName}_${column.join("_")}`).slice(0, 63);
        const result = await (customConnection ?? connection).query(
            "SELECT 1 FROM pg_indexes WHERE schemaname = current_schema() AND indexname = $1",
            [name]
        );
        if (result.rows.length > 0) {
            continue;
        }
        if (simulate) {
            const message = `would create index ${name} on table ${tableName}`;
            if (throwOnError) {
                throw message;
            }
            console.log(message);
            continue;
        }
        try {
            await (customConnection ?? connection).query(
                format(`CREATE ${unique ? "UNIQUE " : ""}INDEX IF NOT EXISTS %I ON %I (%I)`, name, tableName, column)
            );
        } catch (err: any) {
            if (err?.code !== "23505") {
                throw err;
            }
            const message = `could not create unique index ${name} on table ${tableName}: duplicate values exist (${err.detail ?? "no detail"})`;
            if (throwOnError) {
                throw message;
            }
            console.log(message);
        }
    }
}

async function hasPrimaryKey(
    tableName: string,
    customConnection?: Client
): Promise<boolean> {
    const result = await (customConnection ?? connection).query(
        `SELECT 1 FROM information_schema.table_constraints WHERE table_schema = 'public' AND table_name = $1 AND constraint_type = 'PRIMARY KEY'`,
        [tableName]
    );
    return result.rows.length > 0;
}

async function getPrimaryKeyColumns(
    tableName: string,
    customConnection?: Client
): Promise<string[]> {
    const result = await (customConnection ?? connection).query<{ column_name: string }>(
        `SELECT kcu.column_name
         FROM information_schema.table_constraints tc
         JOIN information_schema.key_column_usage kcu
           ON tc.constraint_name = kcu.constraint_name
           AND tc.table_schema = kcu.table_schema
           AND tc.table_name = kcu.table_name
         WHERE tc.table_schema = 'public'
           AND tc.table_name = $1
           AND tc.constraint_type = 'PRIMARY KEY'`,
        [tableName]
    );
    return result.rows.map(item => item.column_name);
}

async function createPrimaryKey(
    tableName: string,
    columnName: string,
    customConnection?: Client
): Promise<void> {
    await (customConnection ?? connection).query(
        format("ALTER TABLE %I ADD PRIMARY KEY (%I)", tableName, columnName)
    );
}

export async function tableExists(
    tableName: string,
    customConnection?: Client
): Promise<boolean> {
    const result = await ((customConnection ?? connection)).query<any>(
        `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name = $1`,
        [tableName]
    );
    return result.rows.length === 1;
}

async function createDatabase(
    name: string,
    customConnection: any
): Promise<void> {
    try {
        await customConnection.query(`CREATE DATABASE "${name.replace(/"/g, '""')}"`);
    } catch (err: any) {
        if (err.code !== "42P04") {
            throw err;
        }
    }
}

async function databaseExists(
    name: string,
    customConnection: any
): Promise<boolean> {
    const result = await customConnection.query("SELECT 1 FROM pg_database WHERE datname = $1", [name]);
    return result.rows.length > 0;
}

/** how a record is named in the log of a dry run - by what tells it apart, e.g. `core/terminology` of a setting */
function describeRecord(record: Record<string, any>): string {
    if (record.kind && record.type) {
        return `${record.kind}/${record.type}`;
    }
    for (const key of ["code", "slug", "name", "uuid", "id"]) {
        if (record[key] !== undefined && record[key] !== null) {
            return `${key} ${record[key]}`;
        }
    }
    return JSON.stringify(record).slice(0, 100);
}

async function getDatabaseFormat(
    name: string,
    customConnection?: Client
): Promise<DatabaseFormat> {
    return {
        character_set: config.database.format.character_set,
        collation: config.database.format.collation
    };
}

async function updateDatabaseFormat(
    name: string,
    customConnection?: Client
): Promise<void> {
    console.log("character set and collation are up to date");
}

async function createUpdateTrigger(
    tableName: string,
    columnName: string,
    customConnection?: Client
): Promise<void> {
    const triggerFnName = `update_${tableName}_${columnName}_fn`;
    const triggerName = `update_${tableName}_${columnName}_trg`;
    
    await ((customConnection ?? connection)).query(`
        CREATE OR REPLACE FUNCTION "${triggerFnName}"()
        RETURNS TRIGGER AS $$
        BEGIN
            NEW."${columnName}" = NOW();
            RETURN NEW;
        END;
        $$ language 'plpgsql';
    `);
    
    await ((customConnection ?? connection)).query(`
        DROP TRIGGER IF EXISTS "${triggerName}" ON "${tableName}";
    `);
    
    await ((customConnection ?? connection)).query(`
        CREATE TRIGGER "${triggerName}"
        BEFORE UPDATE ON "${tableName}"
        FOR EACH ROW
        EXECUTE FUNCTION "${triggerFnName}"();
    `);
}

export async function createTable(
    tableName: string,
    columns: Record<string, DatabaseColumnDefinition>,
    customConnection?: Client
): Promise<void> {
    const primaryKey: string[] = [];
    const uniqueColumns: string[] = [];
    const lines: string[] = [];
    const onUpdateColumns: string[] = [];

    for (const item of Object.keys(columns)) {
        if (!columns[item]) {
            throw `column name not found for ${item}`;
        }
        let colType = columns[item].type;
        const upper = colType.toUpperCase();

        if (columns[item].auto_increment) {
            primaryKey.push(item);
            if (upper.startsWith("SMALLINT")) {
                colType = "SMALLSERIAL";
            } else if (upper.startsWith("BIGINT")) {
                colType = "BIGSERIAL";
            } else {
                colType = "SERIAL";
            }
        } else {
            if (upper.startsWith("INT") || upper.startsWith("INTEGER")) {
                colType = "INTEGER";
            } else if (upper.startsWith("SMALLINT")) {
                colType = "SMALLINT";
            } else if (upper.startsWith("TINYINT")) {
                colType = "SMALLINT";
            } else if (upper.startsWith("DATETIME")) {
                colType = "TIMESTAMP";
            }
        }

        let string = `"${item}" ${colType}`;

        if (columns[item].unique && !columns[item].auto_increment) {
            uniqueColumns.push(item);
        }
        if (columns[item].default !== undefined && columns[item].default !== null) {
            if (columns[item].default === "CURRENT_TIMESTAMP") {
                string += ` DEFAULT CURRENT_TIMESTAMP`;
            } else {
                if (colType.toUpperCase() === "BOOLEAN") {
                    if (columns[item].default === 0 || columns[item].default === "0") {
                        string += " DEFAULT FALSE";
                    } else if (columns[item].default === 1 || columns[item].default === "1") {
                        string += " DEFAULT TRUE";
                    } else {
                        string += ` DEFAULT ${columns[item].default}`;
                    }
                } else {
                    string += ` DEFAULT '${columns[item].default}'`;
                }
            }
        }
        if (columns[item].required) {
            string += ` NOT NULL`;
        }
        lines.push(string);

        if (columns[item].on_update === "CURRENT_TIMESTAMP") {
            onUpdateColumns.push(item);
        }
    }
    if (primaryKey.length > 0) {
        lines.push(`PRIMARY KEY (${primaryKey.map(k => `"${k}"`).join(", ")})`);
    }
    for (const item of uniqueColumns) {
        lines.push(`UNIQUE ("${item}")`);
    }
    const queryCompiled = `CREATE TABLE "${tableName}" (\n` + lines.join(`,\n`) + "\n)";
    await ((customConnection ?? connection)).query(queryCompiled);

    for (const col of onUpdateColumns) {
        await createUpdateTrigger(tableName, col, customConnection);
    }
}

async function createDefaultInsert(
    table: string,
    insertObject: Record<string, any>,
    customConnection?: Client
): Promise<void> {
    // extract column names
    const keys = Object.keys(insertObject);
    
    // extract insert values in same order
    // arrays and objects as stringified JSON, as %L formats nested arrays as closure-list und every object inside as jsonb: `[{…}]` becomes `({…}::jsonb)`
    const values = Object.values(insertObject).map(value =>
        value !== null && typeof value === "object" && !(value instanceof Date)
            ? JSON.stringify(value)
            : value
    );

    // build the sql statement
    const sql = format(
        "INSERT INTO %I (%I) VALUES (%L)", 
        table, 
        keys, 
        values
    );
    await (customConnection ?? connection).query(sql);
}

export async function createColumn(
    tableName: string,
    columnData: DatabaseColumnDefinition,
    customConnection?: Client
) {
    if (!columnData.name) {
        throw "column name not found";
    }
    let colType = columnData.type;
    const upper = colType.toUpperCase();

    if (columnData.auto_increment) {
        if (upper.startsWith("SMALLINT")) {
            colType = "SMALLSERIAL";
        } else if (upper.startsWith("BIGINT")) {
            colType = "BIGSERIAL";
        } else {
            colType = "SERIAL";
        }
    } else {
        if (upper.startsWith("INT") || upper.startsWith("INTEGER")) {
            colType = "INTEGER";
        } else if (upper.startsWith("SMALLINT")) {
            colType = "SMALLINT";
        } else if (upper.startsWith("TINYINT")) {
            colType = "SMALLINT";
        } else if (upper.startsWith("DATETIME")) {
            colType = "TIMESTAMP";
        }
    }

    let queryString = `ALTER TABLE "${tableName}" ADD COLUMN "${columnData.name}" ${colType}`;
    if (columnData.default !== undefined && columnData.default !== null) {
        if (columnData.default === "CURRENT_TIMESTAMP") {
            queryString += ` DEFAULT CURRENT_TIMESTAMP`;
        } else {
            if (colType.toUpperCase() === "BOOLEAN") {
                if (columnData.default === 0 || columnData.default === "0") {
                    queryString += " DEFAULT FALSE";
                } else if (columnData.default === 1 || columnData.default === "1") {
                    queryString += " DEFAULT TRUE";
                } else {
                    queryString += ` DEFAULT ${columnData.default}`;
                }
            } else {
                queryString += ` DEFAULT '${columnData.default}'`;
            }
        }
    }
    if (columnData.required) {
        queryString += ` NOT NULL`;
    }
    if (columnData.unique) {
        queryString += ` UNIQUE`;
    }
    await ((customConnection ?? connection)).query(queryString);

    if (columnData.on_update === "CURRENT_TIMESTAMP") {
        await createUpdateTrigger(tableName, columnData.name, customConnection);
    }
}

export async function getColumns(
    tableName: string,
    customConnection?: Client
): Promise<
    {
        name: string;
        type: string;
    }[]
> {
    const result = await ((customConnection ?? connection)).query<any>(
        `SELECT column_name AS "Field", data_type AS "Type" FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1`,
        [tableName]
    );
    // if (result.rows.length === 0) {
    //     throw "no columns found";
    // }
    return result.rows.map(item => {
        return {
            name: item["Field"],
            type: item["Type"]
        };
    });
}

/**
 * whether a column that is not part of the table definition may be dropped: the `deleteColumnCheck` of the
 * definition passes and, for a custom resource, the resource has fields and none of them uses the column.
 * shared by the column sync of database:sanitize and the dropped columns of database:prepare, so both decide
 * alike
 */
export async function columnDeletable(
    name: string,
    deleteColumnCheck: DatabaseTableDefinition["deleteColumnCheck"],
    resource?: string,
    customConnection?: Client
): Promise<boolean> {
    if (deleteColumnCheck && !await deleteColumnCheck(name)) {
        return false;
    }
    if (resource) {
        const resourceFields = await getCustomFields(resource, customConnection);
        if (!resourceFields || resourceFields.includes(name)) {
            return false;
        }
    }
    return true;
}

export async function deleteColumn(
    tableName: string,
    columnName: string,
    customConnection?: Client
): Promise<void> {
    await ((customConnection ?? connection)).query(
        `ALTER TABLE "${tableName}" DROP COLUMN "${columnName}" CASCADE`
    );
}

async function deleteDefaultInsert(
    tableName: string,
    columnIdentifier: string,
    valueIdentifier: any,
    customConnection?: Client
): Promise<void> {
    await ((customConnection ?? connection)).query(format("DELETE FROM %I WHERE %I = $1", tableName, columnIdentifier), [valueIdentifier]);
}

async function getUniqueConstraints(
    tableName: string,
    customConnection?: Client
): Promise<{ name: string; columns: string[] }[]> {
    const result = await ((customConnection ?? connection)).query<{
        constraint_name: string;
        column_name: string;
    }>(
        `SELECT tc.constraint_name, kcu.column_name
         FROM information_schema.table_constraints tc
         JOIN information_schema.key_column_usage kcu
           ON tc.constraint_name = kcu.constraint_name
           AND tc.table_schema = kcu.table_schema
         WHERE tc.table_schema = 'public'
           AND tc.table_name = $1
           AND tc.constraint_type = 'UNIQUE'
         ORDER BY kcu.ordinal_position`,
        [tableName]
    );
    const constraints = new Map<string, string[]>();
    for (const row of result.rows) {
        const columns = constraints.get(row.constraint_name) ?? [];
        columns.push(row.column_name);
        constraints.set(row.constraint_name, columns);
    }
    return Array.from(constraints.entries()).map(([name, columns]) => ({
        name,
        columns
    }));
}

async function createUniqueConstraint(
    tableName: string,
    columnName: string,
    customConnection?: Client
): Promise<void> {
    await ((customConnection ?? connection)).query(
        `ALTER TABLE "${tableName}" ADD UNIQUE ("${columnName}")`
    );
}

async function deleteConstraint(
    tableName: string,
    constraintName: string,
    customConnection?: Client
): Promise<void> {
    await ((customConnection ?? connection)).query(
        `ALTER TABLE "${tableName}" DROP CONSTRAINT "${constraintName}"`
    );
}

export async function columnExists(
    tableName: string,
    columnData: DatabaseColumnDefinition,
    customConnection?: Client
): Promise<boolean> {
    const result = await ((customConnection ?? connection)).query<any[]>(
        `SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1 AND column_name = $2`,
        [tableName, columnData.name]
    );
    return result.rows.length === 1;
}

/**
 * allows null again in the columns whose definition no longer requires a value: a column created while it was
 * `required` keeps its NOT NULL otherwise, as the sync adds and drops columns but never changes one - and an insert
 * without the value fails on an older database only (e.g. the description of a payment method). the columns of the
 * primary key (`auto_increment`) are left alone. returns the columns changed (or that would be, when simulating), so
 * this is safe on every start. shared by database:sanitize and database:prepare
 */
export async function relaxRequiredColumns(
    tableName: string,
    columns: Record<string, DatabaseColumnDefinition>,
    options: { simulate?: boolean; throw?: boolean } = {},
    customConnection?: Client
): Promise<string[]> {
    const { simulate = false, throw: throwOnError = false } = options;
    const result = await ((customConnection ?? connection)).query<{ column_name: string }>(
        "SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1 AND is_nullable = 'NO'",
        [tableName]
    );
    const relaxed: string[] = [];
    for (const { column_name: name } of result.rows) {
        const definition = columns[name];
        if (!definition || definition.required || definition.auto_increment) {
            continue;
        }
        if (simulate) {
            const message = `would allow null in column ${name} of table ${tableName}`;
            if (throwOnError) {
                throw message;
            }
            console.log(message);
            relaxed.push(name);
            continue;
        }
        await ((customConnection ?? connection)).query(
            format("ALTER TABLE %I ALTER COLUMN %I DROP NOT NULL", tableName, name)
        );
        relaxed.push(name);
    }
    return relaxed;
}

/**
 * renames the columns an update of hubsome renamed (`columnRenamed` of a table definition) with their data - only
 * where the old column exists and the new one does not yet, so this is safe on every start. shared by
 * database:sanitize and database:prepare
 */
export async function renameColumns(
    tableName: string,
    renamed: DatabaseTableDefinition["columnRenamed"],
    options?: { simulate?: boolean; throw?: boolean },
    customConnection?: Client
): Promise<string[]> {
    const done: string[] = [];
    for (const [nameOld, nameNew] of Object.entries(renamed ?? {})) {
        if (
            !await columnExists(tableName, { type: "", name: nameOld }, customConnection) ||
            await columnExists(tableName, { type: "", name: nameNew }, customConnection)
        ) {
            continue;
        }
        if (options?.simulate) {
            const message = `would rename column ${nameOld} to ${nameNew} in table ${tableName}`;
            if (options.throw) {
                throw message;
            }
            console.log(message);
            continue;
        }
        await ((customConnection ?? connection)).query(
            format("ALTER TABLE %I RENAME COLUMN %I TO %I", tableName, nameOld, nameNew)
        );
        done.push(`${tableName}.${nameOld}`);
    }
    return done;
}

async function getAllRecords(
    tableName: string,
    customConnection?: Client
): Promise<Record<string, any>[] | null> {
    const result = await ((customConnection ?? connection)).query<Record<string,any>>(
        `SELECT * FROM "${tableName.replace(/"/g, '""')}"`
    );
    return result.rows.length > 0 ? result.rows : null;
}

async function getAllTables(customConnection?: Client): Promise<string[]> {
    const result = await ((customConnection ?? connection)).query<{ table_name: string }>(
        `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'`
    );
    return result.rows.map(item => item.table_name);
}

/**
 * renames a table along with its indexes - under their old names, a new table of the old name would go without its own
 */
export async function renameTable(
    nameOld: string,
    nameNew: string,
    customConnection?: Client | PoolClient
): Promise<void> {
    const conn = customConnection ?? connection;
    await conn.query(format("ALTER TABLE %I RENAME TO %I", nameOld, nameNew));
    const { rows } = await conn.query<{ indexname: string }>(
        "SELECT indexname FROM pg_indexes WHERE schemaname = current_schema() AND tablename = $1 AND starts_with(indexname, $2 || '_')",
        [nameNew, nameOld]
    );
    for (const { indexname } of rows) {
        const name = (nameNew + indexname.slice(nameOld.length)).slice(0, 63);
        const taken = await conn.query("SELECT 1 FROM pg_class WHERE relname = $1 AND relnamespace = current_schema()::regnamespace", [name]);
        if (taken.rows.length === 0) {
            await conn.query(format("ALTER INDEX %I RENAME TO %I", indexname, name));
        }
    }
}

export async function deleteTable(
    tableName: string,
    customConnection?: Client
): Promise<void> {
    await ((customConnection ?? connection)).query(
        `DROP TABLE "${tableName.replace(/"/g, '""')}"`
    );
}
