import type { AiInstance, AiMessage, AiToolCall, AiUsage } from "@src/types/index.js";
import type { AiAdapterChatRequest, AiAdapterChatResult, AiAdapterEmbedResult } from "./index.js";

import shared from "@src/scripts/shared/index.js";

import { sendRequest } from "./http.js";
import { readServerSentEvents } from "./sse.js";

/**
 * the chat completions api of openai, which most self hosted servers speak as well: ollama, vllm, lm studio, localai,
 * llama.cpp, litellm - and openai, openrouter and many gateways. talked to with fetch, there is no sdk to install
 * (like stripe)
 */

function getUrl(instance: AiInstance, path: string): string {
    const base = instance.base_url?.trim();
    if (!base) {
        throw new shared.status.StatusError(422, "ai_instance_incomplete", `the ai instance ${instance.code} has no address`);
    }
    return `${base.replace(/\/+$/, "")}/${path}`;
}

function getHeader(instance: AiInstance): Record<string, string> {
    return {
        "content-type": "application/json",
        ...(instance.api_key ? { authorization: `Bearer ${instance.api_key}` } : {}),
        ...(instance.config.header ?? {})
    };
}

function send(
    instance: AiInstance,
    method: "GET" | "POST",
    path: string,
    body: unknown,
    signal: AbortSignal
): Promise<Response> {
    return sendRequest(instance, getUrl(instance, path), { method, headers: getHeader(instance), ...(body === undefined ? {} : { body }) }, signal);
}

async function request<T>(
    instance: AiInstance,
    method: "GET" | "POST",
    path: string,
    body: unknown,
    signal: AbortSignal
): Promise<T> {
    return await (await send(instance, method, path, body, signal)).json() as T;
}

function toProviderMessage(message: AiMessage): Record<string, unknown> {
    switch (message.role) {
        case "assistant":
            // the calls of tools go back as they came: some providers attach data of their own to a call that they
            // expect along with its result (gemini: the thought signature in `extra_content`)
            if (message.provider_content?.type === "openai_compatible" && Array.isArray(message.provider_content.content)) {
                return {
                    role: "assistant",
                    content: message.content,
                    ...(message.provider_content.content.length > 0 ? { tool_calls: message.provider_content.content } : {})
                };
            }
            return {
                role: "assistant",
                content: message.content,
                ...(message.tool_calls?.length ? {
                    tool_calls: message.tool_calls.map(item => ({
                        id: item.id,
                        type: "function",
                        function: {
                            name: item.name,
                            arguments: typeof item.arguments === "string" ? item.arguments : JSON.stringify(item.arguments)
                        }
                    }))
                } : {})
            };
        case "tool":
            return { role: "tool", tool_call_id: message.tool_call_id, content: message.content ?? "" };
        case "user":
            if (message.image?.length) {
                return {
                    role: "user",
                    content: [
                        { type: "text", text: message.content ?? "" },
                        ...message.image.map(item => ({
                            type: "image_url",
                            image_url: { url: `data:${item.media_type};base64,${item.data}` }
                        }))
                    ]
                };
            }
            return { role: "user", content: message.content ?? "", ...(message.name ? { name: message.name } : {}) };
        default:
            return { role: message.role, content: message.content ?? "" };
    }
}

function parseArguments(raw: unknown): AiToolCall["arguments"] {
    if (typeof raw !== "string") {
        return (raw ?? {}) as Record<string, unknown>;
    }
    try {
        return raw.trim() ? JSON.parse(raw) : {};
    } catch {
        // left as the text the model wrote - the caller decides what to do with it
        return raw;
    }
}

function toToolCall(item: any, index: number): AiToolCall {
    return {
        id: typeof item?.id === "string" && item.id ? item.id : `call_${index}`,
        name: String(item?.function?.name ?? ""),
        arguments: parseArguments(item?.function?.arguments)
    };
}

function toUsage(usage: any): AiUsage | null {
    if (!usage || typeof usage !== "object") {
        return null;
    }
    const prompt = Number(usage.prompt_tokens ?? 0);
    const completion = Number(usage.completion_tokens ?? 0);
    return {
        prompt_tokens: prompt,
        completion_tokens: completion,
        total_tokens: Number(usage.total_tokens ?? prompt + completion)
    };
}

function toBody(chatRequest: AiAdapterChatRequest, stream: boolean): Record<string, unknown> {
    const { messages, model, temperature, max_tokens, tools, tool_choice, json_schema, provider_option } = chatRequest;
    return {
        model,
        messages: messages.map(toProviderMessage),
        stream,
        ...(stream ? { stream_options: { include_usage: true } } : {}),
        ...(temperature !== undefined ? { temperature } : {}),
        ...(max_tokens !== undefined ? { max_tokens } : {}),
        ...(tools?.length ? {
            tools: tools.map(item => ({
                type: "function",
                function: { name: item.name, description: item.description, parameters: item.parameters }
            }))
        } : {}),
        ...(tools?.length && tool_choice ? {
            tool_choice: typeof tool_choice === "string"
                ? tool_choice
                : { type: "function", function: { name: tool_choice.name } }
        } : {}),
        ...(json_schema ? {
            response_format: {
                type: "json_schema",
                json_schema: { name: json_schema.name, schema: json_schema.schema, strict: true }
            }
        } : {}),
        ...(provider_option ?? {})
    };
}

