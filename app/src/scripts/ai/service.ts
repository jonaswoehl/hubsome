import type {
    AiCallOptions,
    AiCapability,
    AiChatOptions,
    AiChatResponse,
    AiEmbedResponse,
    AiInstance,
    AiInstancePublic,
    AiInstanceTestResult,
    AiMessage,
    AiStreamOptions,
    AiUsage,
    ResourceUUID,
    Theme,
    User
} from "@src/types/index.js";
import type { AiAdapterChatRequest } from "./adapter/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import shared from "@src/scripts/shared/index.js"; 
import { recordEvent } from "@src/scripts/hook/event/shared.js";
import { getEventContext } from "@src/scripts/hook/event/context.js";
import { z } from "zod";

import { getAdapter } from "./adapter/index.js";

/**
 * every call of an ai goes through here - the backend, the listeners and the extensions (hooks `ai/*`) alike. it picks
 * the instance, puts the system prompts in front, keeps the budget, aborts after the timeout and records the event
 * `ai_instance.request` of every call (see `recordRequest`). the provider is the business of the adapter
 */

/** the event of a call - its prompt and answer are left out of what a webhook is sent */
export const requestEvent = "request";

/** a text kept in the event of a call is cut to this length */
const contentLogLength = 20000;

/** the language names the answer is asked for in - other codes are named as they are */
const localeName: Record<string, string> = {
    de: "German",
    en: "English",
    fr: "French",
    es: "Spanish",
    it: "Italian",
    nl: "Dutch",
    pl: "Polish"
};

function error(code: number, reason: string, message: string): InstanceType<typeof shared.status.StatusError> {
    return new shared.status.StatusError(code, reason, message);
}

function getInstanceAll(): AiInstance[] {
    return core.cache.core.get<AiInstance>("ai_instance") ?? [];
}

/**
 * whether an instance answers someone - a restricted one only the users it names, so no administrator who is not among
 * them either. a call for no user of the backend (none at all, a member, an extension or an api key) is answered with
 * `system_allowed` only
 */
function isAllowed(instance: AiInstance, issuer: ResourceUUID | null): boolean {
    if (instance.user_allowed === null || (issuer !== null && instance.user_allowed.includes(issuer))) {
        return true;
    }
    return instance.system_allowed && !core.cache.core.get<User>("user")?.some(item => item.uuid === issuer);
}

/** the active instances that answer someone */
export function getInstanceAllowed(issuer: ResourceUUID | null): AiInstance[] {
    return getInstanceAll().filter(item => item.active && isAllowed(item, issuer));
}

/**
 * the instance a call is made with: the one it names, otherwise the one of its purpose, otherwise the default - an
 * inactive one is never taken, and one that is restricted to other users is passed over, or refused when it is named
 */
export function resolveInstance(options: AiCallOptions = {}): AiInstance {
    const issuer = getIssuer(options);
    const active = getInstanceAllowed(issuer);
    if (options.instance) {
        const named = getInstanceAll().find(item => item.code === options.instance);
        if (!named) {
            throw error(404, "ai_instance_missing", `there is no ai instance ${options.instance}`);
        }
        if (!named.active) {
            throw error(409, "ai_instance_inactive", `the ai instance ${options.instance} is not active`);
        }
        if (!isAllowed(named, issuer)) {
            throw error(403, "ai_instance_restricted", `the ai instance ${options.instance} is restricted and does not answer this caller`);
        }
        return named;
    }
    const found = (options.purpose && options.purpose !== "default"
        ? active.find(item => item.purpose?.includes(options.purpose as string))
        : undefined)
        ?? active.find(item => item.default)
        ?? (active.length === 1 ? active.at(0) : undefined);
    if (!found) {
        if (getInstanceAll().some(item => item.active && !isAllowed(item, issuer))) {
            throw error(403, "ai_instance_restricted", "no ai instance is open to this caller - an administrator can allow it at the instance");
        }
        throw error(404, "ai_instance_missing", "no active ai instance is set up - add one in the administration under AI");
    }
    return found;
}

function assertCapability(instance: AiInstance, capability: AiCapability): void {
    if (!instance.capability?.includes(capability)) {
        throw error(
            422,
            "ai_capability_missing",
            `the ai instance ${instance.code} is not able to ${capability} - test the connection or choose another model`
        );
    }
}

