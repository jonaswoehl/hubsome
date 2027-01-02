import type {
    AiCapability,
    AiInstance,
    AiInstanceConfig,
    AiInstancePublic,
    AiInstanceRaw,
    AiInstanceType,
    AiInstanceWritable,
    AiPurpose
} from "@types";

import { decryptOrNull, encrypt, getEncryptedKeyId } from "@src/scripts/shared/password.js";

export type TypeValid = {
    id: AiInstanceType;
    name: string;
};

/** the providers an instance can talk to - one adapter each */
export const typeValid: TypeValid[] = [
    {
        id: "openai_compatible",
        name: "OpenAI-compatible (Ollama, vLLM, LM Studio, LiteLLM, OpenAI …)"
    },
    {
        id: "anthropic",
        name: "Anthropic (Claude)"
    },
    {
        id: "google",
        name: "Google (Gemini)"
    }
];

export const capabilityValid: AiCapability[] = ["tools", "json_schema", "vision", "streaming", "embedding"];

/** the purposes the backend knows - an extension may name further ones */
export const purposeValid: { id: AiPurpose; name: string }[] = [
    { id: "seo", name: "SEO" },
    { id: "content", name: "Texts" },
    { id: "translate", name: "Translation" },
    { id: "media", name: "Media" },
    { id: "assistant", name: "Assistant" }
];

export function configDefault(): AiInstanceConfig {
    return { header: null, provider_option: null };
}

export function writableDefault(): AiInstanceWritable {
    return {
        description: null,
        base_url: null,
        api_key: null,
        model: null,
        model_embedding: null,
        system_prompt: null,
        temperature: null,
        max_output_tokens: null,
        context_window: null,
        timeout: 60,
        capability: null,
        purpose: null,
        data_policy: "local",
        log_content: true,
        budget_monthly: null,
        budget_user_monthly: null,
        budget_user: null,
        user_allowed: null,
        system_allowed: false,
        rate_limit: null,
        personal_data_allowed: false,
        config: configDefault(),
        default: false,
        active: false
    };
}

/** the temperature is stored in hundredths, as postgres hands a decimal out as text */
export function toStoredTemperature(temperature: number | null | undefined): number | null {
    return typeof temperature === "number" && Number.isFinite(temperature) ? Math.round(temperature * 100) : null;
}

/**
 * the further headers may hold the credentials of a gateway (e.g. `Authorization`), so their values are stored
 * encrypted like the key
 */
export function encryptHeader(header: AiInstanceConfig["header"]): AiInstanceConfig["header"] {
    return header ? Object.fromEntries(Object.entries(header).map(([key, value]) => [key, encrypt(value)])) : null;
}

/** the headers in plain - a value stored before they were encrypted is taken as it is */
export function decryptHeader(header: AiInstanceConfig["header"], label: string): AiInstanceConfig["header"] {
    return header
        ? Object.fromEntries(Object.entries(header).map(([key, value]) => [
            key,
            getEncryptedKeyId(value) ? decryptOrNull(value, `the header ${key} of ${label}`) ?? "" : value
        ]))
        : null;
}

export function extend(aiInstanceItem: AiInstanceRaw): AiInstance {
    aiInstanceItem.temperature = aiInstanceItem.temperature === null || aiInstanceItem.temperature === undefined
        ? null
        : Number(aiInstanceItem.temperature) / 100;
    aiInstanceItem.user_allowed = aiInstanceItem.user_allowed ?? null;
    aiInstanceItem.config = { ...configDefault(), ...(aiInstanceItem.config ?? {}) };
    aiInstanceItem.config.header = decryptHeader(aiInstanceItem.config.header, `the ai instance ${aiInstanceItem.uuid}`);
    if (aiInstanceItem.api_key) {
        aiInstanceItem.api_key = decryptOrNull(aiInstanceItem.api_key, `the api key of the ai instance ${aiInstanceItem.uuid}`);
    }
    aiInstanceItem._resource = "ai_instance";
    return aiInstanceItem as AiInstance;
}

/**
 * what an extension or a page outside the administration is handed of an instance - never its key. the capabilities and
 * purposes are always a list here, so an extension can look into them as they are
 * @param allowed whether it answers the one who asks
 */
export function toPublic(aiInstance: AiInstance, allowed: boolean): AiInstancePublic {
    return {
        code: aiInstance.code,
        name: aiInstance.name,
        type: aiInstance.type,
        model: aiInstance.model,
        capability: [...(aiInstance.capability ?? [])],
        purpose: [...(aiInstance.purpose ?? [])],
        default: aiInstance.default,
        data_policy: aiInstance.data_policy,
        restricted: aiInstance.user_allowed !== null,
        allowed
    };
}
