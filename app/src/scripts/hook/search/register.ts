import type { SearchSourceDefinition } from "@src/types/index.js";

import { registerSearchSource } from "@src/scripts/search/entry.js";

/**
 * registers a source of entries for a search - called by an extension in its `init`, on every boot. the entries are
 * no items of a resource (e.g. the sections of a theme, the pages of an external service, a page of the backend the
 * extension adds)
 */
export default async function (definition: SearchSourceDefinition): Promise<void> {
    registerSearchSource(definition);
}
