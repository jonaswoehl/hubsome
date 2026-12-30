import type { BackgroundJobFilter, BackgroundJobRaw, BackgroundJobStatus, ResourceUUID } from "@types";
import type { PoolClient } from "pg";

import connection, { transaction } from "@src/scripts/database/setup/connection.js";

/**
 * the background jobs (`background_job`) and their tasks (`background_task`). an instance holds the background job it works
 * on with a lease it prolongs: one whose lease ran out was left behind by an instance that died, and is taken over. every
 * write of the instance names itself, so one that lost its background job changes nothing anymore
 */

/** a task as the instance that works on it takes it */
export type BackgroundTask = { position: number; data: unknown; attempt: number };

/** the statuses of a background job that did not end yet */
export const backgroundJobStatusOpen: BackgroundJobStatus[] = ["queued", "running", "paused"];

/**
 * the lock that has the instances choose and add background jobs one after the other - held for the moment of the
 * choice only
 */
async function lock(client: PoolClient): Promise<void> {
    await client.query("SELECT pg_advisory_xact_lock(hashtext('hubsome:background_job'))");
}

/**
 * adds a background job with its tasks - null when the same one (code and input) did not end yet
 */
export async function create(
    backgroundJob: Pick<BackgroundJobRaw, "uuid" | "extension" | "code" | "lane" | "label" | "detail" | "input" | "created_by">,
    task: unknown[]
): Promise<BackgroundJobRaw | null> {
    return await transaction(async function (client) {
        await lock(client);
        const input = JSON.stringify(backgroundJob.input ?? null);
        const existing = await client.query(
            `SELECT 1 FROM background_job
             WHERE extension IS NOT DISTINCT FROM $1::varchar AND code = $2 AND status = ANY($3) AND COALESCE(input, 'null'::jsonb) = $4::jsonb
             LIMIT 1`,
            [backgroundJob.extension, backgroundJob.code, backgroundJobStatusOpen, input]
        );
        if (existing.rowCount) {
            return null;
        }
        const { rows } = await client.query<BackgroundJobRaw>(
            `INSERT INTO background_job (uuid, extension, code, lane, label, detail, status, input, total, created_by)
             VALUES ($1, $2, $3, $4, $5, $6, 'queued', $7::jsonb, $8, $9) RETURNING *`,
            [backgroundJob.uuid, backgroundJob.extension, backgroundJob.code, backgroundJob.lane, backgroundJob.label, backgroundJob.detail, input, task.length, backgroundJob.created_by]
        );
        await client.query(
            `INSERT INTO background_task (background_job_uuid, position, status, data)
             SELECT $1, task.position, 'queued', task.data
             FROM jsonb_array_elements($2::jsonb) WITH ORDINALITY AS task(data, position)`,
            [backgroundJob.uuid, JSON.stringify(task.map(item => item ?? null))]
        );
        return rows[0]!;
    });
}

export async function get(uuid: ResourceUUID): Promise<BackgroundJobRaw | null> {
    const { rows } = await connection.query<BackgroundJobRaw>("SELECT * FROM background_job WHERE uuid = $1", [uuid]);
    return rows.at(0) ?? null;
}

/**
 * the background jobs, the newest first
 */
export async function list(filter: BackgroundJobFilter = {}): Promise<BackgroundJobRaw[]> {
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
    const { rows } = await connection.query<BackgroundJobRaw>(
        `SELECT * FROM background_job ${condition.length > 0 ? `WHERE ${condition.join(" AND ")}` : ""} ORDER BY id DESC LIMIT $${value.length}`,
        value
    );
    return rows;
}

/**
 * the errors of the tasks that failed, the first ones - without a limit to their length
 */
export async function getTaskError(uuid: ResourceUUID, limit = 5): Promise<{ position: number; error: string }[]> {
    const { rows } = await connection.query<{ position: number; error: string }>(
        "SELECT position, error FROM background_task WHERE background_job_uuid = $1 AND status = 'failed' ORDER BY position LIMIT $2",
        [uuid, limit]
    );
    return rows;
}

