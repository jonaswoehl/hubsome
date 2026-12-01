import type { AiCallOptions, AiEmbedResponse } from "@src/types/index.js";

import { embed } from "@src/scripts/ai/service.js";

/** the embeddings of one or more texts - with the embedding model of the instance */
export default async function (input: string | string[], options?: AiCallOptions): Promise<AiEmbedResponse> {
    return embed(input, options ?? {});
}
