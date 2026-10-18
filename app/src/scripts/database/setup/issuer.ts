/**
 * who created or last changed a record (or triggered an event)
 *
 * `created_by` / `updated_by` hold an identifier only - the uuid of a user, member or api, the code (or
 * uuid) of an extension or a fixed identifier of the instance (e.g. "setup"). 
 * 
 * the kind of resource it belongs to is kept next to it in `created_by_resource` / `updated_by_resource`. 
 * 
 * a trigger on every table with these columns derives it while the record is written, so neither the queries of
 * the database nor anybody calling the hooks has to name it - and it stays known once the issuer is deleted
 */

import type { Client } from "pg";
import type { DatabaseColumnDefinition } from "@types";

import format from "pg-format";

import connection from "@src/scripts/database/setup/connection.js";
import { systemIdentifiers } from "@src/scripts/shared/issuer.js";

const issuerColumns = ["created_by", "updated_by"] as const;

type Connection = Client | typeof connection;

/**
 * adds the column of the issuer resource next to every issuer column of a table definition - for the
 * column sync of initialize.ts, which deletes every column its definition does not name
 */
export function withColumns(
    columns: Record<string, DatabaseColumnDefinition>
): Record<string, DatabaseColumnDefinition> {
    for (const name of issuerColumns) {
        if (columns[name] && !columns[`${name}_resource`]) {
            columns[`${name}_resource`] = {
                type: "VARCHAR(50)",
                default: null
            } as DatabaseColumnDefinition;
        }
    }
    return columns;
}

/**
 * sets up every table with issuer columns: the column of the issuer resource, the trigger that fills it
 * and the records written before. runs on every boot and after every initialization
 */
export async function ensure(customConnection?: Client): Promise<void> {
    const conn: Connection = customConnection ?? connection;
    await createFunctions(conn);
    const result = await conn.query<{ table_name: string; column_name: string }>(
        `SELECT table_name, column_name FROM information_schema.columns
        WHERE table_schema = 'public' AND column_name = ANY($1)`,
        [[...issuerColumns, ...issuerColumns.map(name => `${name}_resource`)]]
    );
    const tables = new Map<string, Set<string>>();
    for (const { table_name, column_name } of result.rows) {
        tables.set(table_name, (tables.get(table_name) ?? new Set()).add(column_name));
    }
    for (const [table, columns] of tables) {
        const names = issuerColumns.filter(name => columns.has(name));
        if (names.length === 0) {
            continue;
        }
        await ensureTable(table, names, conn, names.filter(name => columns.has(`${name}_resource`)));
    }
}

/**
 * sets up one table, e.g. right after a custom resource created it
 */
export async function ensureTable(
    table: string,
    /** the issuer columns of the table */
    columns: string[],
    conn: Connection = connection,
    /** the issuer columns whose resource column exists already - altering the table locks it */
    columnsComplete: string[] = []
): Promise<void> {
    for (const name of columns) {
        if (!columnsComplete.includes(name)) {
            await conn.query(format("ALTER TABLE %I ADD COLUMN IF NOT EXISTS %I VARCHAR(50) DEFAULT NULL", table, `${name}_resource`));
        }
        const triggerName = `hubsome_${name}_resource_trg`;
        const exists = await conn.query(
            "SELECT 1 FROM pg_trigger WHERE tgname = $1 AND tgrelid = to_regclass(format('%I', $2::text))",
            [triggerName, table]
        );
        if (exists.rows.length === 0) {
            await conn.query(format(
                `CREATE TRIGGER %I BEFORE INSERT OR UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION hubsome_set_${name}_resource()`,
                triggerName,
                table
            ));
        }
    }
    await backfill(table, columns, conn);
}

/**
 * creates the sql functions the triggers run:
 * - hubsome_issuer_resource(identifier) finds the resource an identifier belongs to - a fixed identifier
 *   of hubsome, a user, a member, a custom resource built on the member template (by its code, in the
 *   order they were created - like session/member-template.ts), an extension (by uuid or code, see
 *   shared/issuer.ts) or an api, in this order. null if none matches. a table that does not exist yet
 *   (e.g. while the first ones are created) is skipped
 * - hubsome_set_created_by_resource / hubsome_set_updated_by_resource fill the column of a written record
 *   whose identifier is new, unless the statement names the resource itself
 */