export async function chat(
    instance: AiInstance,
    chatRequest: AiAdapterChatRequest,
    signal: AbortSignal
): Promise<AiAdapterChatResult> {
    const result = await request<any>(instance, "POST", "chat/completions", toBody(chatRequest, false), signal);
    const choice = result?.choices?.[0];
    if (!choice) {
        throw new shared.status.StatusError(502, "ai_provider_error", `the ai instance ${instance.code} answered without a choice`);
    }
    const toolCalls: any[] = Array.isArray(choice.message?.tool_calls) ? choice.message.tool_calls : [];
    return {
        content: typeof choice.message?.content === "string" ? choice.message.content : null,
        // with the id the result of a call names it by, also where the provider gave none
        provider_content: toolCalls.map((item, index) => ({ ...item, id: toToolCall(item, index).id })),
        tool_calls: toolCalls.map(toToolCall),
        finish_reason: choice.finish_reason ?? null,
        usage: toUsage(result.usage),
        model: typeof result.model === "string" ? result.model : chatRequest.model
    };
}

export async function stream(
    instance: AiInstance,
    chatRequest: AiAdapterChatRequest,
    signal: AbortSignal,
    onText: (delta: string) => void
): Promise<AiAdapterChatResult> {
    const response = await send(instance, "POST", "chat/completions", toBody(chatRequest, true), signal);
    let content = "";
    let finishReason: string | null = null;
    let usage: AiUsage | null = null;
    let model: string | null = chatRequest.model;
    // the calls of tools arrive in pieces, each piece names the call it belongs to by its index - but not every
    // provider counts: gemini sends several whole calls under the same index. so a piece that brings a new id, or a
    // name for a call that has one, starts a new call
    const toolCall = new Map<number, { id: string; name: string; arguments: string; extra: Record<string, unknown> }>();
    const slotByIndex = new Map<number, number>();
    for await (const data of readServerSentEvents(response)) {
        let chunk: any;
        try {
            chunk = JSON.parse(data);
        } catch {
            continue;
        }
        if (chunk?.error) {
            throw new shared.status.StatusError(
                502,
                "ai_provider_error",
                `the ai instance ${instance.code} ended the answer with an error: ${chunk.error?.message ?? JSON.stringify(chunk.error)}`
            );
        }
        if (typeof chunk?.model === "string") {
            model = chunk.model;
        }
        if (chunk?.usage) {
            usage = toUsage(chunk.usage);
        }
        const choice = chunk?.choices?.[0];
        if (!choice) {
            continue;
        }
        if (choice.finish_reason) {
            finishReason = choice.finish_reason;
        }
        const delta = choice.delta ?? {};
        if (typeof delta.content === "string" && delta.content) {
            content += delta.content;
            onText(delta.content);
        }
        for (const item of Array.isArray(delta.tool_calls) ? delta.tool_calls : []) {
            const providerIndex = Number(item?.index ?? 0);
            let index = slotByIndex.get(providerIndex);
            const known = index === undefined ? undefined : toolCall.get(index);
            const startsNew = !known
                || (typeof item?.id === "string" && item.id && known.id && item.id !== known.id)
                || (typeof item?.function?.name === "string" && item.function.name && known.name && !item?.id);
            if (index === undefined || startsNew) {
                index = toolCall.size;
                slotByIndex.set(providerIndex, index);
            }
            const current = toolCall.get(index) ?? { id: "", name: "", arguments: "", extra: {} };
            // what a provider adds to a call besides the standard (e.g. `extra_content` of gemini) is kept as it is
            const { index: _index, id: _id, type: _type, function: _function, ...extra } = (item ?? {}) as Record<string, unknown>;
            Object.assign(current.extra, extra);
            current.id = item?.id || current.id;
            current.name += item?.function?.name ?? "";
            current.arguments += item?.function?.arguments ?? "";
            toolCall.set(index, current);
        }
    }
    const toolCallSorted = [...toolCall.entries()].sort(([a], [b]) => a - b);
    return {
        content: content || null,
        provider_content: toolCallSorted.map(([index, item]) => ({
            ...item.extra,
            id: item.id || `call_${index}`,
            type: "function",
            function: { name: item.name, arguments: item.arguments || "{}" }
        })),
        tool_calls: toolCallSorted
            .map(([index, item]) => ({
                id: item.id || `call_${index}`,
                name: item.name,
                arguments: parseArguments(item.arguments)
            })),
        finish_reason: finishReason,
        usage,
        model
    };
}

export async function embed(
    instance: AiInstance,
    input: string[],
    model: string,
    signal: AbortSignal
): Promise<AiAdapterEmbedResult> {
    const result = await request<any>(instance, "POST", "embeddings", { model, input }, signal);
    const data: any[] = Array.isArray(result?.data) ? [...result.data] : [];
    data.sort((a, b) => Number(a?.index ?? 0) - Number(b?.index ?? 0));
    return {
        embedding: data.map(item => (Array.isArray(item?.embedding) ? item.embedding.map(Number) : [])),
        usage: toUsage(result?.usage),
        model: typeof result?.model === "string" ? result.model : model
    };
}

export async function models(instance: AiInstance, signal: AbortSignal): Promise<string[]> {
    const result = await request<any>(instance, "GET", "models", undefined, signal);
    const data: any[] = Array.isArray(result?.data) ? result.data : [];
    return data
        .map(item => (typeof item?.id === "string" ? item.id : null))
        .filter((item): item is string => Boolean(item))
        .sort((a, b) => a.localeCompare(b));
}
