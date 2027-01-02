import type { AiInstanceInsert, AiInstanceUpdate, AiInstanceWritable } from "@src/types/index.js";

import { createHash } from "crypto";

import { takeSnapshot } from "@src/scripts/hook/event/shared.js";
import { capabilityValid, typeValid } from "@src/scripts/database/ai_instance/shared.js";
import shared from "@src/scripts/shared/index.js";

/**
 * the state of an instance as the history compares it: the further headers may hold the credentials of a gateway,
 * and their names do not tell (unlike `api_key`, which the history redacts by its name) - so only a fingerprint of
 * them is kept, which still shows that they changed
 */
export function takeInstanceSnapshot(resource: string, uuid: string): Record<string, unknown> | null {
    const snapshot = takeSnapshot(resource, uuid);
    const config = snapshot?.config as Record<string, unknown> | null | undefined;
    if (snapshot && config && typeof config === "object" && config.header) {
        const fingerprint = createHash("sha256").update(JSON.stringify(config.header)).digest("hex").slice(0, 12);
        snapshot.config = { ...config, header: `[redacted ${fingerprint}]` };
    }
    return snapshot;
}

/** checks what an instance is created or updated with - throws what is wrong */
export function assertValid(aiInstanceData: AiInstanceInsert | AiInstanceUpdate): void {
    const { type, code, name, uuid } = aiInstanceData;
    if (!typeValid.some(item => item.id === type)) {
        throw `invalid ai instance type ${type}; valid types are ${typeValid.map(item => item.id).join(", ")}`;
    }
    shared.identifier.assert("ai_instance", code, { uuid: uuid ?? null });
    if (typeof name !== "string" || !name.trim()) {
        throw "an ai instance requires a name";
    }
    assertWritableValid(aiInstanceData);
}

function assertWritableValid(config: Partial<AiInstanceWritable>): void {
    if (config.base_url) {
        let url: URL;
        try {
            url = new URL(config.base_url);
        } catch {
            throw `the address ${config.base_url} is no valid url`;
        }
        if (!["http:", "https:"].includes(url.protocol)) {
            throw "the address of an ai instance starts with http:// or https://";
        }
    }
    for (const capability of config.capability ?? []) {
        if (!capabilityValid.includes(capability)) {
            throw `invalid capability ${capability}; valid are ${capabilityValid.join(", ")}`;
        }
    }
    // a budget of 0 blocks every call - the other limits make no sense as 0, they are left empty for none
    for (const [key, value, min] of [
        ["budget_monthly", config.budget_monthly, 0],
        ["budget_user_monthly", config.budget_user_monthly, 0],
        ["context_window", config.context_window, 1],
        ["max_output_tokens", config.max_output_tokens, 1],
        ["rate_limit", config.rate_limit, 1]
    ] as const) {
        if (value !== null && value !== undefined && (!Number.isInteger(value) || value < min)) {
            throw `${key} has to be a whole number of at least ${min}`;
        }
    }
    for (const [user, value] of Object.entries(config.budget_user ?? {})) {
        if (value !== null && (!Number.isInteger(value) || value < 0)) {
            throw `the budget of the user ${user} has to be a whole number of at least 0`;
        }
    }
    if (config.user_allowed !== null && config.user_allowed !== undefined) {
        if (!Array.isArray(config.user_allowed) || config.user_allowed.some(item => typeof item !== "string")) {
            throw "the users an instance is restricted to are a list of uuids";
        }
        if (config.user_allowed.length === 0 && !config.system_allowed) {
            throw "choose at least one user the instance is restricted to, or allow the calls without a user";
        }
    }
    if (config.temperature !== null && config.temperature !== undefined && (config.temperature < 0 || config.temperature > 2)) {
        throw "the temperature lies between 0 and 2";
    }
    if (config.timeout !== undefined && (!Number.isFinite(config.timeout) || config.timeout < 1 || config.timeout > 3600)) {
        throw "the timeout lies between 1 and 3600 seconds";
    }
    if (config.data_policy !== undefined && !["local", "external"].includes(config.data_policy)) {
        throw "the data policy is local or external";
    }
    for (const [key, value] of Object.entries(config.config?.header ?? {})) {
        if (!/^[A-Za-z0-9-]+$/.test(key) || typeof value !== "string" || /[\r\n]/.test(value)) {
            throw `invalid header ${key}`;
        }
    }
}
