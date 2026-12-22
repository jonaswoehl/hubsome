import type { EditorContent, EditorPattern, EditorPatternDefinition } from "@types";

import { editorDepthLimit, getEditorCardDefinition, hasEditorField, normalizeEditorCardData, walkEditorContent } from "./editor-card.js";

/**
 * the patterns of the editor: ready-made groups of cards an author puts in and fills with their own text. a pattern is a
 * copy of cards that exist - it has no rendering of its own, so its content stays when the theme or the extension that
 * brought it is gone. they come from hubsome, from the `config.json` of the theme (`setting.editor.pattern`) and from
 * extensions (`utility.editor.pattern`)
 */

const text = (data: string): EditorContent => ({ type: "markdown-wysiwyg", data });

/**
 * the patterns of hubsome - their texts in the language of the backend, as an author starts with them
 */
const getPatternNative = (t: (en: string, de: string) => string): EditorPatternDefinition[] => [
    {
        code: "hero",
        title: "Hero",
        subtitle: { en: "A large heading with a text and a button", de: "Eine große Überschrift mit Text und Button" },
        icon: "view-agenda",
        content: [{
            type: "section",
            data: {
                background: "light",
                width: "full",
                spacing: "large",
                content: [text(`# ${t("Headline", "Überschrift")}\n\n${t("A sentence that says what this is about.", "Ein Satz, der sagt, worum es geht.")}`), { type: "button", data: { label: t("Learn more", "Mehr erfahren"), url: "/" } }]
            }
        }]
    },
    {
        code: "media-text",
        title: { en: "Image and text", de: "Bild und Text" },
        subtitle: { en: "An image next to a text", de: "Ein Bild neben einem Text" },
        icon: "view-column",
        content: [{
            type: "columns",
            data: { layout: "equal", align: "center", column: [{ content: [{ type: "image", data: { size: "full" } }] }, { content: [text(`## ${t("Headline", "Überschrift")}\n\n${t("The text next to the image.", "Der Text neben dem Bild.")}`)] }] }
        }]
    },
    {
        code: "features",
        title: { en: "Three benefits", de: "Drei Vorteile" },
        subtitle: { en: "Three short texts side by side", de: "Drei kurze Texte nebeneinander" },
        icon: "view-column",
        content: [{
            type: "columns",
            data: { column: [t("First", "Erstens"), t("Second", "Zweitens"), t("Third", "Drittens")].map(name => ({ content: [text(`### ${name}\n\n${t("A short text.", "Ein kurzer Text.")}`)] })) }
        }]
    }
];

const patternExtension = new Map<string, EditorPatternDefinition>();

const codePattern = /^[a-z][a-z0-9-]*$/;

/**
 * the blocks of a pattern as an editor takes them - the data of a card with fields as json, no ids
 */
function toContent(content: EditorPatternDefinition["content"]): EditorContent[] {
    return content.map(function ({ type, data }) {
        const definition = getEditorCardDefinition(type);
        const value = definition ? normalizeEditorCardData(definition, data) : (typeof data === "string" ? data : null);
        return type === "separator" ? { type } : { type, data: value ?? null };
    });
}

function assertPattern(pattern: EditorPatternDefinition): void {
    if (!pattern || typeof pattern !== "object" || typeof pattern.code !== "string" || !codePattern.test(pattern.code)) {
        throw `the code of a pattern is a name of lowercase letters, digits and -, not ${pattern?.code}`;
    }
    if (!pattern.title || !Array.isArray(pattern.content) || pattern.content.length === 0 || pattern.content.some(item => typeof item?.type !== "string")) {
        throw `the pattern ${pattern.code} needs a title and content, a list of cards`;
    }
}

/**
 * adds a pattern of an extension - a second one with the same code replaces the first
 */
export function registerEditorPattern(extensionCode: string, pattern: EditorPatternDefinition): void {
    assertPattern(pattern);
    patternExtension.set(`${extensionCode}/${pattern.code}`, { ...pattern, code: `${extensionCode}/${pattern.code}` });
}

export function clearEditorPatternRegistered(): void {
    patternExtension.clear();
}

function translate(value: EditorPatternDefinition["title"] | undefined, locale: string): string | null {
    if (!value) {
        return null;
    }
    return typeof value === "string" ? value : value[locale] ?? value.en ?? Object.values(value)[0] ?? null;
}

/**
 * the types of the cards of a pattern, and how many levels of cards it brings
 */
function getShape(content: EditorContent[]): { type: string[]; depth: number } {
    const type = new Set<string>();
    let depth = 1;
    walkEditorContent(content, function (item, level) {
        type.add(item.type);
        // a card that holds cards opens a level, also while it is empty
        depth = Math.max(depth, hasEditorField(getEditorCardDefinition(item.type)?.field) ? level + 1 : level);
    });
    return { type: [...type], depth };
}

/**
 * the patterns as the editor of the backend offers them, the ones of the theme first. one with a card that does not exist
 * (e.g. of an extension that is not installed) is left out
 */
export function getEditorPatternList(themePattern: unknown, locale: string, icon: (name: string) => string | null = () => null): EditorPattern[] {
    const all: { pattern: EditorPatternDefinition; code: string }[] = [
        ...(Array.isArray(themePattern) ? themePattern as EditorPatternDefinition[] : []).map(pattern => ({ pattern, code: `theme/${pattern?.code}` })),
        ...[...patternExtension.values()].map(pattern => ({ pattern, code: pattern.code })),
        ...getPatternNative((en, de) => (locale === "de" ? de : en)).map(pattern => ({ pattern, code: pattern.code }))
    ];
    return all.flatMap(function ({ pattern, code }): EditorPattern[] {
        try {
            const { code: _code, ...rest } = pattern;
            assertPattern({ ...rest, code: String(pattern?.code ?? "").split("/").at(-1) ?? "" });
        } catch (error) {
            console.error(`[editor/pattern] ${error}`);
            return [];
        }
        const content = toContent(pattern.content);
        const { type, depth } = getShape(content);
        if (depth > editorDepthLimit || type.some(item => !getEditorCardDefinition(item))) {
            return [];
        }
        return [{
            code,
            title: translate(pattern.title, locale) ?? pattern.code,
            subtitle: translate(pattern.subtitle, locale),
            icon: icon(pattern.icon ?? "view-agenda"),
            card: type,
            depth,
            content
        }];
    });
}
