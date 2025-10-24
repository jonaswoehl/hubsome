import type { SettingCoreStatus, SettingRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export class Init implements SettingCoreStatus {
    maintenance: SettingCoreStatus["maintenance"];
    setup: SettingCoreStatus["setup"];
    constructor() {
        this.maintenance = {
            active: false
        };
        this.setup = {
            complete: false
        };
    }
}

export async function get(): Promise<SettingCoreStatus> {
    const [rows] = await connection.query<SettingRaw[]>(
        "SELECT * FROM setting WHERE kind=? AND type=?",
        ["core", "status"]
    );
    const settingRow = rows.at(0);
    if (!settingRow?.data || settingRow.type !== "status") {
        throw "can not find setting data";
    }
    const { data } = settingRow;
    return data;
}

async function update(data: SettingCoreStatus): Promise<void> {
    await connection.query(
        "UPDATE setting SET data=? WHERE kind=? AND type=?",
        [JSON.stringify(data), "core", "status"]
    );
}

export async function updateSetupComplete(complete: boolean): Promise<void> {
    const data = await get();
    data.setup.complete = complete;
    await update(data);
}
