import type { AiInstance, AiMessage, AiToolCall, AiUsage } from "@src/types/index.js";
import type { AiAdapterChatRequest, AiAdapterChatResult, AiAdapterEmbedResult } from "./index.js";

import shared from "@src/scripts/shared/index.js";

import { sendRequest } from "./http.js";
import { readServerSentEvents } from "./sse.js";

/**
 * claude through the messages api of anthropic, talked to with fetch like the other providers - there is no sdk to
 * install. what differs from the openai format is translated here: the system prompt is a parameter of its own, the
 * results of tools are part of a user message, and an answer is a list of blocks - text, the calls of tools and the
 * thinking of the model.
 *
 * the answer is handed back as it came (`provider_content`), so the thinking blocks of a turn with tools are sent
 * along unchanged with its results, as the api expects.
 *
 * not sent: `temperature` (the api refuses it) and a forced tool choice (the current models refuse it - the model is
 * told in the system prompt instead)
 */

const baseUrlDefault = "https://api.anthropic.com";

/** the version of the api the requests and answers below are written for */
const apiVersion = "2026-10-21";

/** the answer may get this long unless the instance or the call says otherwise - `max_tokens` is required */
const maxTokensDefault = 16000;

/**
 * the models whose refusals the api hands to a fallback model within the same call (`fallbacks: "default"`) - without
 * it a request the safety classifiers decline simply stops
 */
const fallbackModel = /^claude-(fable-5-[12]|opus-5(-5)?|sonnet-5-5)$/;
const fallbackBeta = "server-side-fallback-2026-07-01";

type Block = Record<string, any>;
type ProviderMessage = { role: "user" | "assistant"; content: string | Block[] };

function getUrl(instance: AiInstance, path: string): string {
    // with or without the /v1 at the end, as the addresses of the other providers are written with it
    const base = (instance.base_url?.trim() || baseUrlDefault).replace(/\/+$/, "").replace(/\/v1$/, "");
    return `${base}/v1/${path}`;
}

function getHeader(instance: AiInstance, beta?: string): Record<string, string> {
    if (!instance.api_key) {
        throw new shared.status.StatusError(422, "ai_instance_incomplete", `the ai instance ${instance.code} has no api key`);
    }
    return {
        "content-type": "application/json",
        "x-api-key": instance.api_key,
        "anthropic-version": apiVersion,
        ...(beta ? { "anthropic-beta": beta } : {}),
        ...(instance.config.header ?? {})
    };
}

function toAssistantContent(message: AiMessage): Block[] {
    // an answer of claude goes back as it came, with its thinking blocks
    if (message.provider_content?.type === "anthropic" && Array.isArray(message.provider_content.content)) {
        return message.provider_content.content as Block[];
    }
    const block: Block[] = [];
    if (message.content?.trim()) {
        block.push({ type: "text", text: message.content });
    }
    for (const call of message.tool_calls ?? []) {
        block.push({
            type: "tool_use",
            id: call.id,
            name: call.name,
            input: typeof call.arguments === "string" ? {} : call.arguments
        });
    }
    return block;
}