/** the prompt of the active theme (`setting.ai.system_prompt` of its config) */
function getThemePrompt(): string | null {
    try {
        const theme = core.cache.core.get<Theme>("theme")?.find(item => item.active);
        const prompt = theme?.config?.setting?.ai?.system_prompt;
        return typeof prompt === "string" && prompt.trim() ? prompt.trim() : null;
    } catch {
        return null;
    }
}

/**
 * the system prompt put in front of a call: the one of the theme first, then the one of the instance, which wins
 * where they disagree - and the language the answer is asked for in
 */
export function getSystemPrompt(instance: AiInstance, locale?: string): string | null {
    const part: string[] = [];
    const themePrompt = getThemePrompt();
    if (themePrompt) {
        part.push(themePrompt);
    }
    if (instance.system_prompt?.trim()) {
        part.push(themePrompt
            ? `${instance.system_prompt.trim()}\n(Where this disagrees with the instructions above, this applies.)`
            : instance.system_prompt.trim());
    }
    if (locale) {
        part.push(`Answer in ${localeName[locale] ?? `the language with the code "${locale}"`}.`);
    }
    return part.length > 0 ? part.join("\n\n") : null;
}

/** who a call is made for - the caller says so, otherwise the user or member of the listener or request it runs in */
function getIssuer(options: AiCallOptions): ResourceUUID | null {
    return options.created_by ?? getEventContext()?.created_by ?? null;
}

/** the budget of one user at an instance: their own, otherwise the one every user has - null for none, 0 blocks */
export function getUserBudget(instance: AiInstance, issuer: ResourceUUID | null): number | null {
    if (!issuer) {
        return null;
    }
    const own = instance.budget_user?.[issuer];
    const budget = own !== undefined ? own : instance.budget_user_monthly;
    return typeof budget === "number" && budget >= 0 ? budget : null;
}

/**
 * the tokens of this calendar month, read from the events of the calls: of the instance as a whole and of the user the
 * call is made for - whichever runs out first stops the call
 */
async function assertBudget(instance: AiInstance, options: AiCallOptions): Promise<void> {
    const budget = instance.budget_monthly;
    if (typeof budget === "number" && budget >= 0) {
        const used = await database.ai_instance.data.getUsageMonthly(instance.uuid);
        if (used >= budget) {
            throw error(
                429,
                "ai_budget_exceeded",
                `the ai instance ${instance.code} used its budget of ${budget} tokens this month`
            );
        }
    }
    const issuer = getIssuer(options);
    const budgetUser = getUserBudget(instance, issuer);
    if (issuer && budgetUser !== null) {
        const used = await database.ai_instance.data.getUsageMonthly(instance.uuid, issuer);
        if (used >= budgetUser) {
            throw error(
                429,
                "ai_budget_user_exceeded",
                `the budget of ${budgetUser} tokens this month at the ai instance ${instance.code} is used up`
            );
        }
    }
}

/** aborts with the signal of the caller and after the timeout of the instance */
function getSignal(instance: AiInstance, signal?: AbortSignal): AbortSignal {
    const timeout = AbortSignal.timeout(Math.max(1, instance.timeout || 60) * 1000);
    return signal ? AbortSignal.any([signal, timeout]) : timeout;
}

function cut(text: string | null | undefined): string | null {
    if (typeof text !== "string") {
        return null;
    }
    return text.length > contentLogLength ? `${text.slice(0, contentLogLength)} …` : text;
}

/**
 * the messages of a call as its event keeps them: the newest ones, as long as they fit into the limit together - a
 * long conversation sends its whole history with every call, which would be stored again each time
 */
function toPromptLog(messages: AiMessage[]): { role: AiMessage["role"]; content: string | null }[] {
    const kept: { role: AiMessage["role"]; content: string | null }[] = [];
    let length = 0;
    for (const item of [...messages].reverse()) {
        const content = cut(item.content);
        length += content?.length ?? 0;
        if (kept.length > 0 && length > contentLogLength) {
            break;
        }
        kept.unshift({ role: item.role, content });
    }
    return kept;
}

/**
 * records the event `ai_instance.request` of a call: who made it for what, the model, the tokens and the time it took -
 * with the prompt and the answer, unless the instance says otherwise (`log_content`). the event is kept as long as
 * every event (`EVENT_RETENTION_DAYS`), a webhook gets it without prompt and answer
 */
