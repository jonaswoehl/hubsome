import type { AiInstancePublic } from "@src/types/index.js";

import { getInstance } from "@src/scripts/ai/service.js";

/** an active ai instance by its id - without its key, null if there is none */
export default async function (code: string): Promise<AiInstancePublic | null> {
    return getInstance(code);
}
