import type { Resource } from "@src/types/index.js";
import type { PoolClient } from "pg";

import format from "pg-format";

import database, { getDatabaseModule } from "@src/scripts/database/index.js";
import { getColumns, renameTable } from "@src/scripts/database/setup/initialize.js";
import connection from "@src/scripts/database/setup/connection.js";
import core from "@src/scripts/core/index.js";
import { announceRename } from "@src/scripts/core/cluster/sync.js";
import file from "@src/scripts/file/index.js";
import { pathExists, type FileMove } from "@src/scripts/file/move.js";
import { initialize as initializeLocale } from "@src/scripts/helper/localize.js";
import { clearMemberAccessContext } from "@src/scripts/member-access/context.js";
import { loadMemberAccessAdmin } from "@src/scripts/member-access/rules.js";
import { renameMemberAccessResource } from "@src/scripts/member-access/rename.js";
import { renameResource as renameSessionResource } from "@src/scripts/session/registry.js";

/** the columns of the tables of hubsome that name a resource */
const columnResource = ["resource", "source_resource", "target_resource"];

/** the tables of hubsome with content an image can be part of - beside those of the custom resources */
const tableContent = [
    "article", "business", "collection", "global", "locale", "membership", "page", "post", "promotion", "revision", "section", "setting", "tag", "template", "theme"
];

/** the types of columns that hold text */
const typeText = ["text", "character varying", "jsonb"];

type Target = {
    /** the columns that name a resource - and, as only accounts are named there, those of who wrote a record */
    named: { table: string; column: string }[];
    /** the columns the address of an image can be part of */
    content: { table: string; column: string; type: string }[];
};

/**
 * where the code of a resource is stored - read before the transaction, whose locks would hold up another connection.
 * the columns of hubsome come from its table definitions: a field of a custom resource may be called `resource` as well
 */
export async function getRenameTarget(resource: Resource["code"], template: Resource["template"]): Promise<Target> {
    const target: Target = { named: [], content: [] };
    const custom = (await database.resource.all.get() ?? []).map(item => item.code);
    for (const table of Object.keys(database)) {
        const definition = getDatabaseModule(table)?.setup?.column ?? {};
        const columns = await getColumns(table);
        for (const { name } of columns) {
            if (columnResource.includes(name) && name in definition) {
                target.named.push({ table, column: name });
            }
        }
    }
    for (const table of [...tableContent, ...custom]) {
        for (const { name, type } of await getColumns(table)) {
            if (typeText.includes(type)) {
                target.content.push({ table, column: name, type });
            }
        }
    }
    if (template === "member") {
        const { rows } = await connection.query<{ table: string; column: string }>(
            `SELECT c.table_name AS table, c.column_name AS column FROM information_schema.columns c
             JOIN information_schema.tables t ON t.table_schema = c.table_schema AND t.table_name = c.table_name AND t.table_type = 'BASE TABLE'
             WHERE c.table_schema = 'public' AND c.column_name IN ('created_by_resource', 'updated_by_resource')`
        );
        target.named.push(...rows);
    }
    return target;
}

/**
 * renames the table of a resource and takes along what is kept under its code: its fields, relations from and to it,
 * translations, versions, times, events, the member access rules, the permissions of the api keys, the subscriptions
 * of webhooks, its media with their addresses in the content, and of a resource on the member template all that belongs to its
 * accounts (tokens, passkeys, second factors, orders, sessions, …). the files last, with the `move` of the transaction,
 * which puts them back should it fail (`transactionWithFiles`)
 */
export async function renameResource(from: Resource["code"], to: Resource["code"], target: Target, client: PoolClient, move: FileMove): Promise<void> {
    await renameTable(from, to, client);
    // there is no resource of this code - rules left from one that was deleted would hold for this one
    await client.query("DELETE FROM member_access WHERE resource = $1", [to]);
    for (const { table: name, column } of target.named) {
        const table = name === from ? to : name;
        const { rowCount } = await client.query(format("SELECT 1 FROM %I WHERE %I = $1 LIMIT 1", table, column), [from]);
        if (!rowCount) {
            continue;
        }
        // the record itself did not change - without the triggers it keeps the time of its last update
        await client.query(format("ALTER TABLE %I DISABLE TRIGGER USER", table));
        await client.query(format("UPDATE %I SET %I = $2 WHERE %I = $1", table, column, column), [from, to]);
        await client.query(format("ALTER TABLE %I ENABLE TRIGGER USER", table));
    }
    // a key without an entry for a resource may do everything with it
    await client.query(
        "UPDATE api SET config = jsonb_set(config #- ARRAY['resource', $1::text], ARRAY['resource', $2::text], config #> ARRAY['resource', $1::text]) WHERE jsonb_exists(config -> 'resource', $1::text)",
        [from, to]
    );
    await client.query(
        `UPDATE webhook SET event = (
            SELECT jsonb_agg(CASE WHEN starts_with(item, $1::text || '.') THEN $2::text || substr(item, length($1::text) + 1) ELSE item END ORDER BY position)
            FROM jsonb_array_elements_text(event) WITH ORDINALITY AS entry(item, position)
        ) WHERE jsonb_typeof(event) = 'array' AND EXISTS (SELECT 1 FROM jsonb_array_elements_text(event) AS item WHERE starts_with(item, $1::text || '.'))`,
        [from, to]
    );
    await client.query("UPDATE session SET sess = jsonb_set(sess, '{issuer,frontend,resource}', to_jsonb($2::text)) WHERE sess #>> '{issuer,frontend,resource}' = $1", [from, to]);
    await database.member_access.data.renameRule((resource, rule) => renameMemberAccessResource(rule, from, to), client);
    await renameMedia(from, to, target, client, move);
}

/**
 * the media of a resource: their paths, their addresses in the content and their directory
 */
async function renameMedia(from: string, to: string, target: Target, client: PoolClient, move: FileMove): Promise<void> {
    await client.query(
        "UPDATE file SET path = '/' || $2::text || substr(path, length($1::text) + 2) WHERE kind = 'media' AND split_part(path, '/', 2) = $1::text",
        [from, to]
    );
    const address = [`/media/${from}/`, `/media/${to}/`];
    for (const { table: name, column, type } of target.content) {
        await client.query(
            format("UPDATE %I SET %I = replace(%I::text, $1, $2)::%s WHERE strpos(%I::text, $1) > 0", name === from ? to : name, column, column, type === "jsonb" ? "jsonb" : "text", column),
            address
        );
    }
    const before = file.utility.makePathAbsolute(from, "media");
    const after = file.utility.makePathAbsolute(to, "media");
    if (await pathExists(before)) {
        // fails when there are files at the new place
        await move(before, after);
    }
}

/**
 * reads everything anew - the code of a resource is part of the items of nearly every other
 */
export async function cacheRenamed(from: Resource["code"], to: Resource["code"]): Promise<void> {
    renameSessionResource(from, to);
    // the other instances rename their sessions as well and read everything anew - first, so the writes to the cache
    // below do not reach them before
    announceRename(from, to);
    core.cache.core.cache.delete(from);
    // the resources are read last otherwise, and what links to them does not find them
    await core.cache.core.initializeResourceDefinition();
    await core.cache.core.initialize();
    await initializeLocale();
    await loadMemberAccessAdmin();
    clearMemberAccessContext();
}
