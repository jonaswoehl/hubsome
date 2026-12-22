/**
 * the schema of the config.json of a theme - the one source of what a theme may set there:
 * - the boot and the upload of a theme check a config.json against it (see `validateConfig`)
 * - docs/schema.mjs writes docs/schema/theme-config.json from it, the JSON Schema a config.json names with
 *   `"$schema"` so an editor completes and checks it
 * - `ThemeConfig` of the types has to describe the same object - the check at the end of this file fails the build
 *   when they part
 *
 * this file imports nothing but zod and shared/config-schema.ts, so the script of the docs can load it without the
 * rest of hubsome
 */
import { z } from "zod";

import type { ThemeConfig } from "@types";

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
export const themeConfigSchemaUrl = getSchemaUrl("theme");

const resourceCustomConfig = z
    .strictObject({
        config: z
            .strictObject({
                init: z
                    .record(z.string(), z.any())
                    .exactOptional()
                    .describe("Initial config data: what a new guest or member starts with, and what `session.getIssuerConfig()` falls back to key by key")
            })
            .exactOptional()
    })
    .exactOptional();

/** the key of an option - a template reads it as `theme.config.<key>` */
export const themeOptionKeyPattern = /^[a-zA-Z][a-zA-Z0-9_]*$/;

const themeOptionText = z.union([z.string(), z.record(z.string(), z.string())]);

const themeOptionShared = {
    label: themeOptionText.describe("The name of the field in the backend - a text, or one per language: `{ \"en\": \"…\", \"de\": \"…\" }`"),
    description: themeOptionText.exactOptional().describe("What the option does, shown below its name - a text, or one per language")
};

const themeOptionTextShared = {
    default: z.string().exactOptional().describe("The text until a user changes it. Empty unless set"),
    placeholder: z.string().exactOptional().describe("Shown in the field while it is empty"),
    max_length: z.int().positive().exactOptional().describe("The most characters the field takes")
};

