import type { ResourceUUID, SettingCoreBackup, SettingRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import { resolve } from "@src/scripts/shared/issuer.js";

export class Init implements SettingCoreBackup {
    active: SettingCoreBackup["active"];
    schedule: SettingCoreBackup["schedule"];
    keep: SettingCoreBackup["keep"];
    content: SettingCoreBackup["content"];
    password: SettingCoreBackup["password"];
    notify: SettingCoreBackup["notify"];
    target: SettingCoreBackup["target"];
    since: SettingCoreBackup["since"];
    last: SettingCoreBackup["last"];
    constructor() {
        this.active = false;
        this.schedule = { interval: "daily", time: "03:00", weekday: 1, day: 1 };
        this.keep = 7;
        this.content = false;
        this.password = null;
        this.notify = null;
        this.target = null;
        this.since = null;
        this.last = null;
    }
}

/** 
 * the plan of the backups - created with its defaults if the instance has none yet. its secrets are encrypted 
 */
export async function get(): Promise<SettingCoreBackup> {
    const read = async () => (await connection.query<SettingRaw>(
        "SELECT * FROM setting WHERE kind = $1 AND type = $2",
        ["core", "backup"]
    )).rows.at(0)?.data as SettingCoreBackup | null | undefined;
    const data = await read();
    if (data) {
        return data;
    }
    await connection.query(
        `INSERT INTO setting (kind, type, data)
        SELECT $1::varchar, $2::varchar, $3::jsonb
        WHERE NOT EXISTS (SELECT 1 FROM setting WHERE kind = $1::varchar AND type = $2::varchar)`,
        ["core", "backup", JSON.stringify(new Init())]
    );
    return (await read()) ?? { ...new Init() };
}

export async function update(data: SettingCoreBackup, userUuid?: ResourceUUID | null): Promise<void> {
    userUuid = resolve(userUuid, "updated_by");
    await connection.query(
        "UPDATE setting SET data = $1, updated_by = $2 WHERE kind = $3 AND type = $4",
        [data, userUuid, "core", "backup"]
    );
}

/** 
 * how the last run ended - and of each target. written on its own, so a run does not overwrite a change of the plan.
 * a plan without targets keeps its null there
 */
export async function setLast(last: NonNullable<SettingCoreBackup["last"]>, target: Record<ResourceUUID, NonNullable<SettingCoreBackup["last"]>>): Promise<void> {
    await connection.query(
        `UPDATE setting SET data = jsonb_set(
            jsonb_set(data, '{last}', $1::jsonb),
            '{target}',
            COALESCE((
                SELECT jsonb_agg(CASE WHEN $2::jsonb ? (item->>'uuid') THEN jsonb_set(item, '{last}', $2::jsonb->(item->>'uuid')) ELSE item END ORDER BY position)
                FROM jsonb_array_elements(CASE WHEN jsonb_typeof(data->'target') = 'array' THEN data->'target' ELSE '[]'::jsonb END) WITH ORDINALITY AS entry(item, position)
            ), data->'target', 'null'::jsonb)
        ) WHERE kind = 'core' AND type = 'backup'`,
        [JSON.stringify(last), JSON.stringify(target)]
    );
}
