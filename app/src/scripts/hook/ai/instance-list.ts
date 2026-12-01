import type { AiInstancePublic } from "@src/types/index.js";

import { listInstance } from "@src/scripts/ai/service.js";

/** the active ai instances and what they are able to do - without their keys */
export default async function (): Promise<AiInstancePublic[]> {
    return listInstance();
}
