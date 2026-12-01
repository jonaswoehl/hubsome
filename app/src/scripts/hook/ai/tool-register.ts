import type { AiToolDefinition } from "@src/types/index.js";

import { registerTool } from "@src/scripts/ai/tool/catalog.js";

/**
 * registers a tool for the assistant of the backend - called by an extension in its `init`, on every boot. the tool
 * names the resource it acts on and what it does to it (`resource`, `action`): only a user whose role reaches that
 * resource is offered the tool, and a tool that writes runs only once the user confirmed the call. with `mcp: true`
 * the mcp server offers the tool to api keys with that permission as well. set `source` to the code of the extension
 */
export default async function (definition: AiToolDefinition): Promise<void> {
    registerTool(definition);
}
