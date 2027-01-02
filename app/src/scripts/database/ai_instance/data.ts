import type {
    AiInstanceInsert,
    AiInstanceRaw,
    AiInstanceUpdate,
    AiInstanceWritable,
    ResourceUUID
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";
import { decrypt } from "@src/scripts/shared/password.js";
import {
    configDefault,
    decryptHeader,
    encryptHeader,
    toStoredTemperature,
    writableDefault
} from "@src/scripts/database/ai_instance/shared.js";
import { getCreatedBy, getUpdatedBy } from "@src/scripts/shared/issuer.js";

/** the writable columns in the order of the statements below */
const columnWritable = [
    "description",
    "base_url",
    "api_key",
    "model",
    "model_embedding",
    "system_prompt",
    "temperature",
    "max_output_tokens",
    "context_window",
    "timeout",
    "capability",
    "purpose",
    "data_policy",
    "log_content",
    "budget_monthly",
    "budget_user_monthly",
    "budget_user",
    "user_allowed",
    "system_allowed",
    "rate_limit",
    "personal_data_allowed",
    "config",
    "default",
    "active"
] as const satisfies readonly (keyof AiInstanceWritable)[];

function quote(column: string): string {
    return `"${column}"`;
}

/** the values of the writable columns as they are stored - the key and the headers encrypted, json as text */
function toStored(value: AiInstanceWritable): unknown[] {
    return columnWritable.map(function (column) {
        switch (column) {
            case "api_key":
                return value.api_key ? shared.password.encrypt(value.api_key) : null;
            case "temperature":
                return toStoredTemperature(value.temperature);
            case "capability":
            case "purpose":
            case "budget_user":
                // an empty one is stored as null
                return Object.keys(value[column] ?? {}).length > 0 ? JSON.stringify(value[column]) : null;
            case "user_allowed":
                // an empty list stays: it is a restriction to no user at all, null is none
                return value.user_allowed ? JSON.stringify(value.user_allowed) : null;
            case "config": {
                const config = { ...configDefault(), ...(value.config ?? {}) };
                return JSON.stringify({ ...config, header: encryptHeader(config.header) });
            }
            default:
                return value[column];
        }
    });
}

export async function get(uuid: ResourceUUID): Promise<AiInstanceRaw | null> {
    const result = await connection.query<AiInstanceRaw>(
        "SELECT * FROM ai_instance WHERE uuid = $1",
        [uuid]
    );
    return result.rows.at(0) ?? null;
}

export async function create(aiInstanceData: AiInstanceInsert): Promise<ResourceUUID> {
    const { uuid = shared.uuid.create(), type, code, name, created_by: _createdBy, ...writable } = aiInstanceData;
    const created_by = getCreatedBy(aiInstanceData);
    const value = toStored({ ...writableDefault(), ...writable });
    const column = ["uuid", "type", "code", "name", ...columnWritable, "created_by"].map(quote);
    const parameter = [uuid, type, code, name, ...value, created_by];
    await connection.query(
        `INSERT INTO ai_instance (${column.join(", ")}) VALUES (${parameter.map((_, index) => `$${index + 1}`).join(", ")})`,
        parameter
    );
    return uuid;
}

/**
 * updates an instance - a property left out keeps its value, so a part of an instance can be written (e.g. through
 * the api). `api_key: null` removes the key
 */
export async function update(aiInstanceData: AiInstanceUpdate): Promise<void> {
    const current = await get(aiInstanceData.uuid);
    if (!current) {
        throw `can not find ai instance with uuid ${aiInstanceData.uuid}`;
    }
    const { uuid, type, code, name, updated_by: _updatedBy, ...writable } = aiInstanceData;
    const updated_by = getUpdatedBy(aiInstanceData);
    // the stored row as written - it holds the key and the headers encrypted and the temperature in hundredths
    const stored: AiInstanceWritable = {
        ...writableDefault(),
        ...Object.fromEntries(columnWritable.map(column => [column, current[column]])),
        api_key: current.api_key ? decrypt(current.api_key) : null,
        config: {
            ...configDefault(),
            ...(current.config ?? {}),
            header: decryptHeader(current.config?.header ?? null, `the ai instance ${current.uuid}`)
        },
        temperature: current.temperature === null || current.temperature === undefined
            ? null
            : Number(current.temperature) / 100
    };
    // a property left out (undefined) keeps the stored value
    const given = Object.fromEntries(
        Object.entries(writable).filter(([key, item]) => item !== undefined && (columnWritable as readonly string[]).includes(key))
    ) as Partial<AiInstanceWritable>;
    const value = toStored({ ...stored, ...given });
    const assignment = ["type", "code", "name", ...columnWritable, "updated_by"]
        .map((column, index) => `${quote(column)} = $${index + 1}`);
    const parameter = [type, code, name, ...value, updated_by, uuid];
    await connection.query(
        `UPDATE ai_instance SET ${assignment.join(", ")} WHERE uuid = $${parameter.length}`,
        parameter
    );
}

/** takes the default from every instance but the given one - there is only one default */
export async function clearDefault(exceptUuid: ResourceUUID): Promise<void> {
    await connection.query(
        'UPDATE ai_instance SET "default" = FALSE WHERE uuid <> $1 AND "default" = TRUE',
        [exceptUuid]
    );
}

/**
 * the tokens an instance used in the current calendar month - summed up from the events of its calls, optionally of
 * one user or member only
 */
export async function getUsageMonthly(uuid: ResourceUUID, createdBy?: ResourceUUID): Promise<number> {
    const result = await connection.query<{ total: number }>(
        `SELECT COALESCE(SUM((data->'usage'->>'total_tokens')::BIGINT), 0) AS total FROM event
            WHERE resource = 'ai_instance' AND resource_uuid = $1 AND event = 'request'
            AND created_at >= date_trunc('month', CURRENT_TIMESTAMP)
            ${createdBy ? "AND created_by = $2" : ""}`,
        createdBy ? [uuid, createdBy] : [uuid]
    );
    return result.rows.at(0)?.total ?? 0;
}

/**
 * what an instance was used for in the current calendar month, per user or member the calls were made for (null: the
 * system or an extension without one) - the calls and the tokens, read from the events of the calls
 */
export async function getUsageMonthlyByIssuer(uuid: ResourceUUID): Promise<{ created_by: ResourceUUID | null; call: number; token: number }[]> {
    const result = await connection.query<{ created_by: string | null; calls: number; token: number }>(
        `SELECT created_by, COUNT(*) AS calls, COALESCE(SUM((data->'usage'->>'total_tokens')::BIGINT), 0) AS token FROM event
            WHERE resource = 'ai_instance' AND resource_uuid = $1 AND event = 'request'
            AND created_at >= date_trunc('month', CURRENT_TIMESTAMP)
            GROUP BY created_by ORDER BY token DESC`,
        [uuid]
    );
    return result.rows.map(row => ({ created_by: row.created_by, call: row.calls, token: row.token }));
}

export async function remove(uuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM ai_instance WHERE uuid = $1", [uuid]);
}
