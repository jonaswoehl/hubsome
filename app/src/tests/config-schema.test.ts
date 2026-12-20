/**
 * the schemas of the config.json of a theme (theme/config-schema.ts) and of an extension (extension/config-schema.ts),
 * and the JSON Schemas written from them (docs/schema, by docs/schema.mjs).
 * run with `npm test` after a build (`node --test` on the compiled files)
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { Ajv2020 } from "ajv/dist/2020.js";

import { validateConfig as validateThemeConfig } from "../scripts/theme/config-schema.js";
import { validateConfig as validateExtensionConfig } from "../scripts/extension/config-schema.js";

const root = path.resolve(import.meta.dirname, "..", "..", "..");
const pathThemes = path.join(root, "content", "themes");
const ajv = new Ajv2020({ strict: false });

function readJson(file: string): any {
    return JSON.parse(fs.readFileSync(file, "utf8"));
}

const validateThemeJsonSchema = ajv.compile(readJson(path.join(root, "docs", "schema", "theme-config.json")));
const validateExtensionJsonSchema = ajv.compile(readJson(path.join(root, "docs", "schema", "extension-config.json")));

const information = { name: "My one", version: "1.0.0", description: "", author: "", license: "MIT" };

/** the directories below `directory` that hold a config.json */
function findConfigs(directory: string): { name: string; config: any }[] {
    if (!fs.existsSync(directory)) {
        return [];
    }
    return fs
        .readdirSync(directory, { withFileTypes: true })
        .filter(item => item.isDirectory() && fs.existsSync(path.join(directory, item.name, "config.json")))
        .map(item => ({ name: item.name, config: readJson(path.join(directory, item.name, "config.json")) }));
}

const themeConfigs = findConfigs(pathThemes);
const extensionConfigs = [
    ...themeConfigs.flatMap(theme => findConfigs(path.join(pathThemes, theme.name, "extensions"))),
    ...findConfigs(path.join(root, "docs", "examples", "editor-card-extension"))
];

describe("theme config schema", function () {
    it("accepts the config.json of every theme in content/themes", function () {
        assert.ok(themeConfigs.length > 0);
        for (const theme of themeConfigs) {
            assert.deepEqual(validateThemeConfig(theme.config), [], theme.name);
            assert.ok(validateThemeJsonSchema(theme.config), `${theme.name}: ${JSON.stringify(validateThemeJsonSchema.errors)}`);
        }
    });

    it("accepts every key the documentation shows", function () {
        const config = {
            $schema: "https://hubsome.dev/schema/theme-config.json",
            information,
            setting: {
                client: { root_query_selector: "main" },
                asset: { minify: true, exclude: ["script/vendor/**"] },
                editor: { default_styles: true },
                consent: { banner: true, default_styles: true, position: "bottom" },
                ai: { system_prompt: "You write for a bakery." },
                telemetry: true,
                custom: {
                    headline: { type: "text", label: { en: "Headline", de: "Überschrift" }, default: "Welcome", max_length: 80 },
                    accent: { type: "color", label: "Accent color", default: "#2563eb" },
                    font: { type: "select", label: "Font", options: [{ value: "Inter" }, { value: "Georgia", label: "Serif" }] }
                },
                guest: { config: { init: {} } },
                member: { config: { init: {} } }
            }
        };
        assert.deepEqual(validateThemeConfig(config), []);
        assert.ok(validateThemeJsonSchema(config));
    });

    it("names an option with an unknown type, without entries or with a key a template can not read", function () {
        for (const custom of [
            { accent: { type: "colour", label: "Accent" } },
            { font: { type: "select", label: "Font", options: [] } },
            { "accent-color": { type: "color", label: "Accent" } }
        ]) {
            const config = { information, setting: { custom } };
            assert.ok(validateThemeConfig(config).some(issue => issue.startsWith("setting.custom.")), JSON.stringify(custom));
            assert.equal(validateThemeJsonSchema(config), false);
        }
    });

    it("names a key it does not know with its path", function () {
        const config = { information, setting: { editor: { defualt_styles: false } } };
        const issues = validateThemeConfig(config);
        assert.equal(issues.length, 1);
        assert.match(issues[0] ?? "", /^setting\.editor: .*defualt_styles/);
        assert.equal(validateThemeJsonSchema(config), false);
    });

    it("names a value of the wrong type and a missing name", function () {
        const config = {
            information: { ...information, name: undefined },
            setting: { consent: { position: "top" }, telemetry: "yes" }
        };
        const issues = validateThemeConfig(config);
        assert.ok(issues.some(issue => issue.startsWith("information.name:")));
        assert.ok(issues.some(issue => issue.startsWith("setting.consent.position:")));
        assert.ok(issues.some(issue => issue.startsWith("setting.telemetry:")));
        assert.equal(validateThemeJsonSchema(config), false);
    });
});

describe("extension config schema", function () {
    it("accepts the config.json of every extension in content/themes and docs/examples", function () {
        assert.ok(extensionConfigs.length > 0);
        for (const extension of extensionConfigs) {
            assert.deepEqual(validateExtensionConfig(extension.config), [], extension.name);
            assert.ok(validateExtensionJsonSchema(extension.config), `${extension.name}: ${JSON.stringify(validateExtensionJsonSchema.errors)}`);
        }
    });

    it("accepts every key the documentation shows", function () {
        const config = {
            $schema: "https://hubsome.dev/schema/extension-config.json",
            information,
            setting: {
                core: {
                    api: {
                        register: [
                            { method: "get", path: "/report/:uuid", callback: "report" },
                            { method: "post", path: "/hook", callback: "hook", restricted: false, internal: false, session: false, id: null }
                        ],
                        extend: { article: [{ id: "rating", callback: "rating", async: true, property: { exclude: ["secret"] } }] }
                    }
                }
            },
            member_access: { enforce: true }
        };
        assert.deepEqual(validateExtensionConfig(config), []);
        assert.ok(validateExtensionJsonSchema(config));
    });

    it("names an endpoint without callback and an unknown method", function () {
        const config = { information, setting: { core: { api: { register: [{ method: "head", path: "/x" }] } } } };
        const issues = validateExtensionConfig(config);
        assert.ok(issues.some(issue => issue.startsWith("setting.core.api.register.0.method:")));
        assert.ok(issues.some(issue => issue.startsWith("setting.core.api.register.0.callback:")));
        assert.equal(validateExtensionJsonSchema(config), false);
    });

    it("names a key it does not know with its path", function () {
        const config = { information, member_access: { enforced: true } };
        const issues = validateExtensionConfig(config);
        assert.equal(issues.length, 1);
        assert.match(issues[0] ?? "", /^member_access: .*enforced/);
        assert.equal(validateExtensionJsonSchema(config), false);
    });
});
