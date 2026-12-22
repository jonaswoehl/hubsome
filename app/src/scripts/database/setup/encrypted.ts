import type { PoolClient } from "pg";
import type { BackupTarget } from "@src/types/index.js";

import { transaction } from "@src/scripts/database/setup/connection.js";
import { decrypt, encrypt, getEncryptedKeyId } from "@src/scripts/shared/password.js";
import { getActiveKey } from "@src/scripts/shared/secret.js";
import { targetSecret } from "@src/scripts/backup/storage/index.js";

/**
 * every place a value is stored encrypted - a new one belongs here as well, or a
 * rotation leaves it behind with the former key
 */
export type EncryptedLocation =
    | "mailbox.password"
    | "two_factor.secret"
    | "webhook.secret"
    | "global.value"
    | "payment_method.config"
    | "ai_instance.api_key"
    | "ai_instance.config"
    | "setting.access"
    | "setting.linkage"
    | "setting.linkage.server"
    | "setting.backup";

/**
 * turns a stored value into the one to store instead - the same one to leave it as it is
 */
export type EncryptedConvert = (value: string, location: EncryptedLocation) => string;

async function tableExists(client: PoolClient, table: string): Promise<boolean> {
    const result = await client.query<{ exists: string | null }>("SELECT to_regclass($1) AS exists", [table]);
    return Boolean(result.rows.at(0)?.exists);
}

/** 
 * a column that holds the value itself 
 */
async function convertColumn(
    client: PoolClient,
    table: string,
    column: string,
    location: EncryptedLocation,
    convert: EncryptedConvert,
    condition = "TRUE"
): Promise<number> {
    if (!(await tableExists(client, table))) {
        return 0;
    }
    const { rows } = await client.query<{ uuid: string; value: string }>(
        `SELECT uuid, ${column} AS value FROM ${table} WHERE ${column} IS NOT NULL AND ${column} <> '' AND ${condition}`
    );
    let changed = 0;
    for (const { uuid, value } of rows) {
        const converted = convert(value, location);
        if (converted !== value) {
            await client.query(`UPDATE ${table} SET ${column} = $1 WHERE uuid = $2`, [converted, uuid]);
            changed++;
        }
    }
    return changed;
}

/** 
 * a json column - `query` selects the row as `key` and the json as `data`, `apply` converts the values in it and returns whether one changed 
 */
async function convertJson<T>(
    client: PoolClient,
    query: string,
    parameter: unknown[],
    update: string,
    apply: (data: T) => boolean
): Promise<number> {
    const { rows } = await client.query<{ key: string; data: T | string | null }>(query, parameter);
    let changed = 0;
    for (const row of rows) {
        const data = (typeof row.data === "string" ? JSON.parse(row.data) : row.data) as T | null;
        if (data && apply(data)) {
            await client.query(update, [JSON.stringify(data), row.key]);
            changed++;
        }
    }
    return changed;
}

/**
 * converts every encrypted value within one transaction - so either all of them are converted or none
 * @returns the number of rows changed
 */