/**
 * what the tasks gave, in their order - a task that gave nothing is left out
 */
export async function getResult<R>(uuid: ResourceUUID): Promise<{ position: number; result: R }[]> {
    const { rows } = await connection.query<{ position: number; result: R }>(
        "SELECT position, result FROM background_task WHERE background_job_uuid = $1 AND result IS NOT NULL ORDER BY position",
        [uuid]
    );
    return rows;
}

/**
 * forgets what the tasks gave - all of them without `position`
 */
export async function clearResult(uuid: ResourceUUID, position?: number[]): Promise<void> {
    await connection.query(
        "UPDATE background_task SET result = NULL WHERE background_job_uuid = $1 AND ($2::int[] IS NULL OR position = ANY($2::int[]))",
        [uuid, position ?? null]
    );
}

/**
 * takes the oldest background job that waits, or one whose instance is gone - of the background jobs registered here
 * (`key`, `<extension>/<code>`), and none of a lane that has a background job running on any instance. `laneBusy`: the
 * lanes that are not free here yet, as a cancelled background job still ends its task. `interrupted` tells that it was
 * taken over
 */
export async function claim(instance: string, key: string[], laneBusy: string[], lease: number): Promise<{ backgroundJob: BackgroundJobRaw; interrupted: boolean } | null> {
    return await transaction(async function (client) {
        await lock(client);
        const { rows: [found] } = await client.query<{ uuid: string; status: BackgroundJobStatus }>(
            `SELECT uuid, status FROM background_job
             WHERE (status = 'queued' OR (status = 'running' AND lease_until < CURRENT_TIMESTAMP))
             AND COALESCE(extension, '') || '/' || code = ANY($1)
             AND lane <> ALL($2)
             AND NOT EXISTS (
                SELECT 1 FROM background_job other
                WHERE other.lane = background_job.lane AND other.status = 'running' AND other.lease_until >= CURRENT_TIMESTAMP
             )
             ORDER BY id LIMIT 1`,
            [key, laneBusy]
        );
        if (!found) {
            return null;
        }
        const { rows } = await client.query<BackgroundJobRaw>(
            `UPDATE background_job SET status = 'running', error = NULL, instance = $2, started_at = COALESCE(started_at, CURRENT_TIMESTAMP),
             lease_until = CURRENT_TIMESTAMP + make_interval(secs => $3)
             WHERE uuid = $1 RETURNING *`,
            [found.uuid, instance, lease]
        );
        return { backgroundJob: rows[0]!, interrupted: found.status === "running" };
    });
}

/**
 * the background jobs that run count as left behind - on the start of an instance that is the only one, which need not
 * wait until the lease of its last life runs out
 */
export async function expire(): Promise<void> {
    await connection.query("UPDATE background_job SET lease_until = CURRENT_TIMESTAMP - INTERVAL '1 second' WHERE status = 'running'");
}

/**
 * prolongs the lease - false when the background job is not of this instance anymore (cancelled, or taken over)
 */
export async function prolong(uuid: ResourceUUID, instance: string, lease: number): Promise<boolean> {
    const { rowCount } = await connection.query(
        `UPDATE background_job SET lease_until = CURRENT_TIMESTAMP + make_interval(secs => $3)
         WHERE uuid = $1 AND instance = $2 AND status = 'running'`,
        [uuid, instance, lease]
    );
    return !!rowCount;
}

/**
 * puts the tasks that were interrupted back, gives how many they were
 */
export async function resetTask(uuid: ResourceUUID): Promise<number> {
    const { rowCount } = await connection.query("UPDATE background_task SET status = 'queued' WHERE background_job_uuid = $1 AND status = 'running'", [uuid]);
    return rowCount ?? 0;
}

/**
 * the next task - null when none is left
 */
export async function nextTask(uuid: ResourceUUID): Promise<BackgroundTask | null> {
    const { rows } = await connection.query<BackgroundTask>(
        `UPDATE background_task SET status = 'running', attempt = attempt + 1
         WHERE background_job_uuid = $1 AND position = (
            SELECT position FROM background_task WHERE background_job_uuid = $1 AND status = 'queued' ORDER BY position LIMIT 1
         ) RETURNING position, data, attempt`,
        [uuid]
    );
    return rows.at(0) ?? null;
}

