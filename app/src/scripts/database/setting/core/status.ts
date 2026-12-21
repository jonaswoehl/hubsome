import type { ResourceUUID, SettingCoreStatus, SettingRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import { resolve } from "@src/scripts/shared/issuer.js";

export class Init implements SettingCoreStatus {
    maintenance: SettingCoreStatus["maintenance"];
    setup: SettingCoreStatus["setup"];
    telemetry: NonNullable<SettingCoreStatus["telemetry"]>;
    constructor() {
        this.maintenance = {
            active: false,
            message: null
        };
        this.setup = {
            complete: false,
            link_confirmed: false,
            language_confirmed: false
        };
        this.telemetry = {
            instance_id: null
        };
    }
}

export async function get(): Promise<SettingCoreStatus> {
    const result = await connection.query<SettingRaw>(
        "SELECT * FROM setting WHERE kind = $1 AND type = $2",
        ["core", "status"]
    );
    const settingRow = result.rows.at(0);
    if (!settingRow?.data || settingRow.type !== "status") {
        throw "can not find setting data";
    }
    const { data } = settingRow;
    return data;
}

async function update(data: SettingCoreStatus): Promise<void> {
    await connection.query(
        "UPDATE setting SET data = $1 WHERE kind = $2 AND type = $3",
        [data, "core", "status"]
    );
}

/**
 * switches the maintenance mode of the website on or off, with the message its visitors are told
 */
export async function updateMaintenance(
    maintenance: SettingCoreStatus["maintenance"],
    userUuid?: ResourceUUID | null
): Promise<void> {
    const data = await get();
    data.maintenance = {
        active: maintenance.active === true,
        message: typeof maintenance.message === "string" && maintenance.message.trim() ? maintenance.message.trim() : null
    };
    userUuid = resolve(userUuid, "updated_by");
    await connection.query(
        "UPDATE setting SET data = $1, updated_by = $2 WHERE kind = $3 AND type = $4",
        [data, userUuid, "core", "status"]
    );
}

export async function updateSetupComplete(complete: boolean): Promise<void> {
    const data = await get();
    data.setup.complete = complete;
    await update(data);
}

/**
 * notes that a step of the setup with prefilled values was saved - the address or the language, see SettingCoreStatus
 */
export async function updateSetupConfirmed(step: "link" | "language", confirmed: boolean): Promise<void> {
    const data = await get();
    data.setup[`${step}_confirmed`] = confirmed;
    await update(data);
}

/**
 * keeps the random id of the anonymous heartbeat - see scripts/core/telemetry.ts
 */
export async function updateTelemetryInstanceId(instanceId: string): Promise<void> {
    const data = await get();
    data.telemetry = { 
        ...data.telemetry, 
        instance_id: instanceId 
    };
    await update(data);
}
