import type { ResourceUUID, SettingCoreInvoice, SettingRaw } from "@types";

import connection, { type Queryable } from "@src/scripts/database/setup/connection.js";
import { resolve } from "@src/scripts/shared/issuer.js";
import { getReferenceCurrent, referenceInit, takeReference } from "./reference.js";
import { isNumberTaken } from "@src/scripts/database/invoice/data.js";

export class Init implements SettingCoreInvoice {
    automatic: SettingCoreInvoice["automatic"];
    reference: SettingCoreInvoice["reference"];
    business: SettingCoreInvoice["business"];
    due_days: SettingCoreInvoice["due_days"];
    note: SettingCoreInvoice["note"];
    constructor() {
        this.automatic = false;
        this.reference = { ...referenceInit(), pattern: "{{year}}-{{number}}", reset: "year" };
        // the business of the brand
        this.business = {
            uuid: null
        };
        this.due_days = 14;
        this.note = null;
    }
}

/** 
 * the settings of the invoices - created with their defaults if the instance has none yet, like `core.order` 
 */
export async function get(): Promise<SettingCoreInvoice> {
    const read = async () => (await connection.query<SettingRaw>(
        "SELECT * FROM setting WHERE kind = $1 AND type = $2",
        ["core", "invoice"]
    )).rows.at(0)?.data as SettingCoreInvoice | null | undefined;
    let data = await read();
    if (!data) {
        await createDefault();
        data = await read();
    }
    // with the defaults of what was added since it was saved
    const setting = { ...new Init(), ...data };
    return { ...setting, reference: getReferenceCurrent(setting.reference) };
}

async function createDefault(client: Queryable = connection): Promise<void> {
    await client.query(
        `INSERT INTO setting (kind, type, data)
        SELECT $1::varchar, $2::varchar, $3::jsonb
        WHERE NOT EXISTS (SELECT 1 FROM setting WHERE kind = $1::varchar AND type = $2::varchar)`,
        ["core", "invoice", JSON.stringify(new Init())]
    );
}

export async function update(
    data: SettingCoreInvoice,
    userUuid?: ResourceUUID | null
): Promise<void> {
    userUuid = resolve(userUuid, "updated_by");
    await connection.query(
        "UPDATE setting SET data = $1, updated_by = $2 WHERE kind = $3 AND type = $4",
        [data, userUuid, "core", "invoice"]
    );
}

/**
 * takes the next invoice number within the transaction of `client` - an invoice that is not written in the end gives
 * its number back, so the sequence has no gaps
 */
export async function takeInvoiceNumber(client: Queryable, date: Date = new Date()): Promise<string> {
    return await takeReference("invoice", {
        client,
        date,
        createDefault: () => createDefault(client),
        isTaken: number => isNumberTaken(number, client)
    });
}
