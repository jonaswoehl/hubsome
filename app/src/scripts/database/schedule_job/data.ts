import connection from "@src/scripts/database/setup/connection.js";

/**
 * claims a run of a schedule job for its time - true for the first one who asks, false for every other instance and for
 * a time before the last one
 */
export async function claim(code: string, slot: Date): Promise<boolean> {
    const result = await connection.query(
        `INSERT INTO schedule_job (code, slot) VALUES ($1, $2)
         ON CONFLICT (code) DO UPDATE SET slot = EXCLUDED.slot WHERE schedule_job.slot < EXCLUDED.slot`,
        [code, slot]
    );
    return !!result.rowCount;
}