function toProviderMessages(messages: AiMessage[]): { system: string; messages: ProviderMessage[] } {
    const system: string[] = [];
    const result: ProviderMessage[] = [];
    let toolResult: Block[] = [];
    // the results of the tools of one turn belong into a single user message
    const flush = function () {
        if (toolResult.length > 0) {
            result.push({ role: "user", content: toolResult });
            toolResult = [];
        }
    };
    for (const message of messages) {
        if (message.role === "tool") {
            toolResult.push({
                type: "tool_result",
                tool_use_id: message.tool_call_id ?? "",
                content: message.content ?? "",
                ...(message.content?.startsWith("Error:") ? { is_error: true } : {})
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
                const content = toAssistantContent(message);
                if (content.length > 0) {
                    result.push({ role: "assistant", content });
                }
                break;
            }
            case "user":
                result.push({
                    role: "user",
                    content: message.image?.length
                        ? [
                            ...message.image.map(item => ({
                                type: "image",
                                source: { type: "base64", media_type: item.media_type, data: item.data }
                            })),
                            { type: "text", text: message.content ?? "" }
                        ]
                        : message.content ?? ""
                });
                break;
        }
    }
    flush();
    return { system: system.join("\n\n"), messages: result };
}

function toBody(chatRequest: AiAdapterChatRequest, stream: boolean): { body: Record<string, unknown>; beta?: string } {
    const { model, max_tokens, tools, tool_choice, json_schema, provider_option } = chatRequest;
    const converted = toProviderMessages(chatRequest.messages);
    const system = [converted.system];
    // a forced tool choice is refused by the current models - the model is told instead
    if (tools?.length && tool_choice && tool_choice !== "auto" && tool_choice !== "none") {
        system.push(tool_choice === "required"
            ? "Answer by calling one of the tools."
            : `Answer by calling the tool ${tool_choice.name}.`);
    }
    const { output_config: outputConfigOption, ...option } = (provider_option ?? {}) as { output_config?: Record<string, unknown> } & Record<string, unknown>;
    const fallback = fallbackModel.test(model);
    return {
        body: {
            ...option,
            model,
            max_tokens: max_tokens ?? maxTokensDefault,
            messages: converted.messages,
            ...(stream ? { stream: true } : {}),
            ...(system.some(item => item) ? { system: system.filter(item => item).join("\n\n") } : {}),
            ...(tools?.length ? {
                tools: tools.map(item => ({ name: item.name, description: item.description, input_schema: item.parameters })),
                tool_choice: { type: tool_choice === "none" ? "none" : "auto" }
            } : {}),
            ...(json_schema || outputConfigOption ? {
                output_config: {
                    ...(outputConfigOption ?? {}),
                    ...(json_schema ? { format: { type: "json_schema", schema: json_schema.schema } } : {})
                }
            } : {}),
            ...(fallback ? { fallbacks: "default" } : {})
        },
        ...(fallback ? { beta: fallbackBeta } : {})
    };
}

function toUsage(usage: any): AiUsage | null {
    if (!usage || typeof usage !== "object") {
        return null;
    }
    const prompt = Number(usage.input_tokens ?? 0) + Number(usage.cache_creation_input_tokens ?? 0) + Number(usage.cache_read_input_tokens ?? 0);
    const completion = Number(usage.output_tokens ?? 0);
    return { prompt_tokens: prompt, completion_tokens: completion, total_tokens: prompt + completion };
}

function toResult(
    instance: AiInstance,
    message: { content: Block[]; stop_reason: string | null; stop_details?: any; usage: AiUsage | null; model: string | null }
): AiAdapterChatResult {
    if (message.stop_reason === "refusal") {
        throw new shared.status.StatusError(
            422,
            "ai_refused",
            `the ai instance ${instance.code} declined the request${message.stop_details?.explanation ? `: ${message.stop_details.explanation}` : ""}`
        );
    }
    const text: string[] = [];
    const toolCalls: AiToolCall[] = [];
    for (const block of message.content) {
        if (block.type === "text" && typeof block.text === "string") {
            text.push(block.text);
        } else if (block.type === "tool_use") {
            toolCalls.push({
                id: String(block.id ?? `call_${toolCalls.length}`),
                name: String(block.name ?? ""),
                arguments: (block.input && typeof block.input === "object" ? block.input : {}) as Record<string, unknown>
            });
        }
    }
    return {
        content: text.length > 0 ? text.join("") : null,
        provider_content: message.content,
        tool_calls: toolCalls,
        finish_reason: message.stop_reason,
        usage: message.usage,
        model: message.model
    };
}

export async function chat(
    instance: AiInstance,
    chatRequest: AiAdapterChatRequest,
    signal: AbortSignal
): Promise<AiAdapterChatResult> {
    const { body, beta } = toBody(chatRequest, false);
    const response = await sendRequest(
        instance,
        getUrl(instance, "messages"),
        { method: "POST", headers: getHeader(instance, beta), body },
        signal
    );
    const result = await response.json() as any;
    return toResult(instance, {
        content: Array.isArray(result?.content) ? result.content : [],
        stop_reason: result?.stop_reason ?? null,
        stop_details: result?.stop_details,
        usage: toUsage(result?.usage),
        model: typeof result?.model === "string" ? result.model : chatRequest.model
    });
}

export async function stream(
    instance: AiInstance,
    chatRequest: AiAdapterChatRequest,
    signal: AbortSignal,
    onText: (delta: string) => void
): Promise<AiAdapterChatResult> {
    const { body, beta } = toBody(chatRequest, true);
    const response = await sendRequest(
        instance,
        getUrl(instance, "messages"),
        { method: "POST", headers: getHeader(instance, beta), body },
        signal
    );
    // the blocks of the answer by their index - each one starts, grows by deltas and stops
    const block: Block[] = [];
    const inputJson = new Map<number, string>();
    let stopReason: string | null = null;
    let stopDetails: any;
    let usage: Record<string, unknown> = {};
    let model: string | null = chatRequest.model;
    for await (const data of readServerSentEvents(response)) {
        let event: any;
        try {
            event = JSON.parse(data);
        } catch {
            continue;
        }
        switch (event?.type) {
            case "message_start":
                usage = { ...(event.message?.usage ?? {}) };
                if (typeof event.message?.model === "string") {
                    model = event.message.model;
                }
                break;
            case "content_block_start":
                block[Number(event.index)] = { ...(event.content_block ?? {}) };
                break;
            case "content_block_delta": {
                const index = Number(event.index);
                const current = block[index];
                const delta = event.delta ?? {};
                if (!current) {
                    break;
                }
                switch (delta.type) {
                    case "text_delta":
                        current.text = `${current.text ?? ""}${delta.text ?? ""}`;
                        if (delta.text) {
                            onText(delta.text);
                        }
                        break;
                    case "input_json_delta":
                        inputJson.set(index, `${inputJson.get(index) ?? ""}${delta.partial_json ?? ""}`);
                        break;
                    case "thinking_delta":
                        current.thinking = `${current.thinking ?? ""}${delta.thinking ?? ""}`;
                        break;
                    case "signature_delta":
                        current.signature = delta.signature;
                        break;
                }
                break;
            }
            case "content_block_stop": {
                const index = Number(event.index);
                const current = block[index];
                const json = inputJson.get(index);
                if (current?.type === "tool_use" && json !== undefined) {
                    try {
                        current.input = json.trim() ? JSON.parse(json) : {};
                    } catch {
                        // cut off, e.g. by max_tokens - the call is handed on without arguments
                        current.input = {};
                    }
                }
                break;
            }
            case "message_delta":
                stopReason = event.delta?.stop_reason ?? stopReason;
                stopDetails = event.delta?.stop_details ?? stopDetails;
                usage = { ...usage, ...(event.usage ?? {}) };
                break;
            case "error":
                throw new shared.status.StatusError(
                    502,
                    "ai_provider_error",
                    `the ai instance ${instance.code} ended the answer with an error: ${event.error?.message ?? event.error?.type ?? "unknown"}`
                );
        }
    }
    return toResult(instance, {
        content: block.filter(Boolean),
        stop_reason: stopReason,
        stop_details: stopDetails,
        usage: toUsage(usage),
        model
    });
}

export async function embed(instance: AiInstance): Promise<AiAdapterEmbedResult> {
    throw new shared.status.StatusError(
        422,
        "ai_capability_missing",
        `the ai instance ${instance.code} makes no embeddings - anthropic offers none, use an instance of another provider`
    );
}

export async function models(instance: AiInstance, signal: AbortSignal): Promise<string[]> {
    const result: string[] = [];
    let after: string | null = null;
    for (let page = 0; page < 10; page++) {
        const response = await sendRequest(
            instance,
            getUrl(instance, `models?limit=1000${after ? `&after_id=${encodeURIComponent(after)}` : ""}`),
            { method: "GET", headers: getHeader(instance) },
            signal
        );
        const body = await response.json() as any;
        const data: any[] = Array.isArray(body?.data) ? body.data : [];
        result.push(...data.map(item => item?.id).filter((item): item is string => typeof item === "string"));
        if (!body?.has_more || typeof body.last_id !== "string") {
            break;
        }
        after = body.last_id;
    }
    return result.sort((a, b) => a.localeCompare(b));
}
