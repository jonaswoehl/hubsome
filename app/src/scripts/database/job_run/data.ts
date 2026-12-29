import type { JobRunFilter, JobRunRaw, JobStatus, ResourceUUID } from "@types";
import type { PoolClient } from "pg";

import connection, { transaction } from "@src/scripts/database/setup/connection.js";

/**
 * the jobs in the background (`job_run`) and their steps (`job_run_item`). an instance holds the job it works on with a
 * lease it prolongs: one whose lease ran out was left behind by an instance that died, and is taken over. every write of
 * the instance names itself, so one that lost its job changes nothing anymore
 */

/** a step as the instance that works on it takes it */
export type JobStep = { position: number; data: unknown; attempt: number };

/** the statuses of a job that did not end yet */
export const jobStatusOpen: JobStatus[] = ["queued", "running", "paused"];

/**
 * the lock that has the instances choose and add jobs one after the other - held for the moment of the choice only
 */
async function lock(client: PoolClient): Promise<void> {
    await client.query("SELECT pg_advisory_xact_lock(hashtext('hubsome:job'))");
}

/**
 * adds a job with its steps - null when the same one (code and input) did not end yet
 */
export async function create(
    run: Pick<JobRunRaw, "uuid" | "extension" | "code" | "lane" | "label" | "detail" | "input" | "created_by">,
    step: unknown[]
): Promise<JobRunRaw | null> {
    return await transaction(async function (client) {
        await lock(client);
        const input = JSON.stringify(run.input ?? null);
        const existing = await client.query(
            `SELECT 1 FROM job_run
             WHERE extension IS NOT DISTINCT FROM $1::varchar AND code = $2 AND status = ANY($3) AND COALESCE(input, 'null'::jsonb) = $4::jsonb
             LIMIT 1`,
            [run.extension, run.code, jobStatusOpen, input]
        );
        if (existing.rowCount) {
            return null;
        }
        const { rows } = await client.query<JobRunRaw>(
            `INSERT INTO job_run (uuid, extension, code, lane, label, detail, status, input, total, created_by)
             VALUES ($1, $2, $3, $4, $5, $6, 'queued', $7::jsonb, $8, $9) RETURNING *`,
            [run.uuid, run.extension, run.code, run.lane, run.label, run.detail, input, step.length, run.created_by]
        );
        await client.query(
            `INSERT INTO job_run_item (run_uuid, position, status, data)
             SELECT $1, step.position, 'queued', step.data
             FROM jsonb_array_elements($2::jsonb) WITH ORDINALITY AS step(data, position)`,
            [run.uuid, JSON.stringify(step.map(item => item ?? null))]
        );
        return rows[0]!;
    });
}

export async function get(uuid: ResourceUUID): Promise<JobRunRaw | null> {
    const { rows } = await connection.query<JobRunRaw>("SELECT * FROM job_run WHERE uuid = $1", [uuid]);
    return rows.at(0) ?? null;
}

/**
 * the jobs, the newest first
 */
export async function list(filter: JobRunFilter = {}): Promise<JobRunRaw[]> {
    const condition: string[] = [];
    const value: unknown[] = [];
    if (filter.extension !== undefined) {
        value.push(filter.extension);
        condition.push(`extension IS NOT DISTINCT FROM $${value.length}::varchar`);
    }
    for (const key of ["code", "created_by"] as const) {
        if (filter[key]) {
            value.push(filter[key]);
            condition.push(`${key} = $${value.length}`);
        }
    }
    if (filter.status) {
        value.push(filter.status);
        condition.push(`status = ANY($${value.length})`);
    }
    value.push(filter.limit ?? 50);
    const { rows } = await connection.query<JobRunRaw>(
        `SELECT * FROM job_run ${condition.length > 0 ? `WHERE ${condition.join(" AND ")}` : ""} ORDER BY id DESC LIMIT $${value.length}`,
        value
    );
    return rows;
}

/**
 * the errors of the steps that failed, the first ones - without a limit to their length
 */
export async function getStepError(uuid: ResourceUUID, limit = 5): Promise<{ position: number; error: string }[]> {
    const { rows } = await connection.query<{ position: number; error: string }>(
        "SELECT position, error FROM job_run_item WHERE run_uuid = $1 AND status = 'failed' ORDER BY position LIMIT $2",
        [uuid, limit]
    );
    return rows;
}

