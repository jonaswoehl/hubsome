// the examples of the hooks of the ai for docs/hooks.md - checked by the compiler (npm run docs:examples), never run.
// what lies between `// #region <hook>` and `// #endregion` is shown with the hook, the comment `// →` is what it
// returns
import type { AiMessage, Context, ContextShared, ResourceUUID } from "@hubsome/types";

declare const utility: ContextShared;
declare const lookUpOrder: (reference: string) => Promise<Record<string, unknown>>;
declare const aiInstanceUuid: ResourceUUID;
declare const userUuid: ResourceUUID;

// #region ai/chat
// a conversation with one tool: the hook returns the calls the model asks for, the caller runs them and calls again
// with their results - until the model answers without a call
export async function answer(question: string): Promise<string | null> {
    const tools = [{
        name: "order_status",
        description: "The status of an order by its reference number",
        parameters: { type: "object", properties: { reference: { type: "string" } }, required: ["reference"] }
    }];
    const messages: AiMessage[] = [
        { role: "system", content: "You answer questions of customers about their orders." },
        { role: "user", content: question }
    ];
    for (let round = 0; round < 5; round++) {
        const result = await utility.hook["ai/chat"](messages, { purpose: "assistant", tools, source: "shop_support" });
        // → { message: { role: "assistant", content: null, tool_calls: [ … ] }, finish_reason: "tool_calls",
        //     tool_calls: [{ id: "call_1", name: "order_status", arguments: { reference: "A-1042" } }],
        //     usage: { prompt_tokens: 412, completion_tokens: 23, total_tokens: 435 }, model: "…", instance: "default" }
        messages.push(result.message);
        if (result.tool_calls.length === 0) {
            return result.message.content;
        }
        for (const call of result.tool_calls) {
            const argument = typeof call.arguments === "string" ? JSON.parse(call.arguments) : call.arguments;
            const status = await lookUpOrder(String(argument.reference));
            messages.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(status) });
        }
    }
    return null;
}
// #endregion

export async function aiStructured(description: string): Promise<void> {
    // #region ai/structured
    // a teaser and three keywords for an event - the answer is checked against the schema and asked for once more
    // when it does not fit
    const result = await utility.hook["ai/structured"]<{ teaser: string; keyword: string[] }>(
        `Write a teaser of two sentences and three keywords for this event:\n${description}`,
        {
            type: "object",
            properties: {
                teaser: { type: "string", maxLength: 300 },
                keyword: { type: "array", items: { type: "string" } }
            },
            required: ["teaser", "keyword"]
        },
        { purpose: "content", locale: utility.locale.getCurrent(), source: "event_extension" }
    );
    // → { teaser: "Music, food and the longest evening of the year …", keyword: ["summer", "party", "garden"] }
    // #endregion
    void result;
}

export async function aiToolRegister(): Promise<void> {
    // #region ai/tool/register
    // in the init of an extension: the assistant of the backend - and with mcp: true the MCP server - may create
    // events. a user needs the permission to create items of event, and confirms the plan before it runs
    await utility.hook["ai/tool/register"]({
        name: "event_create",
        description: "Creates an event with a title and the time it starts at",
        parameters: {
            type: "object",
            properties: {
                title: { type: "string" },
                starts_at: { type: "string", format: "date-time" }
            },
            required: ["title", "starts_at"]
        },
        resource: "event",
        action: "create",
        mcp: true,
        describe: argument => `Create the event "${argument.title}"`,
        run: async (argument, actor) => utility.hook["shared/create"]({ ...argument, created_by: actor.uuid }, "event")
    });
    // → nothing - the tool holds until the next boot
    // #endregion
}

export async function aiComplete(text: string): Promise<void> {
    // #region ai/complete
    // one prompt, the answer as plain text - for a short task without a conversation or tools. the thoughts some
    // models write first (`<think>`) are stripped
    const summary = await utility.hook["ai/complete"](
        `Summarize this review of a customer in one sentence:\n${text}`,
        { purpose: "content", max_tokens: 120, temperature: 0.2, source: "review_extension" }
    );
    // → "The customer loves the hoodie but found the delivery slow."
    // #endregion
    void summary;
}

export async function aiEmbed(): Promise<void> {
    // #region ai/embed
    // the embeddings of the titles of two pages, e.g. to find similar content - made with the embedding model of
    // the instance, one array of numbers per text in the order given
    const result = await utility.hook["ai/embed"](
        ["How to support the project", "Donate to hubsome"],
        { instance: "local", source: "related_pages" }
    );
    // → { embedding: [[0.0132, -0.0871, …], [0.0094, -0.0712, …]],
    //     usage: { prompt_tokens: 11, completion_tokens: 0, total_tokens: 11 }, model: "nomic-embed-text", instance: "local" }
    // #endregion
    void result;
}

