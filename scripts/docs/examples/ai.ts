// the examples of the hooks of the ai for docs/hooks.md - checked by the compiler (npm run docs:examples), never run.
// what lies between `// #region <hook>` and `// #endregion` is shown with the hook, the comment `// →` is what it
// returns
import type { AiMessage, ContextShared } from "@hubsome/types";

declare const utility: ContextShared;
declare const lookUpOrder: (reference: string) => Promise<Record<string, unknown>>;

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