/** one option of `setting.custom`, see `theme/option` */
export const themeOptionSchema = z.discriminatedUnion("type", [
    z.strictObject({
        type: z.literal("text").describe("A line of text"),
        ...themeOptionShared,
        ...themeOptionTextShared
    }),
    z.strictObject({
        type: z.literal("textarea").describe("A text of several lines"),
        ...themeOptionShared,
        ...themeOptionTextShared
    }),
    z.strictObject({
        type: z.literal("number").describe("A number"),
        ...themeOptionShared,
        default: z.number().exactOptional().describe("The number until a user changes it. `null` unless set"),
        min: z.number().exactOptional().describe("The smallest number the field takes"),
        max: z.number().exactOptional().describe("The largest number the field takes"),
        step: z.number().positive().exactOptional().describe("The step of the field, e.g. `0.1`. Any number unless set")
    }),
    z.strictObject({
        type: z.literal("boolean").describe("A switch"),
        ...themeOptionShared,
        default: z.boolean().exactOptional().describe("Whether it is on until a user changes it. Off unless set")
    }),
    z.strictObject({
        type: z.literal("color").describe("A color"),
        ...themeOptionShared,
        default: z.string().regex(/^#[0-9a-fA-F]{6}$/).exactOptional().describe("The color until a user changes it, e.g. `#2563eb`. Black unless set")
    }),
    z.strictObject({
        type: z.literal("select").describe("One of several values, e.g. a font or a color scheme"),
        ...themeOptionShared,
        default: z.string().exactOptional().describe("The `value` chosen until a user changes it. The first one unless set"),
        options: z
            .array(
                z.strictObject({
                    value: z.string().describe("What the template gets"),
                    label: themeOptionText.exactOptional().describe("What the backend shows - a text, or one per language. The value unless set")
                })
            )
            .min(1)
            .describe("The values to choose from")
    })
]);

export const themeConfigSchema = z
    .strictObject({
        $schema: getSchemaKey("theme"),
        information: getInformationSchema("theme"),
        setting: z
            .strictObject({
                custom: z
                    .record(z.string().regex(themeOptionKeyPattern), themeOptionSchema)
                    .exactOptional()
                    .describe(
                        "The options of the theme a user changes in the backend (Settings → Theme), by their key. A template reads the value as `{{theme.config.<key>}}`"
                    ),
                client: z
                    .strictObject({
                        root_query_selector: z
                            .string()
                            .exactOptional()
                            .describe(
                                "The element `client.refresh()` replaces when it is given no selector, usually `main`. Without it the whole `body` is replaced"
                            )
                    })
                    .exactOptional(),
                asset: z
                    .strictObject({
                        minify: z
                            .boolean()
                            .exactOptional()
                            .describe(
                                "`true` serves the stylesheets and scripts of `assets/` minified while `MINIFY` is on. Off unless set. Files with `.min.` in their name are left out"
                            ),
                        exclude: z
                            .array(z.string())
                            .exactOptional()
                            .describe(
                                "Paths below `assets/` that are never minified: `*` within a directory, `**` across them"
                            )
                    })
                    .exactOptional()
                    .describe("The files of `assets/`"),
                guest: resourceCustomConfig.describe("Initial config data for guests"),
                member: resourceCustomConfig.describe("Initial config data for members"),
                editor: z
                    .strictObject({
                        default_styles: z
                            .boolean()
                            .exactOptional()
                            .describe(
                                "`false` when the theme styles the cards of the editor itself: the basic stylesheet of hubsome is then left out, unless the settings of the editor in the backend say otherwise"
                            ),
                        pattern: z
                            .array(
                                z.strictObject({
                                    code: z.string().regex(/^[a-z][a-z0-9-]*$/).describe("Lowercase letters, digits and -, unique in the theme"),
                                    title: z.union([z.string().min(1), z.record(z.string(), z.string())]).describe("The name in the selection of the editor, or one per language (`{ \"en\": …, \"de\": … }`)"),
                                    subtitle: z.union([z.string(), z.record(z.string(), z.string())]).exactOptional().describe("What it is for, one line"),
                                    icon: z.string().exactOptional().describe("The name of an icon of the backend, e.g. `view-column`"),
                                    content: z
                                        .array(
                                            z.strictObject({
                                                type: z.string().min(1).describe("The type of the card, e.g. `section`, `markdown-wysiwyg` or `image`"),
                                                data: z.union([z.string(), z.record(z.string(), z.unknown())]).exactOptional().describe("The text of the card, or the values of its fields")
                                            })
                                        )
                                        .min(1)
                                        .describe("The cards that are put in, a copy the author changes")
                                })
                            )
                            .exactOptional()
                            .describe("Patterns: ready-made groups of cards the editor offers")
                    })
                    .exactOptional()
                    .describe("The cards of the editor"),
                consent: z
                    .strictObject({
                        banner: z
                            .boolean()
                            .exactOptional()
                            .describe(
                                "`true` lets hubsome generate the cookie banner. Off unless set, so a theme with a banner of its own keeps it. The settings of the theme in the backend can switch it on or off"
                            ),
                        default_styles: z
                            .boolean()
                            .exactOptional()
                            .describe("`false` when the theme styles the banner itself: the basic styles of the banner are then left out"),
                        position: z
                            .enum(["bottom", "center"])
                            .exactOptional()
                            .describe(
                                "`bottom` (the default): a bar at the bottom of the page. `center`: a dialog in the middle with the page dimmed"
                            )
                    })
                    .exactOptional()
                    .describe("The cookie banner hubsome generates"),
                ai: z
                    .strictObject({
                        system_prompt: z
                            .string()
                            .exactOptional()
                            .describe(
                                "Put in front of every call of the AI of the backend, e.g. the tone of the brand. The prompt of the AI instance follows it"
                            )
                    })
                    .exactOptional()
                    .describe("The AI of the backend"),
                telemetry: z
                    .boolean()
                    .exactOptional()
                    .describe(
                        "`true` lets the anonymous heartbeat of an instance name this theme with its version - for a theme that is published for everyone. Off unless set"
                    )
            })
            .exactOptional()
    })
    .describe("The config.json of a hubsome theme");

/**
 * what is wrong with the config.json of a theme, one line each with the path of the value - empty when nothing is
 */
export function validateConfig(config: unknown): string[] {
    return validateWith(themeConfigSchema, config);
}

/**
 * writes what is wrong with the config.json of a theme into the log, as a warning - nothing when it is valid
 */
export function logIssues(config: unknown): void {
    logIssuesWith(themeConfigSchema, "theme", config);
}

// the schema and ThemeConfig describe the same object - a key added to one of them only fails here
const themeConfigMatchesSchema: Equal<Expand<z.infer<typeof themeConfigSchema>>, Expand<ThemeConfig>> = true;
void themeConfigMatchesSchema;
