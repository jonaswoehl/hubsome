import type { AiInstance, AiMessage, AiToolCall, AiUsage } from "@src/types/index.js";
import type { AiAdapterChatRequest, AiAdapterChatResult, AiAdapterEmbedResult } from "./index.js";

import shared from "@src/scripts/shared/index.js";

import { sendRequest } from "./http.js";
import { readServerSentEvents } from "./sse.js";

/**
 * gemini through the generative language api of google (`generateContent`), talked to with fetch. what differs from
 * the openai format is translated here: the assistant is the role `model`, a message is a list of parts, the call
 * of a tool has no id (its result is matched by the name of the tool) and the system prompt is a parameter of its own.
 *
 * the answer is handed back as it came (`provider_content`): its parts carry the thought signatures the api expects
 * along with the results of the tools
 */

const baseUrlDefault = "https://generativelanguage.googleapis.com/v1beta";

type Part = Record<string, any>;
type Content = { role: "user" | "model"; parts: Part[] };

function getUrl(instance: AiInstance, path: string): string {
    return `${(instance.base_url?.trim() || baseUrlDefault).replace(/\/+$/, "")}/${path}`;
}

function getHeader(instance: AiInstance): Record<string, string> {
    return {
        "content-type": "application/json",
        ...(instance.api_key ? { "x-goog-api-key": instance.api_key } : {}),
        ...(instance.config.header ?? {})
    };
}

/** the name of a model as the address takes it, with or without the prefix `models/` */
function getModelPath(model: string): string {
    return model.startsWith("models/") ? model : `models/${model}`;
}

function toContents(messages: AiMessage[]): { system: string; contents: Content[] } {
    const system: string[] = [];
    const contents: Content[] = [];
    // the name of the tool of every call, as a result names its call only by the id this adapter gave it
    const toolName = new Map<string, string>();
    let response: Part[] = [];
    const flush = function () {
        if (response.length > 0) {
            contents.push({ role: "user", parts: response });
            response = [];
        }
    };
    for (const message of messages) {
        if (message.role === "tool") {
            response.push({
                functionResponse: {
                    name: message.name ?? toolName.get(message.tool_call_id ?? "") ?? "tool",
                    response: { result: message.content ?? "" }
                }
            });
            continue;
        }
        flush();
        switch (message.role) {
            case "system":
                if (message.content?.trim()) {
                    system.push(message.content.trim());
                }
                break;
            case "assistant": {
                for (const call of message.tool_calls ?? []) {
                    toolName.set(call.id, call.name);
                }
                if (message.provider_content?.type === "google" && Array.isArray(message.provider_content.content)) {
                    contents.push({ role: "model", parts: message.provider_content.content as Part[] });
                    break;
                }
                const parts: Part[] = [];
                if (message.content?.trim()) {
                    parts.push({ text: message.content });
                }
                for (const call of message.tool_calls ?? []) {
                    parts.push({ functionCall: { name: call.name, args: typeof call.arguments === "string" ? {} : call.arguments } });
                }
                if (parts.length > 0) {
                    contents.push({ role: "model", parts });
                }
                break;
            }
            case "user":
                contents.push({
                    role: "user",
                    parts: [
                        { text: message.content ?? "" },
                        ...(message.image ?? []).map(item => ({ inlineData: { mimeType: item.media_type, data: item.data } }))
                    ]
                });
                break;
        }
    }
    flush();
    return { system: system.join("\n\n"), contents };
}

function toBody(chatRequest: AiAdapterChatRequest): Record<string, unknown> {
    const { temperature, max_tokens, tools, tool_choice, json_schema, provider_option } = chatRequest;
    const { system, contents } = toContents(chatRequest.messages);
    const { generationConfig: generationConfigOption, ...option } = (provider_option ?? {}) as { generationConfig?: Record<string, unknown> } & Record<string, unknown>;
    return {
        ...option,
        contents,
        ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
        ...(tools?.length ? {
            tools: [{
                functionDeclarations: tools.map(item => ({
                    name: item.name,
                    description: item.description,
                    parametersJsonSchema: item.parameters
                }))
            }],
            toolConfig: {
                functionCallingConfig: tool_choice === "none"
                    ? { mode: "NONE" }
                    : tool_choice === "required"
                        ? { mode: "ANY" }
                        : tool_choice && typeof tool_choice === "object"
                            ? { mode: "ANY", allowedFunctionNames: [tool_choice.name] }
                            : { mode: "AUTO" }
            }
        } : {}),
        generationConfig: {
            ...(generationConfigOption ?? {}),
            ...(temperature !== undefined ? { temperature } : {}),
            ...(max_tokens !== undefined ? { maxOutputTokens: max_tokens } : {}),
            ...(json_schema ? { responseMimeType: "application/json", responseJsonSchema: json_schema.schema } : {})
        }
    };
}

