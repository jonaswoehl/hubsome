import type { AiChatOptions } from "@src/types/index.js";

import { structured } from "@src/scripts/ai/service.js";

/**
 * the answer as an object of a schema - a json schema or a zod schema. an answer that does not fit is asked for once
 * more, then the hook throws `ai_invalid_answer`
 */
export default async function <T = unknown>(
    prompt: string,
    schema: Parameters<typeof structured>[1],
    options?: AiChatOptions & { schema_name?: string }
): Promise<T> {
    return structured<T>(prompt, schema, options ?? {});
}
