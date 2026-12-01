import type { AiToolActor, AiToolDefinition } from "@src/types/index.js";

import { coreTool } from "./core.js";

/**
 * the tools the assistant of the backend may call - and, where a tool says so (`mcp`), the mcp server for api keys.
 * the tools of hubsome itself and the ones extensions register in their `init` with the hook
 * `ai/tool/register`. every tool names the resource it acts on and what it does to it: whoever calls it is checked
 * against that first, by the components of their role or the permissions of their api key
 */

const namePattern = /^[a-z][a-z0-9_]{1,62}$/;

/** the tools of the extensions - declared anew on every boot */
const registered = new Map<string, AiToolDefinition>();

export function registerTool(definition: AiToolDefinition): void {
    if (!definition || typeof definition !== "object") {
        throw "a tool is an object with name, description, parameters, resource, action and run";
    }
    const { name, description, parameters, resource, action, run } = definition;
    if (typeof name !== "string" || !namePattern.test(name)) {
        throw `the name of a tool takes lower case letters, digits and _ and starts with a letter: ${name}`;
    }
    if (coreTool.some(item => item.name === name)) {
        throw `the tool ${name} is a tool of hubsome - choose another name`;
    }
    if (typeof description !== "string" || !description.trim()) {
        throw `the tool ${name} requires a description - the ai decides by it when to call the tool`;
    }
    if (!parameters || typeof parameters !== "object" || parameters.type !== "object") {
        throw `the parameters of the tool ${name} are a json schema of the type object`;
    }
    if (typeof resource !== "string" || !resource) {
        throw `the tool ${name} requires the resource it acts on - whoever calls it needs access to that resource`;
    }
    if (!["create", "read", "update", "delete"].includes(action)) {
        throw `the action of the tool ${name} is create, read, update or delete`;
    }
    if (typeof run !== "function") {
        throw `the tool ${name} requires the function run`;
    }
    registered.set(name, { ...definition, source: definition.source ?? "extension" });
}

export function clearToolRegistered(): void {
    registered.clear();
}

export function getToolAll(): AiToolDefinition[] {
    return [...coreTool, ...registered.values()];
}

export function getTool(name: string): AiToolDefinition | null {
    return getToolAll().find(item => item.name === name) ?? null;
}

/**
 * the resource a call acts on - a tool for any resource (`resource: "*"`) names it in its arguments
 */
export function getToolResource(tool: AiToolDefinition, argument: Record<string, any>): string {
    return tool.resource === "*" ? String(argument?.resource ?? "") : tool.resource;
}

/** whether a tool writes - a call of it waits for the person to confirm it */
export function isWriting(tool: AiToolDefinition): boolean {
    return tool.action !== "read";
}

/** the tools an actor may be offered - a tool for any resource is offered and checked when it is called */
export function getToolFor(actor: AiToolActor): AiToolDefinition[] {
    return getToolAll().filter(item => item.resource === "*" || actor.can(item.resource, item.action));
}

/**
 * runs a tool for an actor - refused unless the actor may do what the tool does to its resource. the check is made
 * here, with the arguments of the call, whatever the model was offered
 */
export async function runTool(tool: AiToolDefinition, argument: Record<string, any>, actor: AiToolActor): Promise<unknown> {
    const resource = getToolResource(tool, argument);
    // a tool for any resource that is called without one checks the actor itself (list_resources)
    if (resource && !actor.can(resource, tool.action)) {
        throw `no permission to ${tool.action} ${resource}`;
    }
    return await tool.run(argument ?? {}, actor);
}
