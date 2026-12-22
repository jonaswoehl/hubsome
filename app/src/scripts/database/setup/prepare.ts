/**
 * prepares the database for the start of the app without touching existing data: waits until the database
 * server accepts connections, creates the database if it is missing and initializes its tables if it is empty
 * (e.g. the first start of a docker container). a database with tables keeps them and their data - only the
 * tables, columns and settings an update of hubsome added are created, the columns it gave up are dropped, and the
 * columns it no longer requires a value of allow null again. other changes to existing tables are applied via database:sanitize
 */

import type { Client } from "pg";
import type { DatabaseCoreTableDefinitionList, DatabaseTableDefinition, PageInsert, TemplateInsert } from "@src/types/index.js";

import {
    connectionOptions,
    createConnection
} from "@src/scripts/database/setup/connection.js";
import initialize, {
    columnDeletable,
    columnExists,
    createColumn,
    createIndexes,
    createTable,
    deleteColumn,
    relaxRequiredColumns,
    renameColumns,
    tableExists
} from "@src/scripts/database/setup/initialize.js";
import * as config from "@src/config.js";
import * as issuer from "@src/scripts/database/setup/issuer.js";
import {
    assertMigrationFloor,
    createMigrationTable,
    markAllApplied,
    runMigrationsAutomatic
} from "@src/scripts/database/setup/migration.js";

const { host, port, user, password, database: name } = connectionOptions;

/**
 * connects to the database server, retrying until it accepts connections or the timeout is reached
 */
async function connectWhenReady(): Promise<Client> {
    const deadline = Date.now() + config.database.wait_timeout * 1000;
    while (true) {
        try {
            return await createConnection({ host, port, user, password, database: "postgres" });
        } catch (error) {
            if (Date.now() > deadline) {
                throw `database server ${host}:${port} not reachable within ${config.database.wait_timeout} seconds: ${error}`;
            }
            console.log(`waiting for database server ${host}:${port}`);
            await new Promise(resolve => setTimeout(resolve, 2000));
        }
    }
}

const server = await connectWhenReady();
try {
    await server.query(`CREATE DATABASE "${name.replace(/"/g, '""')}"`);
    console.log(`created database '${name}'`);
} catch (error: any) {
    // 42P04: the database exists already
    if (error.code !== "42P04") {
        throw error;
    }
}
await server.end();

const connection = await createConnection({ host, port, user, password, database: name });
// the settings are among the first tables created - without them the database has not been initialized yet
const initialized = await tableExists("setting", connection);

if (initialized) {
    console.log(`database '${name}' is initialized already`);
    // before anything changes: a database older than the migrations that are kept is refused
    await createMigrationTable(connection);
    await assertMigrationFloor(connection);
    await createAddedTables(connection);
    await renameRenamedColumns(connection);
    await createAddedColumns(connection);
    await relaxColumns(connection);
    await createAddedSettings(connection);
    await createAddedTemplates(connection);
    await createAddedComponents(connection);
    await createAddedPages(connection);
    // after the columns an update added, before the ones it gave up are dropped - a migration may still read them
    await runMigrationsAutomatic(connection);
    await removeDroppedColumns(connection);
    try {
        await reportUndefinedColumns(connection);
    } catch (error) {
        console.warn("unable to check for columns no definition names", error);
    }
    await connection.end();
} else {
    await connection.end();
    console.log(`initializing database '${config.database.connection.name}'`);
    const { default: database } = await import("@src/scripts/database/index.js");
    await initialize(database as unknown as DatabaseCoreTableDefinitionList, {
        internal: true
    });
    // created as the code describes it now - no migration is left to run on it
    const connectionInitialized = await createConnection({ host, port, user, password, database: name });
    await markAllApplied(connectionInitialized);
    await connectionInitialized.end();
    console.log(`database '${name}' initialized successfully`);
}
process.exit(0);

/**
 * creates the core tables an update of hubsome added - a table that exists is
 * never touched, so this is safe on every start. changes to existing tables stay with database:sanitize
 */
async function createAddedTables(client: Client): Promise<void> {
    const { default: database } = await import("@src/scripts/database/index.js");
    for (const [table, item] of Object.entries(database as Record<string, any>)) {
        const definition = item?.setup;
        // `shared` is the template of the custom resources, not a table of its own
        if (table === "shared" || table === "setup" || !definition?.column || await tableExists(table, client)) {
            continue;
        }
        await createTable(table, definition.column, client);
        if (Array.isArray(definition.index) && definition.index.length > 0) {
            await createIndexes(table, definition.index, false, true, client);
        }
        console.log(`created table '${table}', added by an update of hubsome`);
    }
}