export async function aiInstanceGet(): Promise<void> {
    // #region ai/instance/get
    // whether the instance an extension wants to use is there, answers the caller and can call tools - before offering
    // a feature that needs it. null for an unknown or inactive instance
    const instance = await utility.hook["ai/instance/get"]("local");
    const toolsAvailable = Boolean(instance?.allowed && instance.capability.includes("tools"));
    // → { code: "local", name: "Ollama", type: "openai_compatible", model: "qwen3:14b",
    //     capability: ["tools", "json_schema", "embedding"], purpose: ["content"], default: true, data_policy: "local",
    //     restricted: false, allowed: true }
    // #endregion
    void toolsAvailable;
}

export async function aiInstanceList(): Promise<void> {
    // #region ai/instance/list
    // the active instances that keep the content in the own infrastructure - e.g. for a call with personal data
    const instance = await utility.hook["ai/instance/list"]();
    const local = instance.filter(item => item.data_policy === "local").map(item => item.code);
    // → [{ code: "local", name: "Ollama", type: "openai_compatible", model: "qwen3:14b", capability: [ … ],
    //      purpose: ["content"], default: true, data_policy: "local", restricted: false, allowed: true }, { code: "claude", type: "anthropic", … }]
    // #endregion
    void local;
}

// #region ai/stream
// a listener of a chat box on the website: the answer appears while the model writes it - every piece goes to a
// function the theme defines on window (`window.chat.append`), the whole answer is returned at the end
export async function chatAnswer(question: string, listener: Context): Promise<void> {
    const result = await listener.hook["ai/stream"](
        [
            { role: "system", content: "You answer questions about the opening hours and the menu of the café." },
            { role: "user", content: question }
        ],
        {
            purpose: "assistant",
            locale: listener.locale.getCurrent(),
            source: "cafe_chat",
            on_text: delta => listener.client.execute("chat.append", delta)
        }
    );
    // → { message: { role: "assistant", content: "We are open from 8 to 18 …" }, tool_calls: [], finish_reason: "stop",
    //     usage: { … }, model: "qwen3:14b", instance: "local" }
    listener.client.execute("chat.done", result.message.content);
}
// #endregion

export async function aiInstanceCreate(): Promise<void> {
    // #region ai_instance/create
    // a local Ollama server for the content and the embeddings - the first instance becomes the default. `code` is
    // how extensions and the settings name it, the key is stored encrypted (a local server needs none)
    const instance = await utility.hook["ai_instance/create"]({
        type: "openai_compatible",
        code: "local",
        name: "Ollama",
        description: "The server in the office",
        base_url: "http://ollama:11434/v1",
        api_key: null,
        model: "qwen3:14b",
        model_embedding: "nomic-embed-text",
        timeout: 120,
        capability: ["tools", "json_schema", "embedding"],
        purpose: ["content", "translate"],
        data_policy: "local",
        log_content: false,
        budget_monthly: null,
        rate_limit: 30,
        active: true,
        created_by: userUuid
    });
    // → { uuid: "c7a2…", type: "openai_compatible", code: "local", name: "Ollama", model: "qwen3:14b", default: true,
    //     active: true, config: { header: null, provider_option: null }, _resource: "ai_instance", … }
    // #endregion
    void instance;
}

export async function aiInstanceUpdate(): Promise<void> {
    // #region ai_instance/update
    // another model and a monthly budget - `type`, `code` and `name` are required every time, a setting left out
    // keeps its value. `config` replaces the stored one as a whole, `api_key: null` would remove the key
    const instance = await utility.hook["ai_instance/update"]({
        uuid: aiInstanceUuid,
        type: "anthropic",
        code: "claude",
        name: "Claude",
        model: "claude-sonnet-5-5",
        budget_monthly: 2_000_000,
        budget_user_monthly: 200_000,
        config: { header: null, provider_option: { top_p: 0.9 } },
        updated_by: userUuid
    });
    // → { uuid: "e90d…", type: "anthropic", code: "claude", model: "claude-sonnet-5-5", budget_monthly: 2000000, … }
    // #endregion
    void instance;
}

export async function aiInstanceDelete(): Promise<void> {
    // #region ai_instance/delete
    // the events of its calls stay as its history. was it the default, the single active instance left takes over -
    // with more than one, none is the default until one is chosen
    await utility.hook["ai_instance/delete"](aiInstanceUuid);
    // → nothing
    // #endregion
}

export async function aiInstanceModels(): Promise<void> {
    // #region ai_instance/models
    // the models the endpoint offers, to choose the first one of a new instance - the list is kept with the instance
    // (`config.model_available`); works for an inactive instance and one without a model
    const model = await utility.hook["ai_instance/models"](aiInstanceUuid);
    // → ["qwen3:14b", "qwen3:32b", "llama3.3:70b", "nomic-embed-text"]
    // #endregion
    void model;
}

export async function aiInstanceTest(): Promise<void> {
    // #region ai_instance/test
    // checks the connection before the instance is turned on - a failed one does not throw, `ok` is false with the
    // reason in `error`. the capabilities found are stored with the instance
    const result = await utility.hook["ai_instance/test"](aiInstanceUuid);
    if (!result.ok) {
        console.log(`the instance does not answer: ${result.error}`);
    }
    // → { ok: true, model: ["qwen3:14b", "nomic-embed-text"], capability: ["tools", "json_schema", "embedding"],
    //     duration_ms: 1840, error: null }
    // #endregion
}
