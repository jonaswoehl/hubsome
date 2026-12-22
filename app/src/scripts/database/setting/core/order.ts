import type { ResourceUUID, SettingCoreOrder, SettingRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import { resolve } from "@src/scripts/shared/issuer.js";
import { getReferenceCurrent, referenceInit, takeReference } from "./reference.js";

export class Init implements SettingCoreOrder {
    reference: SettingCoreOrder["reference"];
    mail: SettingCoreOrder["mail"];
    constructor() {
        this.reference = referenceInit();
        this.mail = {
            customer: true,
            notify: null
        };
    }
}

/**
 * the settings of the orders - created with their defaults if the instance has none yet (an instance updated without
 * `database:prepare`, which adds the settings of an update)
 */
export async function get(): Promise<SettingCoreOrder> {
    const result = await connection.query<SettingRaw>(
        "SELECT * FROM setting WHERE kind = $1 AND type = $2",
        ["core", "order"]
    );
    const settingRow = result.rows.at(0);
    if (!settingRow) {
        return await createDefault();
    }
    if (!settingRow.data || settingRow.type !== "order") {
        throw "can not find setting data";
    }
    const data = settingRow.data as SettingCoreOrder;
    return { ...data, reference: getReferenceCurrent(data.reference) };
}

/** inserts the setting with its defaults, unless it exists - safe when two starts run at the same time */
async function createDefault(): Promise<SettingCoreOrder> {
    const data = { ...new Init() };
    await connection.query(
        `INSERT INTO setting (kind, type, data)
        SELECT $1::varchar, $2::varchar, $3::jsonb
        WHERE NOT EXISTS (SELECT 1 FROM setting WHERE kind = $1::varchar AND type = $2::varchar)`,
        ["core", "order", JSON.stringify(data)]
    );
    console.log("[database/setting/core/order] created setting 'core/order' with its defaults");
    const result = await connection.query<SettingRaw>(
        "SELECT * FROM setting WHERE kind = $1 AND type = $2",
        ["core", "order"]
    );
    return (result.rows.at(0)?.data as SettingCoreOrder | undefined) ?? data;
}

export async function update(
    data: SettingCoreOrder,
    userUuid?: ResourceUUID | null
): Promise<void> {
    userUuid = resolve(userUuid, "updated_by");
    await connection.query(
        "UPDATE setting SET data = $1, updated_by = $2 WHERE kind = $3 AND type = $4",
        [data, userUuid, "core", "order"]
    );
}

/**
 * takes the next order number, see `takeReference`
 */
export async function takeReferenceNumber(date: Date = new Date()): Promise<string> {
    return await takeReference("order", {
        date,
        createDefault,
        isTaken: async number => !!(await connection.query('SELECT 1 FROM "order" WHERE reference_number = $1', [number])).rowCount
    });
}

export {
    getNextReferenceNumber,
    getReferencePeriod,
    getReferencePreview,
    getReferenceVariables,
    hasNumberVariable,
    normalizeReference,
    padReferenceNumber,
    renderReferenceNumber
} from "./reference.js";