export async function convertEncrypted(convert: EncryptedConvert): Promise<number> {
    return transaction(async function (client) {
        let changed = 0;
        changed += await convertColumn(client, "mailbox", "password", "mailbox.password", convert);
        changed += await convertColumn(client, "two_factor", "secret", "two_factor.secret", convert);
        changed += await convertColumn(client, "webhook", "secret", "webhook.secret", convert);
        changed += await convertColumn(client, "global", "value", "global.value", convert, "encrypt = TRUE");
        changed += await convertColumn(client, "ai_instance", "api_key", "ai_instance.api_key", convert);

        if (await tableExists(client, "ai_instance")) {
            changed += await convertJson<{ header?: Record<string, unknown> | null }>(
                client,
                "SELECT uuid AS key, config AS data FROM ai_instance WHERE config IS NOT NULL",
                [],
                "UPDATE ai_instance SET config = $1 WHERE uuid = $2",
                function (config) {
                    let updated = false;
                    for (const [name, value] of Object.entries(config.header ?? {})) {
                        // a header stored before they were encrypted is plain and left to the next save
                        if (typeof value === "string" && getEncryptedKeyId(value)) {
                            const converted = convert(value, "ai_instance.config");
                            updated ||= converted !== value;
                            (config.header as Record<string, unknown>)[name] = converted;
                        }
                    }
                    return updated;
                }
            );
        }

        if (await tableExists(client, "payment_method")) {
            changed += await convertJson<Record<string, unknown>>(
                client,
                "SELECT uuid AS key, config AS data FROM payment_method WHERE type IN ('paypal', 'stripe')",
                [],
                "UPDATE payment_method SET config = $1 WHERE uuid = $2",
                function (config) {
                    let updated = false;
                    for (const property of ["client_secret", "secret_key", "webhook_secret"]) {
                        const value = config[property];
                        if (typeof value === "string" && value) {
                            const converted = convert(value, "payment_method.config");
                            updated ||= converted !== value;
                            config[property] = converted;
                        }
                    }
                    return updated;
                }
            );
        }

        if (await tableExists(client, "setting")) {
            changed += await convertJson<{ private?: { password?: { value: string }[] | null } }>(
                client,
                "SELECT id AS key, data FROM setting WHERE kind = $1 AND type = $2",
                ["core", "access"],
                "UPDATE setting SET data = $1 WHERE id = $2",
                function (data) {
                    let updated = false;
                    for (const item of data.private?.password ?? []) {
                        if (typeof item.value === "string" && item.value) {
                            const converted = convert(item.value, "setting.access");
                            updated ||= converted !== item.value;
                            item.value = converted;
                        }
                    }
                    return updated;
                }
            );
            changed += await convertJson<{ client?: { token?: string | null }[] | null; server?: { token?: string | null }[] | null }>(
                client,
                "SELECT id AS key, data FROM setting WHERE kind = $1 AND type = $2",
                ["core", "linkage"],
                "UPDATE setting SET data = $1 WHERE id = $2",
                function (data) {
                    let updated = false;
                    for (const item of data.client ?? []) {
                        if (typeof item.token === "string" && item.token) {
                            const converted = convert(item.token, "setting.linkage");
                            updated ||= converted !== item.token;
                            item.token = converted;
                        }
                    }
                    // the token of the other instance - stored as it was before the keyring
                    for (const item of data.server ?? []) {
                        if (typeof item.token === "string" && item.token) {
                            const converted = convert(item.token, "setting.linkage.server");
                            updated ||= converted !== item.token;
                            item.token = converted;
                        }
                    }
                    return updated;
                }
            );
            changed += await convertJson<{ password?: string | null; target?: { type?: BackupTarget["type"]; config?: Record<string, unknown> | null }[] | null }>(
                client,
                "SELECT id AS key, data FROM setting WHERE kind = $1 AND type = $2",
                ["core", "backup"],
                "UPDATE setting SET data = $1 WHERE id = $2",
                function (data) {
                    let updated = false;
                    const apply = (holder: Record<string, unknown>, key: string) => {
                        const value = holder[key];
                        if (typeof value === "string" && value && getEncryptedKeyId(value)) {
                            const converted = convert(value, "setting.backup");
                            updated ||= converted !== value;
                            holder[key] = converted;
                        }
                    };
                    apply(data as Record<string, unknown>, "password");
                    for (const item of data.target ?? []) {
                        for (const key of item.type ? targetSecret[item.type] ?? [] : []) {
                            if (item.config) {
                                apply(item.config, key);
                            }
                        }
                    }
                    return updated;
                }
            );
        }
        return changed;
    });
}

/**
 * encrypts every value that is not encrypted with the active key with it - after a rotation or a restore of a
 * backup made with another key
 */
export function reencryptEncrypted(): Promise<number> {
    const { id } = getActiveKey();
    return convertEncrypted(function (value) {
        const keyId = getEncryptedKeyId(value);
        if (!keyId || keyId === id) {
            return value;
        }
        return encrypt(decrypt(value));
    });
}