function toUsage(usage: any): AiUsage | null {
    if (!usage || typeof usage !== "object") {
        return null;
    }
    const prompt = Number(usage.promptTokenCount ?? 0);
    const total = Number(usage.totalTokenCount ?? 0);
    return {
        prompt_tokens: prompt,
        // the thinking of the model counts as well - the total says what the call cost
        completion_tokens: Math.max(0, total - prompt) || Number(usage.candidatesTokenCount ?? 0),
        total_tokens: total || prompt + Number(usage.candidatesTokenCount ?? 0)
    };
}

function assertNotBlocked(instance: AiInstance, response: any): void {
    const reason = response?.promptFeedback?.blockReason;
    if (reason) {
        throw new shared.status.StatusError(422, "ai_refused", `the ai instance ${instance.code} declined the request: ${reason}`);
    }
}

function toResult(parts: Part[], finishReason: string | null, usage: AiUsage | null, model: string): AiAdapterChatResult {
    const text: string[] = [];
    const toolCalls: AiToolCall[] = [];
    for (const part of parts) {
        if (part.functionCall) {
            toolCalls.push({
                id: typeof part.functionCall.id === "string" && part.functionCall.id ? part.functionCall.id : `call_${toolCalls.length}`,
                name: String(part.functionCall.name ?? ""),
                arguments: (part.functionCall.args ?? {}) as Record<string, unknown>
            });
        } else if (typeof part.text === "string" && !part.thought) {
            text.push(part.text);
        }
    }
    return {
        content: text.length > 0 ? text.join("") : null,
        provider_content: parts,
        tool_calls: toolCalls,
        finish_reason: finishReason,
        usage,
        model
    };
}

export async function chat(
    instance: AiInstance,
    chatRequest: AiAdapterChatRequest,
    signal: AbortSignal
): Promise<AiAdapterChatResult> {
    const response = await sendRequest(
        instance,
        getUrl(instance, `${getModelPath(chatRequest.model)}:generateContent`),
        { method: "POST", headers: getHeader(instance), body: toBody(chatRequest) },
        signal
    );
    const result = await response.json() as any;
    assertNotBlocked(instance, result);
    const candidate = result?.candidates?.[0];
    if (!candidate) {
        throw new shared.status.StatusError(502, "ai_provider_error", `the ai instance ${instance.code} answered without a candidate`);
    }
    return toResult(
        Array.isArray(candidate.content?.parts) ? candidate.content.parts : [],
        candidate.finishReason ?? null,
        toUsage(result.usageMetadata),
        typeof result.modelVersion === "string" ? result.modelVersion : chatRequest.model
    );
}

export async function stream(
    instance: AiInstance,
    chatRequest: AiAdapterChatRequest,
    signal: AbortSignal,
    onText: (delta: string) => void
): Promise<AiAdapterChatResult> {
    const response = await sendRequest(
        instance,
        getUrl(instance, `${getModelPath(chatRequest.model)}:streamGenerateContent?alt=sse`),
        { method: "POST", headers: getHeader(instance), body: toBody(chatRequest) },
        signal
    );
    const parts: Part[] = [];
    let finishReason: string | null = null;
    let usage: AiUsage | null = null;
    let model = chatRequest.model;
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
        assertNotBlocked(instance, chunk);
        if (chunk?.usageMetadata) {
            usage = toUsage(chunk.usageMetadata);
        }
        if (typeof chunk?.modelVersion === "string") {
            model = chunk.modelVersion;
        }
        const candidate = chunk?.candidates?.[0];
        if (candidate?.finishReason) {
            finishReason = candidate.finishReason;
        }
        for (const part of Array.isArray(candidate?.content?.parts) ? candidate.content.parts as Part[] : []) {
            parts.push(part);
            if (typeof part.text === "string" && part.text && !part.thought) {
                onText(part.text);
            }
        }
    }
    return toResult(parts, finishReason, usage, model);
}

export async function embed(
    instance: AiInstance,
    input: string[],
    model: string,
    signal: AbortSignal
): Promise<AiAdapterEmbedResult> {
    const modelPath = getModelPath(model);
    const response = await sendRequest(
        instance,
        getUrl(instance, `${modelPath}:batchEmbedContents`),
        {
            method: "POST",
            headers: getHeader(instance),
            body: { requests: input.map(text => ({ model: modelPath, content: { parts: [{ text }] } })) }
        },
        signal
    );
    const result = await response.json() as any;
    const embeddings: any[] = Array.isArray(result?.embeddings) ? result.embeddings : [];
    return {
        embedding: embeddings.map(item => (Array.isArray(item?.values) ? item.values.map(Number) : [])),
        // the api reports no tokens for embeddings
        usage: null,
        model
    };
}

export async function models(instance: AiInstance, signal: AbortSignal): Promise<string[]> {
    const response = await sendRequest(
        instance,
        getUrl(instance, "models?pageSize=1000"),
        { method: "GET", headers: getHeader(instance) },
        signal
    );
    const result = await response.json() as any;
    const data: any[] = Array.isArray(result?.models) ? result.models : [];
    return data
        .map(item => (typeof item?.name === "string" ? item.name.replace(/^models\//, "") : null))
        .filter((item): item is string => Boolean(item))
        .sort((a, b) => a.localeCompare(b));
}