async function recordRequest(
    instance: AiInstance,
    options: AiCallOptions,
    detail: {
        kind: "chat" | "embed" | "test";
        started: number;
        model: string | null;
        usage: AiUsage | null;
        messages?: AiMessage[];
        answer?: string | null;
        tool?: string[];
        finish_reason?: string | null;
        error?: unknown;
    }
): Promise<void> {
    const logContent = instance.log_content;
    await recordEvent({
        resource: "ai_instance",
        resource_uuid: instance.uuid,
        event: requestEvent,
        source: options.source ?? "core",
        ...(options.created_by ? { created_by: options.created_by } : {}),
        data: {
            kind: detail.kind,
            purpose: options.purpose ?? null,
            model: detail.model,
            duration_ms: Math.round(performance.now() - detail.started),
            usage: detail.usage,
            ...(detail.finish_reason !== undefined ? { finish_reason: detail.finish_reason } : {}),
            ...(detail.tool?.length ? { tool: detail.tool } : {}),
            ...(detail.error !== undefined ? { error: cut(detail.error instanceof Error ? detail.error.message : (detail.error as { message?: string })?.message ?? String(detail.error)) } : {}),
            ...(logContent && detail.messages ? {
                prompt: toPromptLog(detail.messages)
            } : {}),
            ...(logContent && detail.answer !== undefined ? { response: cut(detail.answer) } : {})
        }
    });
}

/**
 * the system messages at the start as one - the chat templates of some local models take a single one only
 */
function mergeSystem(messages: AiMessage[]): AiMessage[] {
    const leading: string[] = [];
    let index = 0;
    for (; index < messages.length && messages[index]?.role === "system"; index++) {
        const content = messages[index]?.content;
        if (content?.trim()) {
            leading.push(content.trim());
        }
    }
    const rest = messages.slice(index);
    return leading.length > 0 ? [{ role: "system", content: leading.join("\n\n") }, ...rest] : rest;
}

/** the calls of the last minute per instance, for its rate limit - in memory, so per process */
const callLog = new Map<string, number[]>();

/** refuses a call once the instance took as many calls within a minute as its rate limit allows */
function assertRateLimit(instance: AiInstance): void {
    const limit = instance.rate_limit;
    if (!limit || limit <= 0) {
        return;
    }
    const now = Date.now();
    const recent = (callLog.get(instance.uuid) ?? []).filter(time => now - time < 60_000);
    if (recent.length >= limit) {
        callLog.set(instance.uuid, recent);
        throw error(
            429,
            "ai_rate_limited",
            `the ai instance ${instance.code} takes ${limit} calls a minute - try again in ${Math.ceil((60_000 - (now - (recent.at(0) ?? now))) / 1000)} seconds`
        );
    }
    recent.push(now);
    callLog.set(instance.uuid, recent);
}

/** personal data (members, orders) leaves the own servers only if the instance says so */
function assertPersonalData(instance: AiInstance, options: AiCallOptions): void {
    if (options.personal_data && instance.data_policy === "external" && !instance.personal_data_allowed) {
        throw error(
            403,
            "ai_personal_data_blocked",
            `the ai instance ${instance.code} is an external provider and may not be sent personal data`
        );
    }
}

