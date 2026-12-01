import type { AiChatOptions } from "@src/types/index.js";

import { complete } from "@src/scripts/ai/service.js";

/** one prompt, the answer as text */
export default async function (prompt: string, options?: AiChatOptions): Promise<string> {
    return complete(prompt, options ?? {});
}