/**
 * what the steps gave, in their order - a step that gave nothing is left out
 */
export async function getResult<R>(uuid: ResourceUUID): Promise<{ position: number; result: R }[]> {
    const { rows } = await connection.query<{ position: number; result: R }>(
        "SELECT position, result FROM job_run_item WHERE run_uuid = $1 AND result IS NOT NULL ORDER BY position",
        [uuid]
    );
    return rows;
}

/**
 * forgets what the steps gave - all of them without `position`
 */
export async function clearResult(uuid: ResourceUUID, position?: number[]): Promise<void> {
    await connection.query(
        "UPDATE job_run_item SET result = NULL WHERE run_uuid = $1 AND ($2::int[] IS NULL OR position = ANY($2::int[]))",
        [uuid, position ?? null]
    );
}

/**
 * takes the oldest job that waits, or one whose instance is gone - of the jobs registered here (`key`,
 * `<extension>/<code>`), and none of a lane that has a job running on any instance. `laneBusy`: the lanes that are not
 * free here yet, as a cancelled job still ends its step. `interrupted` tells that it was taken over
 */
export async function claim(instance: string, key: string[], laneBusy: string[], lease: number): Promise<{ run: JobRunRaw; interrupted: boolean } | null> {
    return await transaction(async function (client) {
        await lock(client);
        const { rows: [found] } = await client.query<{ uuid: string; status: JobStatus }>(
            `SELECT uuid, status FROM job_run
             WHERE (status = 'queued' OR (status = 'running' AND lease_until < CURRENT_TIMESTAMP))
             AND COALESCE(extension, '') || '/' || code = ANY($1)
             AND lane <> ALL($2)
             AND NOT EXISTS (
                SELECT 1 FROM job_run other
                WHERE other.lane = job_run.lane AND other.status = 'running' AND other.lease_until >= CURRENT_TIMESTAMP
             )
             ORDER BY id LIMIT 1`,
            [key, laneBusy]
        );
        if (!found) {
            return null;
        }
        const { rows } = await client.query<JobRunRaw>(
            `UPDATE job_run SET status = 'running', error = NULL, instance = $2, started_at = COALESCE(started_at, CURRENT_TIMESTAMP),
             lease_until = CURRENT_TIMESTAMP + make_interval(secs => $3)
             WHERE uuid = $1 RETURNING *`,
            [found.uuid, instance, lease]
        );
        return { run: rows[0]!, interrupted: found.status === "running" };
    });
}

/**
 * the jobs that run count as left behind - on the start of an instance that is the only one, which need not wait until
 * the lease of its last life runs out
 */
export async function expire(): Promise<void> {
    await connection.query("UPDATE job_run SET lease_until = CURRENT_TIMESTAMP - INTERVAL '1 second' WHERE status = 'running'");
}

/**
 * prolongs the lease - false when the job is not of this instance anymore (cancelled, or taken over)
 */
export async function prolong(uuid: ResourceUUID, instance: string, lease: number): Promise<boolean> {
    const { rowCount } = await connection.query(
        `UPDATE job_run SET lease_until = CURRENT_TIMESTAMP + make_interval(secs => $3)
         WHERE uuid = $1 AND instance = $2 AND status = 'running'`,
        [uuid, instance, lease]
    );
    return !!rowCount;
}

/**
 * puts the steps that were interrupted back, gives how many they were
 */
export async function resetStep(uuid: ResourceUUID): Promise<number> {
    const { rowCount } = await connection.query("UPDATE job_run_item SET status = 'queued' WHERE run_uuid = $1 AND status = 'running'", [uuid]);
    return rowCount ?? 0;
}

/**
 * the next step - null when none is left
 */
export async function nextStep(uuid: ResourceUUID): Promise<JobStep | null> {
    const { rows } = await connection.query<JobStep>(
        `UPDATE job_run_item SET status = 'running', attempt = attempt + 1
         WHERE run_uuid = $1 AND position = (
            SELECT position FROM job_run_item WHERE run_uuid = $1 AND status = 'queued' ORDER BY position LIMIT 1
         ) RETURNING position, data, attempt`,
        [uuid]
    );
    return rows.at(0) ?? null;
}

