/**
 * the options of a theme (setting.custom of its config.json) and their values, see theme/option.ts and view/theme_option.ts.
 * run with `npm test` after a build (`node --test` on the compiled files)
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import type { ThemeConfig, ThemeOption } from "@src/types/index.js";

import {
    getThemeConfigStored,
    getThemeOption,
    resolveThemeConfig
} from "../scripts/theme/option.js";
import { getThemeOptionView } from "../scripts/view/theme_option.js";

const option: Record<string, ThemeOption> = {
    headline: { type: "text", label: { en: "Headline", de: "Überschrift" }, default: "Welcome", max_length: 10 },
    columns: { type: "number", label: "Columns", default: 3, min: 1, max: 6 },
    accent: { type: "color", label: "Accent", default: "#2563eb" },
    font: { type: "select", label: "Font", options: [{ value: "Inter" }, { value: "Georgia", label: { de: "Mit Serifen" } }] },
    search: { type: "boolean", label: "Search", default: true }
};
const preset = { headline: "Welcome", columns: 3, accent: "#2563eb", font: "Inter", search: true };

describe("the options of a theme", () => {
    it("leave out what does not match the schema", () => {
        const config = {
            setting: { custom: { ...option, broken: { type: "colour", label: "x" }, free: "text", "a-b": option.accent } }
        } as unknown as ThemeConfig;
        assert.deepEqual(Object.keys(getThemeOption(config)), Object.keys(option));
        assert.deepEqual(getThemeOption(null), {});
    });

    it("are shown in the language of the backend", () => {
        const view = getThemeOptionView(option, preset, "de");
        assert.equal(view[0]?.label, "Überschrift");
        assert.equal(getThemeOptionView(option, preset, "fr")[0]?.label, "Headline");
        assert.deepEqual(view[3]?.options, [{ value: "Inter", label: "Inter" }, { value: "Georgia", label: "Mit Serifen" }]);
    });
});

describe("the values of the options", () => {
    it("are the defaults until they are set", () => {
        assert.deepEqual(resolveThemeConfig(option, null), preset);
        assert.deepEqual(
            resolveThemeConfig({ a: { type: "number", label: "a" }, b: { type: "text", label: "b" }, c: { type: "boolean", label: "c" } }, {}),
            { a: null, b: "", c: false }
        );
    });

    it("fall back to the default where the option does not take them", () => {
        assert.deepEqual(
            resolveThemeConfig(option, { headline: "far too long", columns: 7, accent: "red;}", font: "Comic", search: "yes", gone: 1 }),
            preset
        );
    });

    it("keep an empty text and a switch that is off", () => {
        assert.deepEqual(resolveThemeConfig(option, { headline: "", search: false }), { ...preset, headline: "", search: false });
    });

    it("are stored only where they differ from the default", () => {
        assert.deepEqual(getThemeConfigStored(option, { columns: 4 }, { ...preset, columns: 4, font: "Georgia" }), { columns: 4, font: "Georgia" });
    });

    it("are kept unless given, and set back with null", () => {
        assert.deepEqual(getThemeConfigStored(option, { columns: 4, accent: "#000000" }, { columns: null }), { accent: "#000000" });
    });

    it("are refused for an unknown option or a value it does not take", () => {
        assert.throws(() => getThemeConfigStored(option, {}, { toString: "x" }), /no option toString/);
        assert.throws(() => getThemeConfigStored(option, {}, { columns: 0 }), /columns/);
    });
});
