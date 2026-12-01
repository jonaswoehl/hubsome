import type { AiChatOptions, AiChatResponse, AiMessage } from "@src/types/index.js";

import { chat } from "@src/scripts/ai/service.js";

/**
 * a chat with an ai instance - the messages of the conversation, optionally with tools (see `AiChatOptions`). the
 * instance is the one named, otherwise the one of the purpose, otherwise the default
 */
export default async function (messages: AiMessage[], options?: AiChatOptions): Promise<AiChatResponse> {
    return chat(messages, options ?? {});
}
