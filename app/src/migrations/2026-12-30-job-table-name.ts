import type { Migration, MigrationClient } from "@src/types/index.js";

import format from "pg-format";

/**
 * the tables that were renamed, a table before the one that refers to it. `known` is a column the old table of hubsome
 * has: before hubsome brought the table its name was free, so it may be the one of a custom resource
 */
const renamed: { from: string; to: string; known: string; column?: Record<string, string> }[] = [
    { from: "schedule_run", to: "schedule_job", known: "slot" },
    { from: "job_run", to: "background_job", known: "lease_until" },
    { from: "job_run_item", to: "background_task", known: "run_uuid", column: { run_uuid: "background_job_uuid" } }
];

/**
 * the columns of a table, none when it does not exist
 */
async function getColumn(client: MigrationClient, table: string): Promise<string[]> {
    const { rows } = await client.query<{ column_name: string }>(
        "SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1 ORDER BY ordinal_position",
        [table]
    );
    return rows.map(row => row.column_name);
}

/**
 * the tables of the jobs have new names. the start created the new ones already (`createAddedTables` of
 * setup/prepare.ts), so the rows move over and the old tables are dropped.
 *
 * an instance may have all of the old tables, only `schedule_run` (it never ran a version with `job_run`) or none -
 * what is not there is skipped. a row the new table has already stays as it is there.
 *
 * not again after a restore: no backup holds these tables, and a table with an old name is another one by then
 */
export default {
    id: "2026-12-30-job-table-name",
    description: "the tables schedule_run, job_run and job_run_item become schedule_job, background_job and background_task",
    mode: "auto",
    again: false,
    async run(client) {
        for (const { from, to, known, column } of renamed) {
            const before = await getColumn(client, from);
            if (!before.includes(known)) {
                continue;
            }
            const after = await getColumn(client, to);
            // the id is given anew, in the same order - the sequence of the new table goes on after it
            const moved = before
                .map(name => ({ from: name, to: column?.[name] ?? name }))
                .filter(item => item.to !== "id" && after.includes(item.to));
            const { rowCount } = await client.query(format(
                "INSERT INTO %I (%I) SELECT %I FROM %I ORDER BY id ON CONFLICT DO NOTHING",
                to,
                moved.map(item => item.to),
                moved.map(item => item.from),
                from
            ));
            await client.query(format("DROP TABLE %I", from));
            console.log(`moved ${rowCount ?? 0} row(s) of the table '${from}' to '${to}'`);
        }
    }
} satisfies Migration;
