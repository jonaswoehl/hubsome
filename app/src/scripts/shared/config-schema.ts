/**
 * what the schemas of the config.json of a theme (theme/config-schema.ts) and of an extension
 * (extension/config-schema.ts) share: the address they are published at, `information`, and how a mismatch is told.
 * docs/schema.mjs writes the JSON Schemas of docs/schema from them
 */
import { z } from "zod";

export type ConfigKind = "theme" | "extension";

/** 
 * where the JSON Schema of a config.json is published, e.g. https://hubsome.dev/schema/theme-config.json 
 */
export function getSchemaUrl(kind: ConfigKind): string {
    return `https://hubsome.dev/schema/${kind}-config.json`;
}

/**
 * 
 */
export function getSchemaKey(kind: ConfigKind) {
    return z
        .string()
        .exactOptional()
        .describe(`The JSON Schema of this file, for the editor: ${getSchemaUrl(kind)}. hubsome does not read it`);
}

/**
 * 
 */
export function getInformationSchema(kind: ConfigKind) {
    return z
        .strictObject({
            name: z
                .string()
                .min(1)
                .describe(
                    kind === "theme"
                        ? "The name of the theme. It decides the directory: lowercased, with spaces replaced by `-`"
                        : "The name of the extension, shown in the backend"
                ),
            version: z.string().describe(`The version of the ${kind}, e.g. \`1.0.0\``),
            description: z.string().describe(`What the ${kind} is for`),
            author: z.string().describe(`Who wrote the ${kind}`),
            license: z.string().describe(`The license of the ${kind}, e.g. \`MIT\``)
        })
        .describe(`Name, version, description, author and license of the ${kind}`);
}

/**
 * what is wrong with a config.json, one line each with the path of the value - empty when nothing is. hubsome still
 * reads a config.json with mistakes as far as it can, so a typo does not stop the boot
 */
export function validateWith(schema: z.ZodType, config: unknown): string[] {
    const result = schema.safeParse(config);
    if (result.success) {
        return [];
    }
    return result.error.issues.map(function (issue) {
        const where = issue.path.length ? issue.path.join(".") : "config.json";
        return `${where}: ${issue.message}`;
    });
}

/**
 * writes what is wrong with a config.json into the log, as a warning - nothing when it is valid
 */
export function logIssuesWith(schema: z.ZodType, kind: ConfigKind, config: unknown, name?: string | null): void {
    const issues = validateWith(schema, config);
    if (!issues.length) {
        return;
    }
    const nameShown = name ?? (config as { information?: { name?: unknown } } | null)?.information?.name ?? "unknown";
    console.warn(
        `[${kind}/config] the config.json of the ${kind} '${nameShown}' does not match its schema (${getSchemaUrl(kind)}):\n` +
            issues.map(issue => `  - ${issue}`).join("\n")
    );
}

/** true when A and B are the same type - the schemas check with it that they describe their type of the types */
export type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
export type Expand<T> = T extends object ? { [K in keyof T]: Expand<T[K]> } : T;
