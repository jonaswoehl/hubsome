import type { AiChatResponse, AiMessage, AiStreamOptions } from "@src/types/index.js";

import { stream } from "@src/scripts/ai/service.js";

/**
 * a chat whose answer arrives piece by piece - `options.on_text` gets the text as the model writes it (e.g. to hand
 * it on to the browser with `client.execute`), the whole answer is returned once it is complete, like `ai/chat`
 */
export default async function (messages: AiMessage[], options?: AiStreamOptions): Promise<AiChatResponse> {
    return stream(messages, options ?? {});
}