/**
 * records how a task ended and counts it, both at once - gives the background job as it is then, null when it is gone
 */
export async function endTask(uuid: ResourceUUID, position: number, end: { result: unknown } | { error: string }): Promise<BackgroundJobRaw | null> {
    const failed = "error" in end;
    const { rows } = await connection.query<BackgroundJobRaw>(
        `WITH task AS (
            UPDATE background_task SET status = $3, result = $4::jsonb, error = $5
            WHERE background_job_uuid = $1 AND position = $2 AND status = 'running' RETURNING 1
         )
         UPDATE background_job SET done = done + (SELECT COUNT(*) FROM task), failed = failed + (SELECT COUNT(*) FROM task WHERE $6)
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
 * ends or pauses the background job an instance works on - null when it is not of this instance anymore
 */
export async function leave(uuid: ResourceUUID, instance: string, status: "done" | "failed" | "paused", error: string | null): Promise<BackgroundJobRaw | null> {
    const { rows } = await connection.query<BackgroundJobRaw>(
        `UPDATE background_job SET status = $3::varchar, error = $4, instance = NULL, lease_until = NULL,
         finished_at = CASE WHEN $3::varchar = 'paused' THEN NULL ELSE CURRENT_TIMESTAMP END
         WHERE uuid = $1 AND instance = $2 AND status = 'running' RETURNING *`,
        [uuid, instance, status, error]
    );
    return rows.at(0) ?? null;
}

/**
 * cancels a background job that did not end - null for any other
 */
export async function cancel(uuid: ResourceUUID): Promise<BackgroundJobRaw | null> {
    const { rows } = await connection.query<BackgroundJobRaw>(
        `UPDATE background_job SET status = 'cancelled', error = NULL, instance = NULL, lease_until = NULL, finished_at = CURRENT_TIMESTAMP
         WHERE uuid = $1 AND status = ANY($2) RETURNING *`,
        [uuid, backgroundJobStatusOpen]
    );
    return rows.at(0) ?? null;
}

/**
 * has a paused background job go on - null for any other
 */
export async function resume(uuid: ResourceUUID): Promise<BackgroundJobRaw | null> {
    const { rows } = await connection.query<BackgroundJobRaw>(
        "UPDATE background_job SET status = 'queued', error = NULL WHERE uuid = $1 AND status = 'paused' RETURNING *",
        [uuid]
    );
    return rows.at(0) ?? null;
}

/**
 * has the failed tasks of a background job that ended run again - null for one that did not end or has none
 */
export async function retry(uuid: ResourceUUID): Promise<BackgroundJobRaw | null> {
    return await transaction(async function (client) {
        const { rows } = await client.query<BackgroundJobRaw>(
            `UPDATE background_job SET status = 'queued', done = done - failed, failed = 0, error = NULL, finished_at = NULL
             WHERE uuid = $1 AND status IN ('done', 'failed') AND (failed > 0 OR status = 'failed') RETURNING *`,
            [uuid]
        );
        await client.query(
            "UPDATE background_task SET status = 'queued', attempt = 0, error = NULL WHERE background_job_uuid = $1 AND status = 'failed' AND $2",
            [uuid, rows.length > 0]
        );
        return rows.at(0) ?? null;
    });
}

/**
 * deletes the background jobs that ended before the given number of days, with their tasks
 */
export async function removeOlderThan(days: number): Promise<number> {
    const { rowCount } = await connection.query(
        `WITH job AS (
            DELETE FROM background_job WHERE finished_at < CURRENT_TIMESTAMP - make_interval(days => $1) RETURNING uuid
         ), task AS (
            DELETE FROM background_task WHERE background_job_uuid IN (SELECT uuid FROM backgroundJob)
         )
         SELECT uuid FROM job`,
        [days]
    );
    return rowCount ?? 0;
}
