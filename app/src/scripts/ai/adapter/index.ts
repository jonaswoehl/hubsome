import type {
    AiChatOptions,
    AiInstance,
    AiInstanceType,
    AiMessage,
    AiToolCall,
    AiUsage
} from "@src/types/index.js";

import * as anthropic from "./anthropic.js";
import * as google from "./google.js";
import * as openaiCompatible from "./openai-compatible.js";

/** what the service hands an adapter - the messages complete, the system prompt included */
export interface AiAdapterChatRequest {
    messages: AiMessage[];
    model: string;
    temperature?: number | undefined;
    max_tokens?: number | undefined;
    tools?: AiChatOptions["tools"];
    tool_choice?: AiChatOptions["tool_choice"];
    json_schema?: AiChatOptions["json_schema"];
    provider_option?: Record<string, unknown> | undefined;
}

export interface AiAdapterChatResult {
    content: string | null;
    /** the answer as the provider returned it, see `AiMessage.provider_content` */
    provider_content?: unknown;
    tool_calls: AiToolCall[];
    finish_reason: string | null;
    usage: AiUsage | null;
    model: string | null;
}

export interface AiAdapterEmbedResult {
    embedding: number[][];
    usage: AiUsage | null;
    model: string | null;
}

/**
 * the part of the ai that knows a provider - one per type of instance. the service and the hooks only know this
 * interface, so a further provider (anthropic, google) is an adapter of its own and nothing else changes
 */
export interface AiAdapter {
    chat(instance: AiInstance, request: AiAdapterChatRequest, signal: AbortSignal): Promise<AiAdapterChatResult>;
    /** like `chat`, the text of the answer handed to `onText` piece by piece as it arrives */
    stream(
        instance: AiInstance,
        request: AiAdapterChatRequest,
        signal: AbortSignal,
        onText: (delta: string) => void
    ): Promise<AiAdapterChatResult>;
    embed(instance: AiInstance, input: string[], model: string, signal: AbortSignal): Promise<AiAdapterEmbedResult>;
    models(instance: AiInstance, signal: AbortSignal): Promise<string[]>;
}

const adapter: Record<AiInstanceType, AiAdapter> = {
    openai_compatible: openaiCompatible,
    anthropic,
    google
};

export function getAdapter(type: AiInstanceType): AiAdapter {
    const found = adapter[type];
    if (!found) {
        throw `no adapter for ai instances of type ${type}`;
    }
    return found;
}
