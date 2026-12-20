/**
 * the options a theme offers in the backend (Settings → Theme): declared in `setting.custom` of its config.json, set by
 * a user of the backend and read by the templates as `{{theme.config.<key>}}`
 */

import type { ThemeConfig, ThemeConfigValue, ThemeConfigValues, ThemeOption } from "@types";

import { themeOptionKeyPattern, themeOptionSchema } from "./config-schema.js";

/** the longest text an option takes when its `max_length` says nothing else */
export const themeOptionLengthMax = 10000;

const colorPattern = /^#[0-9a-f]{6}$/i;

/**
 * the options of a theme by their key, in the order of its config.json - one that does not match the schema is left
 * out, the log names it on boot (see `logIssues`)
 */
export function getThemeOption(config: ThemeConfig | null | undefined): Record<string, ThemeOption> {
    const option: Record<string, ThemeOption> = {};
    for (const [key, item] of Object.entries(config?.setting?.custom ?? {})) {
        if (themeOptionKeyPattern.test(key) && themeOptionSchema.safeParse(item).success) {
            option[key] = item;
        }
    }
    return option;
}

/**
 * a value as the option takes it - undefined when it does not. the values of a form may come as null (an empty field) or
 * a number as its text
 */
export function parseThemeOptionValue(option: ThemeOption, value: unknown): ThemeConfigValue | undefined {
    switch (option.type) {
        case "text":
        case "textarea": {
            const text = value ?? "";
            return typeof text === "string" && text.length <= (option.max_length ?? themeOptionLengthMax) ? text : undefined;
        }
        case "number": {
            const number = typeof value === "string" && value.trim() ? Number(value) : value;
            return typeof number === "number"
                && Number.isFinite(number)
                && number >= (option.min ?? -Infinity)
                && number <= (option.max ?? Infinity)
                ? number
                : undefined;
        }
        case "boolean":
            return typeof value === "boolean" ? value : undefined;
        case "color":
            return typeof value === "string" && colorPattern.test(value) ? value.toLowerCase() : undefined;
        case "select":
            return typeof value === "string" && option.options.some(item => item.value === value) ? value : undefined;
    }
}

/** 
 * the value of an option nobody set: its `default`, else the one its empty field shows 
 */
export function getThemeOptionDefault(option: ThemeOption): ThemeConfigValue {
    const value = option.default === undefined ? undefined : parseThemeOptionValue(option, option.default);
    if (value !== undefined) {
        return value;
    }
    switch (option.type) {
        case "text":
        case "textarea":
            return "";
        case "number":
            return null;
        case "boolean":
            return false;
        case "color":
            return "#000000";
        case "select":
            return option.options[0]?.value ?? null;
    }
}

/**
 * the value of every option: the one given where the option takes it, its default otherwise - so a value stored before
 * the theme changed the option never reaches a template
 */
export function resolveThemeConfig(
    option: Record<string, ThemeOption>,
    value: Record<string, unknown> | null | undefined
): ThemeConfigValues {
    return Object.fromEntries(
        Object.entries(option).map(([key, item]) => {
            const given = value && Object.hasOwn(value, key) ? parseThemeOptionValue(item, value[key]) : undefined;
            return [key, given ?? getThemeOptionDefault(item)];
        })
    );
}

/**
 * what is stored once the values given are laid over the current ones - only what differs from the default, so an option
 * nobody changed follows the theme. null for an option sets it back to its default. throws for an option the theme does
 * not have and a value it does not take
 */
export function getThemeConfigStored(
    option: Record<string, ThemeOption>,
    current: Record<string, unknown> | null | undefined,
    value: Record<string, unknown>
): ThemeConfigValues {
    const updated = resolveThemeConfig(option, current);
    for (const [key, given] of Object.entries(value)) {
        const item = Object.hasOwn(option, key) ? option[key] : undefined;
        if (!item) {
            throw `the theme has no option ${key}`;
        }
        if (given === null) {
            updated[key] = getThemeOptionDefault(item);
            continue;
        }
        const parsed = parseThemeOptionValue(item, given);
        if (parsed === undefined) {
            throw `the option ${key} of the theme does not take this value`;
        }
        updated[key] = parsed;
    }
    return Object.fromEntries(
        Object.entries(updated).filter(([key, item]) => option[key] && item !== getThemeOptionDefault(option[key]))
    );
}