async function run(
    messages: AiMessage[],
    options: AiChatOptions,
    onText?: (delta: string) => void
): Promise<AiChatResponse> {
    if (!Array.isArray(messages) || messages.length === 0) {
        throw error(400, "ai_messages_missing", "a chat requires at least one message");
    }
    const instance = resolveInstance(options);
    if (!instance.model) {
        throw error(422, "ai_instance_incomplete", `the ai instance ${instance.code} has no model`);
    }
    if (options.tools?.length) {
        assertCapability(instance, "tools");
    }
    if (messages.some(item => item.image?.length)) {
        assertCapability(instance, "vision");
    }
    assertPersonalData(instance, options);
    await assertBudget(instance, options);
    assertRateLimit(instance);
    const systemPrompt = getSystemPrompt(instance, options.locale);
    // an answer without text and calls says nothing, and some providers refuse a history that holds one
    const messagesGiven = messages.filter(item => !(item.role === "assistant" && !item.content?.trim() && !item.tool_calls?.length));
    const messagesComplete = mergeSystem(systemPrompt
        ? [{ role: "system", content: systemPrompt }, ...messagesGiven]
        : messagesGiven);
    const temperature = options.temperature ?? instance.temperature ?? undefined;
    const maxTokens = options.max_tokens ?? instance.max_output_tokens ?? undefined;
    const chatRequest: AiAdapterChatRequest = {
        messages: messagesComplete,
        model: instance.model,
        ...(temperature !== undefined ? { temperature } : {}),
        ...(maxTokens !== undefined ? { max_tokens: maxTokens } : {}),
        ...(options.tools ? { tools: options.tools } : {}),
        ...(options.tool_choice ? { tool_choice: options.tool_choice } : {}),
        ...(options.json_schema ? { json_schema: options.json_schema } : {}),
        ...(instance.config.provider_option || options.provider_option
            ? { provider_option: { ...(instance.config.provider_option ?? {}), ...(options.provider_option ?? {}) } }
            : {})
    };
    const started = performance.now();
    try {
        const adapter = getAdapter(instance.type);
        const signal = getSignal(instance, options.signal);
        const result = onText
            ? await adapter.stream(instance, chatRequest, signal, onText)
            : await adapter.chat(instance, chatRequest, signal);
        await recordRequest(instance, options, {
            kind: "chat",
            started,
            model: result.model,
            usage: result.usage,
            messages: messagesComplete,
            answer: result.content,
            tool: result.tool_calls.map(item => item.name),
            finish_reason: result.finish_reason
        });
        return {
            message: {
                role: "assistant",
                content: result.content,
                ...(result.tool_calls.length > 0 ? { tool_calls: result.tool_calls } : {}),
                ...(result.provider_content !== undefined
                    ? { provider_content: { type: instance.type, content: result.provider_content } }
                    : {})
            },
            tool_calls: result.tool_calls,
            finish_reason: result.finish_reason,
            usage: result.usage,
            model: result.model,
            instance: instance.code
        };
    } catch (failure) {
        await recordRequest(instance, options, {
            kind: "chat",
            started,
            model: instance.model,
            usage: null,
            messages: messagesComplete,
            error: failure
        });
        throw failure;
    }
}

export async function chat(messages: AiMessage[], options: AiChatOptions = {}): Promise<AiChatResponse> {
    return run(messages, options);
}

/**
 * a chat whose answer arrives piece by piece: `on_text` gets the text as the model writes it, the whole answer is
 * returned once it is complete - like `chat`. the thoughts some models write first (`<think>`) are streamed as well
 */
export async function stream(messages: AiMessage[], options: AiStreamOptions = {}): Promise<AiChatResponse> {
    const { on_text: onText, ...chatOptions } = options;
    return run(messages, chatOptions, onText ?? (() => undefined));
}

export async function complete(prompt: string, options: AiChatOptions = {}): Promise<string> {
    if (typeof prompt !== "string" || !prompt.trim()) {
        throw error(400, "ai_prompt_missing", "a prompt is required");
    }
    const result = await chat([{ role: "user", content: prompt }], options);
    return stripReasoning(result.message.content ?? "").trim();
}

/** the thoughts some models (e.g. qwen, deepseek) write before their answer */
function stripReasoning(text: string): string {
    return text.replace(/<think>[\s\S]*?<\/think>/gi, "");
}

