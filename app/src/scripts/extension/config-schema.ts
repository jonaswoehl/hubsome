/**
 * the schema of the config.json of an extension - the one source of what an extension may set there:
 * - the boot checks the config.json of every extension of the active theme against it (see `validateConfig`)
 * - docs/schema.mjs writes docs/schema/extension-config.json from it, the JSON Schema a config.json names with
 *   `"$schema"` so an editor completes and checks it
 * - `ExtensionConfig` of the types has to describe the same object - the check at the end of this file fails the
 *   build when they part
 */
import { z } from "zod";

import type { ExtensionConfig } from "@types";

import {
    getInformationSchema,
    getSchemaKey,
    getSchemaUrl,
    logIssuesWith,
    validateWith,
    type Equal,
    type Expand
} from "../shared/config-schema.js";

/** where the JSON Schema of a config.json is published - written by docs/schema.mjs */
export const extensionConfigSchemaUrl = getSchemaUrl("extension");

const endpointSchema = z
    .strictObject({
        method: z.enum(["get", "post", "put", "patch", "delete"]).describe("The method, it sets the permission: `get` = read, `post` = create, `put` and `patch` = update, `delete` = delete"),
        path: z
            .string()
            .min(1)
            .describe("The path below `/api`, express-style with `:param` segments, e.g. `/report/:uuid`"),
        callback: z.string().min(1).describe("The name of the export of the extension that answers"),
        restricted: z
            .boolean()
            .exactOptional()
            .describe("`true` (the default): only an api key with the permission reaches it"),
        internal: z.boolean().exactOptional().describe("`true`: only the website reaches it. `false` by default"),
        session: z
            .boolean()
            .exactOptional()
            .describe(
                "`false` answers without a session - only for public endpoints (neither `restricted` nor `internal`)"
            ),
        id: z.string().nullable().exactOptional()
    })
    .describe("An endpoint without code, like `utility.api.register`");

const extendSchema = z
    .strictObject({
        id: z.string().min(1).describe("The key the result is added under in the answer"),
        callback: z
            .string()
            .min(1)
            .describe("The name of the export of the extension, called with `(options, session, context)`"),
        async: z.boolean().exactOptional().describe("`true`: the result of the export is awaited"),
        property: z
            .strictObject({
                exclude: z.array(z.string()).exactOptional().describe("Keys that are removed from the result")
            })
            .exactOptional()
    })
    .describe("What the extension adds to the API answer of an item");

export const extensionConfigSchema = z
    .strictObject({
        $schema: getSchemaKey("extension"),
        information: getInformationSchema("extension"),
        setting: z
            .strictObject({
                core: z
                    .strictObject({
                        api: z
                            .strictObject({
                                register: z
                                    .array(endpointSchema)
                                    .exactOptional()
                                    .describe("Endpoints without code, each answered by an export of the extension"),
                                extend: z
                                    .record(z.string(), z.array(extendSchema))
                                    .exactOptional()
                                    .describe("Additions to the API answers of a resource, by the code of the resource, e.g. `article`")
                            })
                            .exactOptional()
                    })
                    .exactOptional()
            })
            .exactOptional(),
        member_access: z
            .strictObject({
                enforce: z
                    .boolean()
                    .exactOptional()
                    .describe(
                        "`true`: the listeners of the extension read and write as the member of the session - the hooks apply the member access rules"
                    )
            })
            .exactOptional()
            .describe("Member access for the listeners of the extension")
    })
    .describe("The config.json of a hubsome extension");

/**
 * what is wrong with the config.json of an extension, one line each with the path of the value - empty when nothing is
 */
export function validateConfig(config: unknown): string[] {
    return validateWith(extensionConfigSchema, config);
}

/**
 * writes what is wrong with the config.json of an extension into the log, as a warning - nothing when it is valid.
 * `name` is the directory of the extension, for a config.json without a name
 */
export function logIssues(config: unknown, name?: string): void {
    const nameConfig = (config as { information?: { name?: unknown } } | null)?.information?.name;
    logIssuesWith(extensionConfigSchema, "extension", config, typeof nameConfig === "string" ? nameConfig : name);
}

// the schema and ExtensionConfig describe the same object - a key added to one of them only fails here
const extensionConfigMatchesSchema: Equal<Expand<z.infer<typeof extensionConfigSchema>>, Expand<ExtensionConfig>> =
    true;
void extensionConfigMatchesSchema;