/**
 * renames the columns an update of hubsome renamed (`columnRenamed` of a table definition) with their data, in the
 * table and in every custom resource built on it as template - before the columns are added, which would add the new
 * one empty. a table that has the new column already is left as it is, so this is safe on every start
 */
async function renameRenamedColumns(client: Client): Promise<void> {
    const { default: database } = await import("@src/scripts/database/index.js");
    for (const [table, item] of Object.entries(database as Record<string, any>)) {
        const definition = item?.setup as DatabaseTableDefinition | undefined;
        if (table === "setup" || !definition?.columnRenamed || Object.keys(definition.columnRenamed).length === 0) {
            continue;
        }
        // a custom resource is a table of its own with the columns of its template - `shared` is a template only
        const resourceAll = (await client.query<{ code: string }>(
            "SELECT code FROM resource WHERE template = $1 AND code <> $1",
            [table]
        )).rows.map(row => row.code);
        const targetAll = [...(table === "shared" ? [] : [table]), ...resourceAll];
        for (const target of targetAll) {
            if (!await tableExists(target, client)) {
                continue;
            }
            for (const column of await renameColumns(target, definition.columnRenamed, {}, client)) {
                console.log(`renamed column '${column}' to '${definition.columnRenamed[column.split(".").pop() ?? ""]}', renamed by an update of hubsome`);
            }
        }
    }
}

/**
 * creates the columns an update of hubsome added to an existing core table - a column with neither a
 * default nor null allowed can not be added to a table with rows, it is left to database:sanitize
 */
async function createAddedColumns(client: Client): Promise<void> {
    const { default: database } = await import("@src/scripts/database/index.js");
    for (const [template, item] of Object.entries(database as Record<string, any>)) {
        const column = item?.setup?.column as Record<string, any> | undefined;
        if (template === "setup" || !column) {
            continue;
        }
        // a custom resource is a table of its own with the columns of its template - `shared` is a template only
        const resourceAll = (await client.query<{ code: string }>(
            "SELECT code FROM resource WHERE template = $1 AND code <> $1",
            [template]
        )).rows.map(row => row.code);
        for (const table of [...(template === "shared" ? [] : [template]), ...resourceAll]) {
            if (!await tableExists(table, client)) {
                continue;
            }
            for (const [name, definition] of Object.entries(column)) {
                if (await columnExists(table, { ...definition, name }, client)) {
                    continue;
                }
                if (definition.required && (definition.default === undefined || definition.default === null) && !definition.auto_increment) {
                    console.log(`column '${table}.${name}' added by an update of hubsome needs database:sanitize`);
                    continue;
                }
                await createColumn(table, { ...definition, name }, client);
                console.log(`created column '${table}.${name}', added by an update of hubsome`);
            }
        }
    }
}

/**
 * allows null again in the columns an update of hubsome no longer requires a value of (`required` taken out of the
 * definition), in the core tables and in every custom resource built on one as template - a database created
 * before keeps the NOT NULL otherwise, and an insert without the value fails there only. safe on every start
 */
async function relaxColumns(client: Client): Promise<void> {
    const { default: database } = await import("@src/scripts/database/index.js");
    for (const [table, item] of Object.entries(database as Record<string, any>)) {
        const definition = item?.setup as DatabaseTableDefinition | undefined;
        if (table === "setup" || !definition?.column) {
            continue;
        }
        // a custom resource is a table of its own with the columns of its template - `shared` is a template only
        const resourceAll = (await client.query<{ code: string }>(
            "SELECT code FROM resource WHERE template = $1 AND code <> $1",
            [table]
        )).rows.map(row => row.code);
        const targetAll = [...(table === "shared" ? [] : [table]), ...resourceAll];
        for (const target of targetAll) {
            if (!await tableExists(target, client)) {
                continue;
            }
            for (const column of await relaxRequiredColumns(target, definition.column, {}, client)) {
                console.log(`column '${target}.${column}' allows null again, no longer required by an update of hubsome`);
            }
        }
    }
}

/**
 * drops the columns an update of hubsome gave up (`columnDropped` of a core table definition) from the table
 * and from every custom resource built on it as template - decided by the same check as the column sync of
 * database:sanitize, so e.g. a column a field still uses stays. a column that is gone already is skipped, so
 * this is safe on every start
 */