/** the json of an answer - also when the model wrapped it in a code block or wrote something around it */
export function parseJson(text: string): unknown {
    const cleaned = stripReasoning(text).trim();
    // the answer as it is first: valid json may hold a code block in one of its texts
    try {
        return JSON.parse(cleaned);
    } catch {
        // wrapped or with text around it, below
    }
    const fenced = cleaned.match(/^```(?:json)?\s*([\s\S]*?)```$/i);
    const candidate = (fenced?.[1] ?? cleaned).trim();
    try {
        return JSON.parse(candidate);
    } catch {
        const start = candidate.search(/[[{]/);
        const end = Math.max(candidate.lastIndexOf("}"), candidate.lastIndexOf("]"));
        if (start >= 0 && end > start) {
            return JSON.parse(candidate.slice(start, end + 1));
        }
        throw new Error("the answer holds no json");
    }
}

/** a zod schema - told apart from a json schema by its `safeParse` */
interface ZodLike {
    safeParse: (value: unknown) => { success: boolean; data?: unknown; error?: { message: string } };
}

function isZod(schema: unknown): schema is ZodLike {
    return typeof (schema as ZodLike)?.safeParse === "function";
}

/**
 * checks a value against the parts of a json schema an answer of an ai gets wrong most often: the type, the required
 * properties, the properties of objects and the items of lists, enums and the length of strings. not a whole validator
 * - for that, hand `ai/structured` a zod schema
 */
export function validateJsonSchema(value: unknown, schema: Record<string, any>, path = "answer"): string[] {
    const problem: string[] = [];
    const type = schema?.type;
    const typeOf = Array.isArray(value) ? "array" : value === null ? "null" : typeof value;
    const typeList: string[] = Array.isArray(type) ? type : type ? [type] : [];
    if (typeList.length > 0) {
        const fits = typeList.some(item => item === typeOf || (item === "integer" && Number.isInteger(value)) || (item === "number" && typeOf === "number"));
        if (!fits) {
            return [`${path} is ${typeOf}, expected ${typeList.join(" or ")}`];
        }
    }
    if (Array.isArray(schema?.enum) && !schema.enum.includes(value)) {
        problem.push(`${path} is none of ${schema.enum.map(String).join(", ")}`);
    }
    if (typeof value === "string" && typeof schema?.maxLength === "number" && value.length > schema.maxLength) {
        problem.push(`${path} is longer than ${schema.maxLength} characters`);
    }
    if (typeOf === "object" && value && typeof schema?.properties === "object") {
        const record = value as Record<string, unknown>;
        for (const key of Array.isArray(schema.required) ? schema.required : []) {
            if (!(key in record)) {
                problem.push(`${path}.${key} is missing`);
            }
        }
        for (const [key, propertySchema] of Object.entries(schema.properties as Record<string, any>)) {
            if (key in record) {
                problem.push(...validateJsonSchema(record[key], propertySchema, `${path}.${key}`));
            }
        }
    }
    if (Array.isArray(value) && schema?.items && typeof schema.items === "object") {
        value.forEach((item, index) => problem.push(...validateJsonSchema(item, schema.items, `${path}[${index}]`)));
    }
    return problem;
}

/**
 * an answer as an object of a schema - a zod schema or a json schema. a model able to (`json_schema`) is held to it by
 * the provider, any other is asked for it in the prompt. an answer that does not fit is asked for once more, with what
 * was wrong
 */
export async function structured<T = unknown>(
    prompt: string,
    schema: Record<string, unknown> | ZodLike,
    options: AiChatOptions & { schema_name?: string } = {}
): Promise<T> {
    if (typeof prompt !== "string" || !prompt.trim()) {
        throw error(400, "ai_prompt_missing", "a prompt is required");
    }
    const jsonSchema = isZod(schema)
        ? z.toJSONSchema(schema as never) as Record<string, unknown>
        : schema;
    const { schema_name: schemaName = "answer", ...chatOptions } = options;
    const instance = resolveInstance(chatOptions);
    const native = instance.capability?.includes("json_schema");
    const instruction = `Answer only with a JSON value that follows this JSON schema, without any text around it:\n${JSON.stringify(jsonSchema)}`;
    const messages: AiMessage[] = [
        ...(native ? [] : [{ role: "system" as const, content: instruction }]),
        { role: "user", content: prompt }
    ];
    let lastProblem = "";
    for (let attempt = 0; attempt < 2; attempt++) {
        const result = await chat(messages, {
            ...chatOptions,
            instance: instance.code,
            ...(native ? { json_schema: { name: schemaName.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64) || "answer", schema: jsonSchema } } : {})
        });
        const answer = result.message.content ?? "";
        try {
            const value = parseJson(answer);
            if (isZod(schema)) {
                const parsed = schema.safeParse(value);
                if (parsed.success) {
                    return parsed.data as T;
                }
                lastProblem = parsed.error?.message ?? "the answer does not fit the schema";
            } else {
                const problem = validateJsonSchema(value, jsonSchema);
                if (problem.length === 0) {
                    return value as T;
                }
                lastProblem = problem.join("; ");
            }
        } catch (failure) {
            lastProblem = failure instanceof Error ? failure.message : String(failure);
        }
        messages.push(
            { role: "assistant", content: answer },
            { role: "user", content: `That answer is not valid: ${lastProblem}. ${instruction}` }
        );
    }
    throw error(422, "ai_invalid_answer", `the answer of the ai instance ${instance.code} does not fit the schema: ${lastProblem}`);
}

export async function embed(input: string | string[], options: AiCallOptions = {}): Promise<AiEmbedResponse> {
    const texts = (Array.isArray(input) ? input : [input]).map(String);
    if (texts.length === 0) {
        throw error(400, "ai_input_missing", "embeddings require at least one text");
    }
    const instance = resolveInstance(options);
    const model = instance.model_embedding;
    if (!model) {
        throw error(422, "ai_capability_missing", `the ai instance ${instance.code} has no embedding model`);
    }
    assertPersonalData(instance, options);
    await assertBudget(instance, options);
    assertRateLimit(instance);
    const started = performance.now();
    try {
        const result = await getAdapter(instance.type).embed(instance, texts, model, getSignal(instance, options.signal));
        await recordRequest(instance, options, { kind: "embed", started, model: result.model, usage: result.usage });
        return { ...result, instance: instance.code };
    } catch (failure) {
        await recordRequest(instance, options, { kind: "embed", started, model, usage: null, error: failure });
        throw failure;
    }
}

/** the models the endpoint of an instance offers - also of an instance that is not active or has no model yet */
export async function listModels(instance: AiInstance): Promise<string[]> {
    return getAdapter(instance.type).models(instance, getSignal(instance));
}

/** the active instances as anyone but the administration may see them */
export function listInstance(): AiInstancePublic[] {
    const issuer = getIssuer({});
    return getInstanceAll()
        .filter(item => item.active)
        .map(item => database.ai_instance.shared.toPublic(item, isAllowed(item, issuer)));
}

export function getInstance(code: string): AiInstancePublic | null {
    const found = getInstanceAll().find(item => item.code === code && item.active);
    return found ? database.ai_instance.shared.toPublic(found, isAllowed(found, getIssuer({}))) : null;
}

const testTool = {
    name: "report_status",
    description: "Reports a status word.",
    parameters: {
        type: "object",
        properties: { status: { type: "string" } },
        required: ["status"]
    }
};

/**
 * tests the connection of an instance, active or not: the models of the endpoint, a short chat, and what the model is
 * able to do - tools, json schema and embeddings. a part that fails is left out of the capabilities
 */
export async function testInstance(instance: AiInstance): Promise<AiInstanceTestResult> {
    const started = performance.now();
    const adapter = getAdapter(instance.type);
    const capability: AiCapability[] = [];
    let model: string[] = [];
    const finish = (ok: boolean, failure: unknown): AiInstanceTestResult => ({
        ok,
        model,
        capability,
        duration_ms: Math.round(performance.now() - started),
        error: failure === null ? null : (failure instanceof Error ? failure.message : (failure as { message?: string })?.message ?? String(failure))
    });
    try {
        model = await adapter.models(instance, getSignal(instance));
    } catch {
        // not every server lists its models - the chat below tells whether the instance works
    }
    if (!instance.model) {
        return finish(false, new Error("choose a model first"));
    }
    const base = { model: instance.model, max_tokens: 2048, temperature: 0 };
    try {
        await adapter.chat(instance, { ...base, messages: [{ role: "user", content: "Reply with the word OK." }] }, getSignal(instance));
    } catch (failure) {
        await recordRequest(instance, { source: "core" }, { kind: "test", started, model: instance.model, usage: null, error: failure });
        return finish(false, failure);
    }
    try {
        const result = await adapter.chat(instance, {
            ...base,
            messages: [{ role: "user", content: "Call the tool report_status with the status ok." }],
            tools: [testTool],
            tool_choice: "required"
        }, getSignal(instance));
        if (result.tool_calls.some(item => item.name === testTool.name)) {
            capability.push("tools");
        }
    } catch {
        // no tools
    }
    try {
        const result = await adapter.chat(instance, {
            ...base,
            messages: [{ role: "user", content: "Give the status ok as JSON." }],
            json_schema: { name: "status", schema: { ...testTool.parameters, additionalProperties: false } }
        }, getSignal(instance));
        const value = parseJson(result.content ?? "") as { status?: unknown };
        if (typeof value?.status === "string") {
            capability.push("json_schema");
        }
    } catch {
        // no json schema
    }
    if (instance.model_embedding) {
        try {
            const result = await adapter.embed(instance, ["ok"], instance.model_embedding, getSignal(instance));
            if ((result.embedding.at(0)?.length ?? 0) > 0) {
                capability.push("embedding");
            }
        } catch {
            // no embeddings
        }
    }
    await recordRequest(instance, { source: "core" }, { kind: "test", started, model: instance.model, usage: null });
    return finish(true, null);
}
