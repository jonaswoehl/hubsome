import type { ResourceUUID, SettingRaw, SettingThemeConfig } from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import { resolve } from "@src/scripts/shared/issuer.js";

export class Init implements SettingThemeConfig {
    value: SettingThemeConfig["value"];
    constructor() {
        this.value = {};
    }
}

/**
 * the values of the options of every theme - none while the row is missing, e.g. before `database:prepare` added it to
 * an instance from before this setting. whether an option takes its value is checked when it is read, see `theme/option`
 */
export async function get(): Promise<SettingThemeConfig> {
    const result = await connection.query<SettingRaw>(
        "SELECT * FROM setting WHERE kind = $1 AND type = $2",
        ["theme", "config"]
    );
    const data = result.rows.at(0)?.data as Partial<SettingThemeConfig> | null | undefined;
    return data?.value && typeof data.value === "object" ? { value: data.value } : new Init();
}

export async function update(data: SettingThemeConfig, userUuid?: ResourceUUID | null): Promise<void> {
    userUuid = resolve(userUuid, "updated_by");
    const result = await connection.query(
        "UPDATE setting SET data = $1, updated_by = $2 WHERE kind = $3 AND type = $4",
        [data, userUuid, "theme", "config"]
    );
    if (result.rowCount === 0) {
        throw "the setting theme/config is missing in the database - `npm run database:prepare` adds it";
    }
}