async function removeDroppedColumns(client: Client): Promise<void> {
    const { default: database } = await import("@src/scripts/database/index.js");
    for (const [table, item] of Object.entries(database as Record<string, any>)) {
        const definition = item?.setup as DatabaseTableDefinition | undefined;
        if (table === "shared" || table === "setup" || !definition?.columnDropped?.length) {
            continue;
        }
        // a custom resource is a table of its own with the columns of its template
        const resourceAll = (await client.query<{ code: string }>(
            "SELECT code FROM resource WHERE template = $1 AND code <> $1",
            [table]
        )).rows.map(row => row.code);
        const targetAll: { table: string; resource?: string }[] = [
            { table },
            ...resourceAll.map(code => ({ table: code, resource: code }))
        ];
        for (const column of definition.columnDropped) {
            // given up once, but part of the definition again
            if (column in definition.column) {
                continue;
            }
            for (const target of targetAll) {
                if (!await tableExists(target.table, client) || !await columnExists(target.table, { type: "", name: column }, client)) {
                    continue;
                }
                if (!await columnDeletable(column, definition.deleteColumnCheck, target.resource, client)) {
                    continue;
                }
                await deleteColumn(target.table, column, client);
                console.log(`dropped column '${target.table}.${column}', given up by an update of hubsome`);
            }
        }
    }
}

/**
 * warns about the columns a table holds but its definition does not name - neither a column of the definition, nor
 * one a field uses, nor one given up in `columnDropped` (dropped above). such a column is never dropped on start,
 * so its data would stay and be delivered (e.g. by the api) - usually a column taken out of a definition without
 * listing it in `columnDropped`. only a warning: database:check lists it, database:sanitize drops it. decided by
 * the same check as the column sync of database:sanitize, so only what it would drop is reported
 */
async function reportUndefinedColumns(client: Client): Promise<void> {
    const { default: database } = await import("@src/scripts/database/index.js");
    const definitionAll = database as Record<string, any>;
    // a custom resource is a table of its own with the columns of its template
    const resourceAll = (await client.query<{ code: string; template: string }>(
        "SELECT code, template FROM resource WHERE code <> template"
    )).rows;
    const targetAll: { table: string; template: string; resource?: string }[] = [
        ...Object.keys(definitionAll)
            .filter(table => table !== "shared" && table !== "setup")
            .map(table => ({ table, template: table })),
        ...resourceAll.map(item => ({ table: item.code, template: item.template, resource: item.code }))
    ];
    const undefinedAll: string[] = [];
    for (const target of targetAll) {
        const definition = definitionAll[target.template]?.setup as DatabaseTableDefinition | undefined;
        if (!definition?.column || !await tableExists(target.table, client)) {
            continue;
        }
        // with the issuer resource columns, which are no part of the definitions themselves
        const defined = new Set([
            ...Object.keys(issuer.withColumns(structuredClone(definition.column))),
            ...(definition.columnDropped ?? [])
        ]);
        const existing = (await client.query<{ column_name: string }>(
            "SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1",
            [target.table]
        )).rows.map(row => row.column_name);
        for (const column of existing) {
            if (defined.has(column)) {
                continue;
            }
            if (!await columnDeletable(column, definition.deleteColumnCheck, target.resource, client)) {
                continue;
            }
            undefinedAll.push(`${target.table}.${column}`);
        }
    }
    if (undefinedAll.length === 0) {
        return;
    }
    console.warn(
        `columns no definition names, kept with their data: ${undefinedAll.join(", ")} - if an update gave them up, ` +
        "they belong in `columnDropped` of their table definition. `npm run database:check` lists them, " +
        "`npm run database:sanitize` drops them"
    );
}

/**
 * the settings an update of hubsome added, with their defaults - a setting that exists is never touched, so this is
 * safe on every start. keys added to an existing setting stay with database:sanitize
 */
async function createAddedSettings(client: Client): Promise<void> {
    const { default: definition } = await import("@src/scripts/database/setting/setup.js");
    for (const item of definition.insert ?? []) {
        const result = await client.query(
            `INSERT INTO setting (kind, type, data)
             SELECT $1::varchar, $2::varchar, $3::jsonb
             WHERE NOT EXISTS (SELECT 1 FROM setting WHERE kind = $1::varchar AND type = $2::varchar)`,
            [item.kind, item.type, JSON.stringify(item.data)]
        );
        if (result.rowCount) {
            console.log(`created setting '${item.kind}/${item.type}', added by an update of hubsome`);
        }
    }
}

/**
 * the default templates an update of hubsome added (e.g. `invoice`), so they can be changed in the backend - a template
 * with the code or the name is kept as it is, and a default one can not be deleted. safe on every start
 */
