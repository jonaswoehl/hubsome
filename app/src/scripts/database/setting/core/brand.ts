import type { ResourceUUID, SettingCoreBrand, SettingRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export class Init implements SettingCoreBrand {
    business: SettingCoreBrand["business"];
    constructor() {
        this.business = {
            uuid: null
        };
    }
}

export async function get(): Promise<SettingCoreBrand> {
    const result = await connection.query<SettingRaw>(
        "SELECT * FROM setting WHERE kind = $1 AND type = $2",
        ["core", "brand"]
    );
    const settingRow = result.rows.at(0);
    if (!settingRow?.data || settingRow.type !== "brand") {
        throw "can not find setting data";
    }
    const { data } = settingRow;
    return data;
}

export async function getBusiness(): Promise<ResourceUUID | null> {
    const brandData = await get();
    if (!brandData.business.uuid) {
        return null;
    }
    return brandData.business.uuid;
}

export async function updateBusiness(
    businessUuid: ResourceUUID | null
): Promise<void> {
    const brandData = await get();
    brandData.business.uuid = businessUuid;
    await update(brandData);
}

export async function update(data: SettingCoreBrand): Promise<void> {
    await connection.query(
        "UPDATE setting SET data = $1 WHERE kind = $2 AND type = $3",
        [data, "core", "brand"]
    );
}