/**
 * records how a step ended and counts it, both at once - gives the job as it is then, null when it is gone
 */
export async function endStep(uuid: ResourceUUID, position: number, end: { result: unknown } | { error: string }): Promise<JobRunRaw | null> {
    const failed = "error" in end;
    const { rows } = await connection.query<JobRunRaw>(
        `WITH step AS (
            UPDATE job_run_item SET status = $3, result = $4::jsonb, error = $5
            WHERE run_uuid = $1 AND position = $2 AND status = 'running' RETURNING 1
         )
         UPDATE job_run SET done = done + (SELECT COUNT(*) FROM step), failed = failed + (SELECT COUNT(*) FROM step WHERE $6)
         WHERE uuid = $1 RETURNING *`,
        [
            uuid,
            position,
            failed ? "failed" : "done",
            failed || end.result === undefined || end.result === null ? null : JSON.stringify(end.result),
            failed ? end.error : null,
            failed
        ]
    );
    return rows.at(0) ?? null;
}

/**
 * ends or pauses the job an instance works on - null when it is not of this instance anymore
 */
export async function leave(uuid: ResourceUUID, instance: string, status: "done" | "failed" | "paused", error: string | null): Promise<JobRunRaw | null> {
    const { rows } = await connection.query<JobRunRaw>(
        `UPDATE job_run SET status = $3::varchar, error = $4, instance = NULL, lease_until = NULL,
         finished_at = CASE WHEN $3::varchar = 'paused' THEN NULL ELSE CURRENT_TIMESTAMP END
         WHERE uuid = $1 AND instance = $2 AND status = 'running' RETURNING *`,
        [uuid, instance, status, error]
    );
    return rows.at(0) ?? null;
}

/**
 * cancels a job that did not end - null for any other
 */
export async function cancel(uuid: ResourceUUID): Promise<JobRunRaw | null> {
    const { rows } = await connection.query<JobRunRaw>(
        `UPDATE job_run SET status = 'cancelled', error = NULL, instance = NULL, lease_until = NULL, finished_at = CURRENT_TIMESTAMP
         WHERE uuid = $1 AND status = ANY($2) RETURNING *`,
        [uuid, jobStatusOpen]
    );
    return rows.at(0) ?? null;
}

/**
 * has a paused job go on - null for any other
 */
export async function resume(uuid: ResourceUUID): Promise<JobRunRaw | null> {
    const { rows } = await connection.query<JobRunRaw>(
        "UPDATE job_run SET status = 'queued', error = NULL WHERE uuid = $1 AND status = 'paused' RETURNING *",
        [uuid]
    );
    return rows.at(0) ?? null;
}

/**
 * has the failed steps of a job that ended run again - null for one that did not end or has none
 */
export async function retry(uuid: ResourceUUID): Promise<JobRunRaw | null> {
    return await transaction(async function (client) {
        const { rows } = await client.query<JobRunRaw>(
            `UPDATE job_run SET status = 'queued', done = done - failed, failed = 0, error = NULL, finished_at = NULL
             WHERE uuid = $1 AND status IN ('done', 'failed') AND (failed > 0 OR status = 'failed') RETURNING *`,
            [uuid]
        );
        await client.query(
            "UPDATE job_run_item SET status = 'queued', attempt = 0, error = NULL WHERE run_uuid = $1 AND status = 'failed' AND $2",
            [uuid, rows.length > 0]
        );
        return rows.at(0) ?? null;
    });
}

/**
 * deletes the jobs that ended before the given number of days, with their steps
 */
export async function removeOlderThan(days: number): Promise<number> {
    const { rowCount } = await connection.query(
        `WITH run AS (
            DELETE FROM job_run WHERE finished_at < CURRENT_TIMESTAMP - make_interval(days => $1) RETURNING uuid
         ), step AS (
            DELETE FROM job_run_item WHERE run_uuid IN (SELECT uuid FROM run)
         )
         SELECT uuid FROM run`,
        [days]
    );
    return rowCount ?? 0;
}