async function createAddedTemplates(client: Client): Promise<void> {
    const { default: definition } = await import("@src/scripts/database/template/setup.js");
    for (const item of (definition.insert ?? []) as TemplateInsert[]) {
        const result = await client.query(
            `INSERT INTO template (uuid, type, kind, code, name, content, inline_css, "default", created_by)
             SELECT $1::varchar, $2::varchar, $3::varchar, $4::varchar, $5::varchar, $6::jsonb, $7::boolean, $8::boolean, $9::varchar
             WHERE NOT EXISTS (SELECT 1 FROM template WHERE code = $4::varchar OR name = $5::varchar)`,
            [item.uuid, item.type, item.kind, item.code, item.name, JSON.stringify(item.content), !!item.inline_css, true, "setup"]
        );
        if (result.rowCount) {
            console.log(`created template '${item.code}', added by an update of hubsome`);
        }
    }
}

/**
 * the pages of hubsome an update added (e.g. `signup`), created for an existing database while no page has their slug -
 * a page with the slug is kept as it is. safe on every start
 */
async function createAddedPages(client: Client): Promise<void> {
    const { default: definition } = await import("@src/scripts/database/page/setup.js");
    for (const item of (definition.insert ?? []) as PageInsert[]) {
        const existing = await client.query("SELECT 1 FROM page WHERE slug = $1", [item.slug]);
        if (existing.rowCount) {
            continue;
        }
        await client.query(
            `INSERT INTO page (uuid, slug, title, published, restricted, "default", search_exclude, sitemap_exclude, created_by)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
            [item.uuid, item.slug, item.title, item.published, item.restricted ?? false, true, item.search_exclude ?? false,
                item.sitemap_exclude ?? false, "setup"]
        );
        console.log(`created page '${item.slug}', added by an update of hubsome`);
    }
}

/**
 * the backend modules (components) an update of hubsome added - created for an existing
 * database and granted to every role that has the module they sit next to (e.g. promotion), so whoever
 * manages the sales sees them right away. a module that exists keeps its roles - unless no role has it
 * at all, which is the state a start that broke off between both steps leaves behind
 */
async function createAddedComponents(client: Client): Promise<void> {
    // which module a new one is granted like - declared here, as the top level code above runs first
    const componentGrantedLike: Record<string, string> = {
        voucher: "promotion",
        subscription: "promotion",
        // whoever holds the administration may use the ai anyway - the component shows them its buttons
        ai: "setting"
    };
    const { default: database } = await import("@src/scripts/database/index.js");
    const definition = (database as Record<string, any>).component?.setup?.insert as
        | { uuid: string; code: string; name: string; kind: string; type: string | null }[]
        | undefined;
    if (!definition) {
        return;
    }
    const existing = new Map((await client.query<{ code: string; uuid: string }>("SELECT code, uuid FROM component")).rows
        .map(row => [row.code, row.uuid]));
    for (const item of definition) {
        // the single entries of the settings - whoever holds all of them holds each one, as on a new database
        const sibling = componentGrantedLike[item.code] ?? (item.kind === "setting" ? "setting" : undefined);
        let uuid = existing.get(item.code);
        if (!uuid) {
            uuid = item.uuid;
            await client.query(
                "INSERT INTO component (uuid, kind, type, code, name, created_by) VALUES ($1, $2, $3, $4, $5, $6)",
                [uuid, item.kind, item.type, item.code, item.name, "setup"]
            );
            console.log(`created backend module '${item.code}', added by an update of hubsome`);
        } else if (!sibling) {
            continue;
        }
        if (!sibling) {
            continue;
        }
        const granted = await client.query(
            "SELECT 1 FROM resource_has_resource WHERE source_resource = 'role' AND target_resource = 'component' AND target_resource_uuid = $1 LIMIT 1",
            [uuid]
        );
        if (granted.rowCount) {
            continue;
        }
        const result = await client.query(
            `INSERT INTO resource_has_resource (code, source_resource, source_resource_uuid, target_resource, target_resource_uuid)
             SELECT 'component', 'role', link.source_resource_uuid, 'component', $1
             FROM resource_has_resource link JOIN component ON component.uuid = link.target_resource_uuid
             WHERE link.source_resource = 'role' AND link.target_resource = 'component' AND component.code = $2`,
            [uuid, sibling]
        );
        console.log(`granted backend module '${item.code}' to ${result.rowCount} role(s), like '${sibling}'`);
    }
}
