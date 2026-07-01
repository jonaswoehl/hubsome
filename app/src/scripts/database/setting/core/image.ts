import type { SettingCoreImage, SettingRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export class Init implements SettingCoreImage {
    size: SettingCoreImage["size"];
    constructor() {
        this.size = [
            {
                name: "s",
                width: 200,
                height: null
            },
            {
                name: "m",
                width: 800,
                height: null
            },
            {
                name: "l",
                width: 2000,
                height: null
            }
        ];
    }
}

export async function get(): Promise<SettingCoreImage> {
    const result = await connection.query<SettingRaw>(
        "SELECT * FROM setting WHERE kind = $1 AND type = $2",
        ["core", "image"]
    );
    const settingRow = result.rows.at(0);
    if (!settingRow?.data || settingRow.type !== "image") {
        throw "can not find setting data";
    }
    const { data } = settingRow;
    return data;
}

export async function getSize(): Promise<SettingCoreImage["size"]> {
    const setting = await get();
    return setting.size;
}

async function update(data: SettingCoreImage): Promise<void> {
    await connection.query(
        "UPDATE setting SET data = $1 WHERE kind = $2 AND type = $3",
        [data, "core", "image"]
    );
}

export async function updateSize(
    data: SettingCoreImage["size"]
): Promise<void> {
    const setting = await get();
    setting.size = data;
    await update(setting);
}