async function createFunctions(conn: Connection): Promise<void> {
    await conn.query(format(`
        CREATE OR REPLACE FUNCTION hubsome_issuer_resource(identifier TEXT)
        RETURNS VARCHAR(50) AS $$
        DECLARE
            member_resource TEXT;
            found BOOLEAN;
        BEGIN
            IF identifier IS NULL OR identifier = '' THEN
                RETURN NULL;
            END IF;
            IF identifier = ANY(ARRAY[%L]::TEXT[]) THEN
                RETURN 'system';
            END IF;
            IF to_regclass('public."user"') IS NOT NULL AND EXISTS (SELECT 1 FROM "user" WHERE uuid = identifier) THEN
                RETURN 'user';
            END IF;
            IF to_regclass('public.member') IS NOT NULL AND EXISTS (SELECT 1 FROM member WHERE uuid = identifier) THEN
                RETURN 'member';
            END IF;
            IF to_regclass('public.resource') IS NOT NULL THEN
                FOR member_resource IN SELECT code FROM resource WHERE template = 'member' ORDER BY id LOOP
                    -- %% as the whole statement passes pg-format first
                    IF to_regclass(format('public.%%I', member_resource)) IS NOT NULL THEN
                        EXECUTE format('SELECT EXISTS (SELECT 1 FROM %%I WHERE uuid = $1)', member_resource)
                            INTO found USING identifier;
                        IF found THEN
                            RETURN member_resource;
                        END IF;
                    END IF;
                END LOOP;
            END IF;
            IF to_regclass('public.extension') IS NOT NULL AND EXISTS (
                SELECT 1 FROM extension
                WHERE uuid = identifier
                    OR regexp_replace(lower(code), '[^a-z0-9]', '', 'g') = regexp_replace(lower(identifier), '[^a-z0-9]', '', 'g')
            ) THEN
                RETURN 'extension';
            END IF;
            IF to_regclass('public.api') IS NOT NULL AND EXISTS (SELECT 1 FROM api WHERE uuid = identifier) THEN
                RETURN 'api';
            END IF;
            RETURN NULL;
        END;
        $$ LANGUAGE plpgsql STABLE;
    `, systemIdentifiers));
    for (const name of issuerColumns) {
        // on an update, only a changed identifier (e.g. the next user saving a page) is derived again -
        // unless the statement names its resource as well
        await conn.query(`
            CREATE OR REPLACE FUNCTION hubsome_set_${name}_resource()
            RETURNS TRIGGER AS $$
            BEGIN
                IF TG_OP = 'INSERT' THEN
                    IF NEW.${name}_resource IS NULL THEN
                        NEW.${name}_resource := hubsome_issuer_resource(NEW.${name});
                    END IF;
                ELSIF NEW.${name} IS DISTINCT FROM OLD.${name}
                    AND NEW.${name}_resource IS NOT DISTINCT FROM OLD.${name}_resource THEN
                    NEW.${name}_resource := hubsome_issuer_resource(NEW.${name});
                END IF;
                RETURN NEW;
            END;
            $$ LANGUAGE plpgsql;
        `);
    }
}

/**
 * fills the issuer resource of the records written before the column existed - as far as their issuer
 * can still be found. the triggers of the table are paused meanwhile, so that e.g. `updated_at` stays
 * as it was
 */
async function backfill(table: string, columns: string[], conn: Connection): Promise<void> {
    const conditions = columns.map(name => format(
        "(%I IS NULL AND %I IS NOT NULL AND hubsome_issuer_resource(%I) IS NOT NULL)",
        `${name}_resource`, name, name
    ));
    // checked first: pausing the triggers locks the table, which is needless on every later run
    const pending = await conn.query(format("SELECT 1 FROM %I WHERE %s LIMIT 1", table, conditions.join(" OR ")));
    if (pending.rows.length === 0) {
        return;
    }
    await conn.query(format("ALTER TABLE %I DISABLE TRIGGER USER", table));
    try {
        for (const name of columns) {
            await conn.query(format(
                "UPDATE %I SET %I = hubsome_issuer_resource(%I) WHERE %I IS NULL AND %I IS NOT NULL",
                table, `${name}_resource`, name, `${name}_resource`, name
            ));
        }
    } finally {
        await conn.query(format("ALTER TABLE %I ENABLE TRIGGER USER", table));
    }
}
