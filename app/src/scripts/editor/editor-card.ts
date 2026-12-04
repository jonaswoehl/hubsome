import type {
    EditorCard,
    EditorCardData,
    EditorCardDefinition,
    EditorCardField,
    EditorCardRenderContext,
    EditorContent,
    MermaidCDNURL
} from "@src/types/index.js";

import { createHash } from "node:crypto";
import escapeHtml from "escape-html";

/**
 * the cards of the editor: what each one is called, what it makes of its data and who may write it. the cards of
 * hubsome are declared here, an extension adds its own with `utility.editor.card` (see `registerEditorCard`)
 *
 * a card without fields has an editor of its own in the backend (code, text, diagrams). a card with fields is edited
 * as a form built from them, its data stored as their values in json - which is how an extension brings a card
 * without code for the backend
 *
 * no import of the engine here: the table definitions take the cards that make html, and they load before it
 */

/**
 * the most levels of cards within cards the code allows - the settings choose a depth up to it
 * (`SettingThemeEditor.max_depth`). the content is level 1, the cards of a field of type editor in it level 2 …
 * content nested deeper than this is neither stored nor rendered. raise it here if more levels are needed
 */
export const editorDepthLimit = 10;

/** the depth of a new instance, see `SettingThemeEditor.max_depth` */
export const editorDepthDefault = 3;

/**
 * the depth of the settings - set when the settings are cached (see `core/cache/core`), as this module reads no cache:
 * the table definitions load it before the cache is there
 */
let editorDepthMax = editorDepthDefault;

export function setEditorDepthMax(value: number): void {
    if (Number.isInteger(value) && value >= 1) {
        editorDepthMax = Math.min(value, editorDepthLimit);
    }
}

/** how many levels of cards may be written - see `setEditorDepthMax` */
export function getEditorDepthMax(): number {
    return editorDepthMax;
}

/** the prefix of the classes of the cards (`SettingThemeEditor.class_prefix`) - set with the settings, as the depth */
let editorClassPrefix = "hs-";

export function setEditorClassPrefix(value: unknown): void {
    if (typeof value === "string") {
        editorClassPrefix = value;
    }
}

/** the prefix of the classes of the cards - "hs-" while the settings are not cached yet */
export function getEditorClassPrefix(): string {
    return editorClassPrefix;
}

/** the cards of text a field of type editor of the cards of hubsome takes, e.g. the answer of a question */
const acceptText: EditorContent["type"][] = ["markdown-wysiwyg", "markdown"];

/** the most columns of a card of columns - more are not shown */
const columnLimit = 4;

/** the resources a card may show items of - those a theme may read (see the frontend context) */
const resourceReadable = ["page", "post", "article", "promotion"] as const;

const resourceOption = resourceReadable.map(value => ({ value, label: value.charAt(0).toUpperCase() + value.slice(1) }));

/** the cards of hubsome */
const cardNative: EditorCardDefinition[] = [
    {
        type: "markdown-wysiwyg",
        kind: "text",
        icon: "notes",
        title: "Text",
        subtitle: "Formatted text, written as it is shown",
        output: "html",
        translate: true,
        render: (data: string, context) => (context as EditorCardRenderContextNative).markdownTemplate(data)
    },
    {
        type: "markdown",
        kind: "text",
        icon: "tag",
        title: "Markdown",
        subtitle: "Text in markdown syntax",
        output: "html",
        translate: true,
        render: (data: string, context) => (context as EditorCardRenderContextNative).markdownTemplate(data)
    },
    {
        type: "callout",
        kind: "text",
        icon: "info",
        title: "Callout",
        subtitle: "A highlighted note, tip or warning",
        output: "html",
        field: [
            {
                code: "variant",
                label: "Variant",
                type: "select",
                default: "info",
                option: [
                    { value: "info", label: "Info" },
                    { value: "tip", label: "Tip" },
                    { value: "success", label: "Success" },
                    { value: "warning", label: "Warning" },
                    { value: "danger", label: "Danger" }
                ]
            },
            { code: "title", label: "Title", type: "text", translate: true },
            { code: "body", label: "Text", type: "editor", accept: acceptText, required: true }
        ],
        render: (data: EditorCardData, context) => {
            // the html of the cards of the text
            const body = typeof data.body === "string" ? data.body.trim() : "";
            if (!body) {
                return null;
            }
            const variant = pickOption(cardField("callout", "variant"), data.variant);
            const title = typeof data.title === "string" && data.title.trim()
                ? `<p class="${context.prefix}callout-title"><strong>${context.escape(data.title)}</strong></p>`
                : "";
            return `<aside class="${context.prefix}callout ${context.prefix}callout-${variant}" role="note">${title}<div class="${context.prefix}callout-body">${body}</div></aside>`;
        }
    },
    {
        type: "faq",
        kind: "text",
        icon: "help",
        title: "FAQ",
        subtitle: "Questions and answers that fold open",
        output: "html",
        field: [
            {
                code: "item",
                label: "Questions",
                type: "list",
                field: [
                    { code: "question", label: "Question", type: "text", translate: true, required: true },
                    { code: "answer", label: "Answer", type: "editor", accept: acceptText, required: true }
                ]
            },
            {
                code: "structured_data",
                label: "Structured data",
                description: "Describes the questions to search engines (schema.org FAQPage)",
                type: "boolean",
                default: true
            }
        ],
        render: (data: EditorCardData, context) => {
            const item = toList(data.item)
                .map(entry => ({
                    question: typeof entry.question === "string" ? entry.question.trim() : "",
                    // the html of the cards of the answer
                    answer: typeof entry.answer === "string" ? entry.answer.trim() : ""
                }))
                .filter(entry => entry.question && entry.answer);
            if (item.length === 0) {
                return null;
            }
            const html = item.map(entry => (
                `<details class="${context.prefix}faq-item"><summary>${context.escape(entry.question)}</summary><div class="${context.prefix}faq-answer">${entry.answer}</div></details>`
            ));
            if (data.structured_data !== false) {
                html.push(toJsonLd({
                    "@context": "https://schema.org",
                    "@type": "FAQPage",
                    mainEntity: item.map(entry => ({
                        "@type": "Question",
                        name: entry.question,
                        acceptedAnswer: { "@type": "Answer", text: entry.answer }
                    }))
                }));
            }
            return `<div class="${context.prefix}faq">${html.join("")}</div>`;
        }
    },
    {
        type: "section",
        kind: "layout",
        icon: "view-agenda",
        title: "Section",
        subtitle: "An area of cards with a background, a width and spacing",
        output: "html",
        field: [
            { code: "content", label: "Content", type: "editor", required: true },
            {
                code: "background",
                label: "Background",
                type: "select",
                default: "none",
                option: [
                    { value: "none", label: "None" },
                    { value: "light", label: "Light" },
                    { value: "dark", label: "Dark" },
                    { value: "primary", label: "Primary" }
                ]
            },
            {
                code: "width",
                label: "Width",
                type: "select",
                default: "content",
                option: [
                    { value: "content", label: "As the content" },
                    { value: "wide", label: "Wide" },
                    { value: "full", label: "Full width" }
                ]
            },
            {
                code: "spacing",
                label: "Spacing",
                type: "select",
                default: "medium",
                option: [
                    { value: "small", label: "Small" },
                    { value: "medium", label: "Medium" },
                    { value: "large", label: "Large" }
                ]
            }
        ],
        render: (data: EditorCardData, context) => {
            const content = typeof data.content === "string" ? data.content.trim() : "";
            if (!content) {
                return null;
            }
            const background = pickOption(cardField("section", "background"), data.background);
            const width = pickOption(cardField("section", "width"), data.width);
            const spacing = pickOption(cardField("section", "spacing"), data.spacing);
            const c = context.className;
            return `<section class="${c("section")} ${c(`section-${background}`)} ${c(`section-${width}`)} ${c(`section-space-${spacing}`)}"><div class="${c("section-inner")}">${content}</div></section>`;
        }
    },
    {
        type: "columns",
        kind: "layout",
        icon: "view-column",
        title: "Columns",
        subtitle: "Cards side by side, stacked on small screens",
        output: "html",
        field: [
            {
                code: "column",
                label: "Columns",
                description: "Up to four - each one holds cards of its own",
                type: "list",
                field: [
                    { code: "content", label: "Content", type: "editor" }
                ]
            },
            {
                code: "layout",
                label: "Layout",
                type: "select",
                default: "equal",
                option: [
                    { value: "equal", label: "Equal widths" },
                    { value: "wide-start", label: "First column wider" },
                    { value: "wide-end", label: "Last column wider" }
                ]
            },
            {
                code: "align",
                label: "Vertical alignment",
                type: "select",
                default: "top",
                option: [
                    { value: "top", label: "Top" },
                    { value: "center", label: "Center" }
                ]
            }
        ],
        render: (data: EditorCardData, context) => {
            const column = toList(data.column)
                .slice(0, columnLimit)
                .map(entry => (typeof entry.content === "string" ? entry.content.trim() : ""));
            // an empty column keeps its place - the others stay where they were put
            if (!column.some(Boolean)) {
                return null;
            }
            const layout = pickOption(cardField("columns", "layout"), data.layout);
            const align = pickOption(cardField("columns", "align"), data.align);
            const c = context.className;
            return `<div class="${c("columns")} ${c(`columns-${column.length}`)} ${c(`columns-${layout}`)} ${c(`columns-${align}`)}">${column.map(html => `<div class="${c("column")}">${html}</div>`).join("")}</div>`;
        }
    },
    {
        type: "tabs",
        kind: "layout",
        icon: "tab",
        title: "Tabs",
        subtitle: "Cards on tabs - one of them is shown at a time",
        output: "html",
        field: [
            {
                code: "item",
                label: "Tabs",
                type: "list",
                field: [
                    { code: "title", label: "Title", type: "text", translate: true, required: true },
                    { code: "content", label: "Content", type: "editor", required: true }
                ]
            }
        ],
        render: (data: EditorCardData, context) => {
            const item = toList(data.item)
                .map(entry => ({
                    title: typeof entry.title === "string" ? entry.title.trim() : "",
                    content: typeof entry.content === "string" ? entry.content.trim() : ""
                }))
                .filter(entry => entry.title && entry.content);
            if (item.length === 0) {
                return null;
            }
            const c = context.className;
            // the ids that tie a tab to its panel - unique on the page, as there may be several tabs
            const id = `${c("tabs")}-${Math.random().toString(36).slice(2, 10)}`;
            // without the script every panel is shown, each with its title - the script makes them tabs
            const tablist = item.map((entry, index) => (
                `<button type="button" role="tab" id="${id}-tab-${index}" aria-controls="${id}-panel-${index}" aria-selected="${index === 0}"${index === 0 ? "" : ` tabindex="-1"`}>${context.escape(entry.title)}</button>`
            )).join("");
            const panel = item.map((entry, index) => (
                `<div role="tabpanel" id="${id}-panel-${index}" aria-labelledby="${id}-tab-${index}" class="${c("tabs-panel")}"><p class="${c("tabs-heading")}"><strong>${context.escape(entry.title)}</strong></p>${entry.content}</div>`
            )).join("");
            const html = `<div class="${c("tabs")}"><div role="tablist" class="${c("tabs-list")}">${tablist}</div>${panel}</div>`;
            return {
                html,
                js: context.once("script:tabs") ? (cardScript.tabs?.replaceAll("hs-", context.prefix) ?? null) : null
            };
        }
    },
    {
        type: "html",
        kind: "code",
        icon: "code",
        title: "HTML",
        subtitle: "Markup of the content, with handlebars expressions",
        output: "html",
        translate: true,
        render: (data: string) => data
    },
    {
        type: "css",
        kind: "code",
        icon: "palette",
        title: "CSS",
        subtitle: "Styles and animations",
        output: "code",
        trusted: true,
        render: (data: string) => ({ css: data })
    },
    {
        type: "js",
        kind: "code",
        icon: "code-blocks",
        title: "JavaScript",
        subtitle: "Script that runs in the browser",
        output: "code",
        trusted: true,
        render: (data: string) => ({ js: data })
    },
    {
        type: "json",
        kind: "code",
        icon: "data-object",
        title: "JSON",
        subtitle: "Structured data",
        output: "html",
        // data, shown as it is - e.g. a configuration or an example on a page
        render: (data: string, context) => `<pre><code class="language-json">${context.escape(data)}</code></pre>`
    },
    {
        type: "mermaid",
        kind: "visual",
        icon: "account-tree",
        title: "Mermaid",
        subtitle: "Diagram from a text description",
        output: "html",
        render: (data: string, context) => {
            const html = `<pre class="mermaid">${context.escape(data)}</pre>`;
            if (!context.once("mermaid")) {
                return html;
            }
            const mermaidCDNURL: MermaidCDNURL = "https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.min.js";
            return {
                html,
                js: `
                    (() => {
                        function run() {
                            if (window.mermaid) window.mermaid.run()
                        }
                        if (window.mermaid) return run()
                        const script = document.createElement("script");
                        script.src = "${mermaidCDNURL}";
                        script.addEventListener("load", () => {
                            window.mermaid.initialize({
                                startOnLoad:false
                            });
                            run();
                        });
                        document.head.appendChild(script);
                    })();
                `
            };
        }
    },
    {
        type: "image",
        kind: "element",
        icon: "image",
        title: "Image",
        subtitle: "An image of the media, with alternative text and caption",
        output: "html",
        field: [
            { code: "src", label: "Image", type: "media", required: true },
            {
                code: "alt",
                label: "Alternative text",
                description: "Describes the image for screen readers and search engines",
                type: "text",
                translate: true
            },
            { code: "caption", label: "Caption", type: "text", translate: true },
            {
                code: "size",
                label: "Size",
                type: "select",
                default: "full",
                option: [
                    { value: "full", label: "Full width" },
                    { value: "medium", label: "Medium" },
                    { value: "small", label: "Small" }
                ]
            },
            { code: "link", label: "Link target", type: "url" }
        ],
        render: async (data: EditorCardData, context) => {
            const src = context.url(data.src);
            if (!src) {
                return null;
            }
            const size = pickOption(cardField("image", "size"), data.size);
            const sizeWidth: Record<string, string> = {
                full: "100vw",
                medium: "(min-width: 48rem) 66vw, 100vw",
                small: "(min-width: 48rem) 33vw, 100vw"
            };
            const sizes = sizeWidth[size] ?? "100vw";
            const srcset = await getMediaSrcset(src);
            const alt = typeof data.alt === "string" ? data.alt : "";
            let image = `<img src="${context.escape(src)}" alt="${context.escape(alt)}" loading="lazy" decoding="async"${srcset ? ` srcset="${context.escape(srcset)}" sizes="${sizes}"` : ""}>`;
            const link = context.url(data.link);
            if (link) {
                image = `<a href="${context.escape(link)}">${image}</a>`;
            }
            const caption = typeof data.caption === "string" && data.caption.trim()
                ? `<figcaption>${context.escape(data.caption)}</figcaption>`
                : "";
            return `<figure class="${context.prefix}image ${context.prefix}image-${size}">${image}${caption}</figure>`;
        }
    },
    {
        type: "button",
        kind: "element",
        icon: "call-to-action",
        title: "Button",
        subtitle: "A link that stands out, e.g. a call to action",
        output: "html",
        field: [
            { code: "label", label: "Label", type: "text", translate: true, required: true },
            {
                code: "url",
                label: "Link target",
                description: "A path of the website (e.g. /contact) or a full address",
                type: "url",
                required: true
            },
            {
                code: "variant",
                label: "Variant",
                type: "select",
                default: "primary",
                option: [
                    { value: "primary", label: "Primary" },
                    { value: "secondary", label: "Secondary" }
                ]
            },
            { code: "new_tab", label: "Opens in a new tab", type: "boolean", default: false }
        ],
        render: (data: EditorCardData, context) => {
            const url = context.url(data.url);
            const label = typeof data.label === "string" ? data.label.trim() : "";
            if (!url || !label) {
                return null;
            }
            const variant = pickOption(cardField("button", "variant"), data.variant);
            const target = data.new_tab === true ? ` target="_blank" rel="noopener"` : "";
            return `<p class="${context.prefix}button-container"><a class="${context.prefix}button ${context.prefix}button-${variant}" href="${context.escape(url)}"${target}>${context.escape(label)}</a></p>`;
        }
    },
    {
        type: "separator",
        kind: "element",
        icon: "horizontal-rule",
        title: "Separator",
        subtitle: "Divides the content visually",
        output: "html",
        render: () => "<hr>"
    },
    {
        type: "embed",
        kind: "data",
        icon: "article",
        title: "Embedded item",
        subtitle: "A page, post, article or promotion - always as it is now",
        output: "template",
        trusted: true,
        field: [
            { code: "resource", label: "Resource", type: "select", default: "article", option: resourceOption },
            { code: "uuid", label: "Item", type: "resource", resource: "$resource", required: true }
        ],
        render: (data: EditorCardData, context) => {
            const resource = pickOption(cardField("embed", "resource"), data.resource);
            const uuid = typeof data.uuid === "string" && /^[0-9a-f-]{36}$/i.test(data.uuid) ? data.uuid : null;
            if (!uuid) {
                return null;
            }
            // the partial of the theme (`editor-embed-<resource>`) if it has one, else the markup of hubsome
            return `{{#get ${resource} "uuid:${uuid}"}}{{#> editor-embed-${resource}}}${itemMarkupDefault(resource, `${context.prefix}embed`)}{{/editor-embed-${resource}}}{{/get}}`;
        }
    },
    {
        type: "list",
        kind: "data",
        icon: "view-list",
        title: "Dynamic list",
        subtitle: "The latest pages, posts, articles or promotions, by tag",
        output: "template",
        trusted: true,
        field: [
            { code: "resource", label: "Resource", type: "select", default: "post", option: resourceOption },
            {
                code: "tag",
                label: "Tag",
                description: "The slug of a tag - only items with it are listed",
                type: "text"
            },
            {
                code: "sort",
                label: "Sorting",
                type: "select",
                default: "newest",
                option: [
                    { value: "newest", label: "Newest first" },
                    { value: "oldest", label: "Oldest first" }
                ]
            },
            { code: "limit", label: "Number of items", type: "number", default: 3 },
            {
                code: "layout",
                label: "Layout",
                type: "select",
                default: "grid",
                option: [
                    { value: "grid", label: "Grid" },
                    { value: "list", label: "List" }
                ]
            }
        ],
        render: (data: EditorCardData, context) => {
            const resource = pickOption(cardField("list", "resource"), data.resource);
            const sort = pickOption(cardField("list", "sort"), data.sort) === "oldest" ? "created_at:ascending" : "created_at:descending";
            const limit = Math.min(Math.max(Math.round(Number(data.limit) || 3), 1), 50);
            const layout = pickOption(cardField("list", "layout"), data.layout);
            // a slug only - the value ends up in a query of foreach
            const tag = typeof data.tag === "string" && /^[a-z0-9_-]+$/i.test(data.tag.trim()) ? data.tag.trim() : null;
            const filter = tag ? ` filter="Some(tag.slug:${tag})"` : "";
            return `<div class="${context.prefix}list ${context.prefix}list-${layout} ${context.prefix}list-${resource}">{{#foreach ${resource}${filter} sort="${sort}" limit=${limit}}}{{#> editor-list-${resource}}}${itemMarkupDefault(resource, `${context.prefix}list-item`)}{{/editor-list-${resource}}}{{/foreach}}</div>`;
        }
    }
];

/** the cards of the extensions, registered in their `init` - cleared on every boot */
const cardExtension = new Map<string, EditorCardDefinition>();

/**
 * the types of the cards that make html - for a description, a field of type editor or an email. the same list for
 * every column, so a card an extension registers is taken by all of them (see `registerEditorCard`)
 */
export const editorCardHtml: EditorContent["type"][] = cardNative.filter(item => item.output === "html").map(item => item.type);

export function getEditorCardDefinition(type: unknown): EditorCardDefinition | null {
    if (typeof type !== "string") {
        return null;
    }
    return cardNative.find(item => item.type === type) ?? cardExtension.get(type) ?? null;
}

export function getEditorCardDefinitionAll(): EditorCardDefinition[] {
    return [...cardNative, ...cardExtension.values()];
}

/**
 * the cards as the editor of the backend gets them - their texts translated by `translate`, their icons as markup by
 * `icon` (see `editor/style`, the svg helper reads the files - none without)
 */
export function getEditorCardList(
    translate: (term: string) => string,
    icon: (name: string) => string | null = () => null
): EditorCard[] {
    function translateField(field: EditorCardField[]): EditorCardField[] {
        return field.map(item => ({
            ...item,
            label: translate(item.label),
            ...(item.description ? { description: translate(item.description) } : {}),
            ...(item.option ? { option: item.option.map(option => ({ ...option, label: translate(option.label) })) } : {}),
            ...(item.field ? { field: translateField(item.field) } : {})
        }));
    }
    const kindTitle: Record<EditorCardDefinition["kind"], string> = {
        text: "Text",
        layout: "Layout",
        element: "Elements",
        data: "Data",
        visual: "Visual",
        code: "Code"
    };
    return getEditorCardDefinitionAll().map(item => ({
        type: item.type,
        kind: item.kind,
        kind_title: translate(kindTitle[item.kind]),
        title: translate(item.title),
        subtitle: item.subtitle ? translate(item.subtitle) : null,
        icon: icon(item.icon ?? editorCardIconDefault),
        output: item.output,
        field: item.field ? translateField(item.field) : null,
        editable: item.type !== "separator",
        nested: hasEditorField(item.field)
    }));
}

/** whether one of the fields (or of the fields of a list) is of type editor - the card holds cards */
function hasEditorField(field: EditorCardField[] | undefined): boolean {
    return (field ?? []).some(item => item.type === "editor" || (item.type === "list" && hasEditorField(item.field)));
}

/** the icon of a card without one (of an extension) */
export const editorCardIconDefault = "extension";

const fieldType: EditorCardField["type"][] = ["text", "textarea", "markdown", "url", "number", "boolean", "select", "media", "resource", "list", "editor"];

const cardKind: EditorCardDefinition["kind"][] = ["code", "text", "layout", "element", "visual", "data"];

/** checks the definition of a card of an extension - throws what is wrong with it */
function validateDefinition(definition: EditorCardDefinition): void {
    if (!cardKind.includes(definition.kind)) {
        throw `the kind of the card ${definition.type} is one of ${cardKind.join(", ")}`;
    }
    if (!["html", "template", "code"].includes(definition.output)) {
        throw `the output of the card ${definition.type} is one of html, template, code`;
    }
    if (typeof definition.title !== "string" || !definition.title) {
        throw `the card ${definition.type} has no title`;
    }
    if (typeof definition.render !== "function") {
        throw `the card ${definition.type} has no render function`;
    }
    if (definition.icon !== undefined && (typeof definition.icon !== "string" || !/^[a-z0-9-]+$/.test(definition.icon))) {
        throw `the icon of the card ${definition.type} is the name of an icon of the backend (lowercase letters, digits and -)`;
    }
    if (definition.style !== undefined && typeof definition.style !== "string" && typeof definition.style !== "function") {
        throw `the style of the card ${definition.type} is css or a function that gives it`;
    }
    if (!Array.isArray(definition.field) || definition.field.length === 0) {
        throw `the card ${definition.type} has no fields - a card of an extension is edited as a form of its fields`;
    }
    (function validateField(field: EditorCardField[], depth: number) {
        const code = new Set<string>();
        for (const item of field) {
            if (!item || typeof item.code !== "string" || !/^[a-z][a-z0-9_]*$/.test(item.code)) {
                throw `the card ${definition.type} has a field without a valid code (lowercase letters, digits and _)`;
            }
            if (code.has(item.code)) {
                throw `the card ${definition.type} has the field ${item.code} twice`;
            }
            code.add(item.code);
            if (!fieldType.includes(item.type)) {
                throw `the field ${item.code} of the card ${definition.type} has an unknown type - one of ${fieldType.join(", ")}`;
            }
            if (item.type === "select" && (!Array.isArray(item.option) || item.option.length === 0)) {
                throw `the select ${item.code} of the card ${definition.type} has no options`;
            }
            if (item.type === "resource" && (typeof item.resource !== "string" || !item.resource)) {
                throw `the field ${item.code} of the card ${definition.type} names no resource`;
            }
            if (item.type === "editor" && item.accept !== undefined && (!Array.isArray(item.accept) || item.accept.length === 0 || item.accept.some(type => typeof type !== "string" || !type))) {
                throw `the editor ${item.code} of the card ${definition.type} takes a list of types of cards (accept) - or leave it out for all`;
            }
            if (item.type === "list") {
                if (depth > 0) {
                    throw `the list ${item.code} of the card ${definition.type} is within a list - lists are not nested`;
                }
                if (!Array.isArray(item.field) || item.field.length === 0) {
                    throw `the list ${item.code} of the card ${definition.type} has no fields`;
                }
                validateField(item.field, depth + 1);
            }
        }
    })(definition.field, 0);
}

/**
 * adds a card of an extension - its type is `<extension code>/<name>`. a card that makes html only is taken by
 * every column of the editor, the others by the content of pages, posts and templates
 */
export function registerEditorCard(extensionCode: string, definition: Omit<EditorCardDefinition, "extension">): void {
    if (!definition || typeof definition !== "object") {
        throw "a card is an object - see EditorCardDefinition";
    }
    const name = String(definition.type ?? "").replace(new RegExp(`^${extensionCode}/`), "");
    if (!/^[a-z][a-z0-9-]*$/.test(name)) {
        throw `the type of a card is a name of lowercase letters, digits and - (prefixed with the code of the extension), not ${definition.type}`;
    }
    const type = `${extensionCode}/${name}`;
    const card: EditorCardDefinition = {
        ...definition,
        type,
        // code of an extension in the page of everyone is written by an administrator only
        trusted: definition.output === "html" ? definition.trusted === true : true,
        extension: extensionCode
    };
    validateDefinition(card);
    if (cardExtension.has(type)) {
        throw `the card ${type} is registered already`;
    }
    cardExtension.set(type, card);
    // its styles are part of the stylesheet of the cards
    stylesheet = null;
    if (card.output === "html") {
        editorCardHtml.push(type);
    }
}

/** whether an extension registered a card - content compiled before has to be compiled again */
export function hasEditorCardRegistered(): boolean {
    return cardExtension.size > 0;
}

export function clearEditorCardRegistered(): void {
    for (const type of cardExtension.keys()) {
        const index = editorCardHtml.indexOf(type);
        if (index >= 0) {
            editorCardHtml.splice(index, 1);
        }
    }
    cardExtension.clear();
    stylesheet = null;
}

/**
 * the data of a card with fields as it is stored: the values of its fields only, each of its type - from json or an
 * object. null if nothing is left. a card without fields keeps its text. `depth` is the level of the card (1 for the
 * content) - the cards of its fields of type editor are one deeper, and none beyond `editorDepthLimit` is kept
 */
export function normalizeEditorCardData(definition: EditorCardDefinition, data: unknown, depth: number = 1): string | null {
    if (!definition.field) {
        return typeof data === "string" ? data : null;
    }
    let parsed: unknown = data;
    if (typeof data === "string") {
        try {
            parsed = JSON.parse(data);
        } catch {
            return null;
        }
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return null;
    }
    const value = normalizeFieldValue(definition.field, parsed as EditorCardData, depth);
    return Object.keys(value).length > 0 ? JSON.stringify(value) : null;
}

function normalizeFieldValue(field: EditorCardField[], data: EditorCardData, depth: number): EditorCardData {
    const result: EditorCardData = {};
    for (const item of field) {
        const value = data[item.code];
        if (value === undefined || value === null) {
            continue;
        }
        switch (item.type) {
            case "boolean":
                result[item.code] = value === true || value === "true";
                break;
            case "number": {
                const number = Number(value);
                if (value !== "" && Number.isFinite(number)) {
                    result[item.code] = number;
                }
                break;
            }
            case "select":
                if (item.option?.some(option => option.value === value)) {
                    result[item.code] = value;
                }
                break;
            case "list":
                // an entry that holds cards keeps its place while it is empty - e.g. a column not filled yet
                result[item.code] = toList(value)
                    .map(entry => normalizeFieldValue(item.field ?? [], entry, depth))
                    .filter(entry => Object.keys(entry).length > 0 || hasEditorField(item.field));
                break;
            case "editor": {
                const content = normalizeEditorFieldContent(item, value, depth + 1);
                if (content.length > 0) {
                    result[item.code] = content;
                }
                break;
            }
            default:
                if (typeof value === "string" || typeof value === "number") {
                    result[item.code] = String(value);
                }
                break;
        }
    }
    return result;
}

/**
 * the cards of a field of type editor, as they are written: a list of blocks - or text, as such a field was a field of
 * markdown before (e.g. the answer of a question), which becomes a card of text. the cards the field does not take
 * (`accept`) are left out, the data of each card is as written yet
 */
export function toEditorFieldContent(field: EditorCardField, value: unknown): { type: string; data: unknown }[] {
    if (typeof value === "string") {
        // the markdown of a field was never a template - a `{{` in it stays text in the card it becomes
        const type = acceptText.find(type => !field.accept || field.accept.includes(type));
        return value.trim() && type ? [{ type, data: value.replace(/\{(?=\{)/g, "&#123;") }] : [];
    }
    if (!Array.isArray(value)) {
        return [];
    }
    return value
        .filter(item => (
            item && typeof item === "object" && typeof item.type === "string" &&
            (!field.accept || field.accept.includes(item.type))
        ))
        .map(item => ({ type: item.type as string, data: item.data }));
}

/** the cards of a field of type editor as they are stored, on level `depth` - see `normalizeEditorCardData` */
function normalizeEditorFieldContent(field: EditorCardField, value: unknown, depth: number): EditorContent[] {
    // one level beyond the limit is kept, so that content nested too deeply is refused (see `sanitizeEditorWrite`)
    // instead of lost without a word - and none deeper, whatever is sent
    if (depth > editorDepthLimit + 1) {
        return [];
    }
    const content: EditorContent[] = [];
    for (const item of toEditorFieldContent(field, value)) {
        const definition = getEditorCardDefinition(item.type);
        // a card of an extension that is gone keeps its data as it is
        const data = definition
            ? normalizeEditorCardData(definition, item.data, depth)
            : (typeof item.data === "string" ? item.data : null);
        // nothing to show
        if (item.type !== "separator" && !data) {
            continue;
        }
        // a block within a card has no template of its own
        content.push(item.type === "separator" ? { type: item.type } : { type: item.type, data });
    }
    return content;
}

/**
 * the data of a card with each field of type editor replaced by what `map` makes of its cards (also those of the
 * entries of a list) - every such field, also an empty one. the stored data is parsed, as the cards of a card are
 */
function mapEditorFieldValue(
    field: EditorCardField[],
    data: EditorCardData,
    map: (field: EditorCardField, content: EditorContent[]) => unknown
): EditorCardData {
    const result: EditorCardData = { ...data };
    for (const item of field) {
        if (item.type === "list") {
            if (Array.isArray(data[item.code])) {
                result[item.code] = toList(data[item.code]).map(entry => mapEditorFieldValue(item.field ?? [], entry, map));
            }
            continue;
        }
        if (item.type === "editor") {
            result[item.code] = map(item, toEditorFieldContent(item, data[item.code]) as EditorContent[]);
        }
    }
    return result;
}

/** as `mapEditorFieldValue`, with a map that waits - e.g. rendering the cards */
async function mapEditorFieldValueAsync(
    field: EditorCardField[],
    data: EditorCardData,
    map: (field: EditorCardField, content: EditorContent[]) => Promise<unknown>
): Promise<EditorCardData> {
    const result: EditorCardData = { ...data };
    for (const item of field) {
        if (item.type === "list") {
            if (Array.isArray(data[item.code])) {
                const list: EditorCardData[] = [];
                for (const entry of toList(data[item.code])) {
                    list.push(await mapEditorFieldValueAsync(item.field ?? [], entry, map));
                }
                result[item.code] = list;
            }
            continue;
        }
        if (item.type === "editor") {
            result[item.code] = await map(item, toEditorFieldContent(item, data[item.code]) as EditorContent[]);
        }
    }
    return result;
}

/**
 * the stored data of a card with the cards of its fields of type editor replaced by what `map` makes of them - e.g.
 * cleaned for a writer that is not trusted. the data of a card without such fields as it is
 */
export function mapEditorCardContent(
    definition: EditorCardDefinition,
    data: string | null,
    map: (content: EditorContent[], field: EditorCardField) => EditorContent[]
): string | null {
    if (!definition.field || !data || !hasEditorField(definition.field)) {
        return data;
    }
    const parsed = parseEditorCardData(definition, data) as EditorCardData | null;
    if (!parsed) {
        return data;
    }
    const value = mapEditorFieldValue(definition.field, parsed, (field, content) => {
        if (content.length === 0) {
            return undefined;
        }
        const mapped = map(content, field);
        return mapped.length > 0 ? mapped : undefined;
    });
    return JSON.stringify(value);
}

/**
 * the data a card with fields is rendered with: each field of type editor as the html `render` makes of its cards,
 * "" for none. see `EditorCardDefinition.render`
 */
export async function renderEditorCardFields(
    definition: EditorCardDefinition,
    data: EditorCardData,
    render: (content: EditorContent[]) => Promise<string>
): Promise<EditorCardData> {
    if (!definition.field || !hasEditorField(definition.field)) {
        return data;
    }
    return await mapEditorFieldValueAsync(definition.field, data, async (_field, content) => (
        content.length > 0 ? await render(content) : ""
    ));
}

/**
 * calls `visit` for every card of the content and of the cards within them, with its level (1 for the content) -
 * down to `editorDepthLimit`
 */
export function walkEditorContent(
    content: EditorContent[],
    visit: (item: EditorContent, depth: number) => void,
    depth: number = 1
): void {
    if (depth > editorDepthLimit) {
        return;
    }
    for (const item of content) {
        if (!item || typeof item !== "object") {
            continue;
        }
        visit(item, depth);
        const definition = getEditorCardDefinition(item.type);
        if (definition?.field && typeof item.data === "string") {
            mapEditorCardContent(definition, item.data, child => {
                walkEditorContent(child, visit, depth + 1);
                return child;
            });
        }
    }
}

/** the data a card is rendered with - the parsed values of its fields, or its text. null for nothing to show */
export function parseEditorCardData(definition: EditorCardDefinition, data: string | null | undefined): unknown {
    if (typeof data !== "string" || !data) {
        return definition.field ? null : (definition.type === "separator" ? "" : null);
    }
    if (!definition.field) {
        return data;
    }
    try {
        const parsed = JSON.parse(data);
        return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
    } catch {
        return null;
    }
}

/**
 * a text of a card to translate: where it is in the data of the card (empty: the data as a whole) and the text. a text
 * of a card within the card is found by the field, the position of that card and its own path
 */
export type EditorCardText = { path: (string | number)[]; text: string };

/**
 * the card with each of its texts for people replaced by what `replace` makes of it - its data as a whole, or the
 * values of its fields marked `translate`, and the texts of the cards within it. always in the same order
 */
function mapEditorCardText<T extends { type?: unknown; data?: unknown }>(
    item: T,
    replace: (text: string, path: (string | number)[]) => string,
    path: (string | number)[] = [],
    depth: number = 1
): T {
    const definition = getEditorCardDefinition(item.type);
    if (!definition || typeof item.data !== "string" || !item.data.trim() || depth > editorDepthLimit) {
        return item;
    }
    if (!definition.field) {
        return definition.translate ? { ...item, data: replace(item.data, path) } : item;
    }
    const data = parseEditorCardData(definition, item.data) as EditorCardData | null;
    if (!data) {
        return item;
    }
    let changed = false;
    const mapped = (function map(field: EditorCardField[], value: EditorCardData, at: (string | number)[]): EditorCardData {
        const result: EditorCardData = { ...value };
        for (const entry of field) {
            const fieldValue = value[entry.code];
            if (entry.type === "list") {
                if (Array.isArray(fieldValue)) {
                    result[entry.code] = toList(fieldValue).map((child, index) => map(entry.field ?? [], child, [...at, entry.code, index]));
                }
                continue;
            }
            if (entry.type === "editor") {
                const content = toEditorFieldContent(entry, fieldValue) as EditorContent[];
                if (content.length > 0) {
                    result[entry.code] = content.map((child, index) => mapEditorCardText(child, replace, [...at, entry.code, index], depth + 1));
                    changed = true;
                }
                continue;
            }
            if (entry.translate && ["text", "textarea", "markdown"].includes(entry.type) && typeof fieldValue === "string" && fieldValue.trim()) {
                result[entry.code] = replace(fieldValue, [...at, entry.code]);
                changed = true;
            }
        }
        return result;
    })(definition.field, data, path);
    return changed ? { ...item, data: JSON.stringify(mapped) } : item;
}

/** the texts for people of a card - its data as a whole, the values of its fields marked `translate`, its cards' */
export function getEditorCardText(item: { type?: unknown; data?: unknown }): EditorCardText[] {
    const text: EditorCardText[] = [];
    mapEditorCardText(item, (value, path) => {
        text.push({ path, text: value });
        return value;
    });
    return text;
}

/** the card with its texts replaced by their translations, in the order `getEditorCardText` gave them */
export function setEditorCardText<T extends { type?: unknown; data?: unknown }>(item: T, translation: string[]): T {
    if (getEditorCardText(item).length === 0) {
        return item;
    }
    let index = 0;
    return mapEditorCardText(item, value => translation[index++] ?? value);
}

/**
 * escapes for html and keeps a value from being read as a handlebars expression, as the content of a page is one -
 * a `{` followed by another becomes an entity, which the browser shows as the brace it was
 */
export function escapeCardText(value: unknown): string {
    return escapeHtml(value === null || value === undefined ? "" : String(value)).replace(/\{(?=\{)/g, "&#123;");
}

/** a url to link to: http(s), mailto, tel, a path or an anchor - never javascript: or data: */
export function toCardUrl(value: unknown): string | null {
    if (typeof value !== "string") {
        return null;
    }
    const url = value.trim();
    if (!url) {
        return null;
    }
    if (/^(https?:\/\/|mailto:|tel:)/i.test(url) || /^\/(?!\/)/.test(url) || /^#/.test(url)) {
        return url;
    }
    return null;
}

/** the context of the cards of hubsome - the markdown cards keep the handlebars expressions an administrator wrote */
type EditorCardRenderContextNative = EditorCardRenderContext & {
    markdownTemplate: (markdown: string) => string;
};

/** the context the cards are rendered with, one per compiled content */
export function createEditorCardRenderContext(
    markdown: (markdown: string) => string,
    /** the prefix of the classes, see `SettingThemeEditor` - "hs-" if none is given */
    prefix: string = "hs-"
): EditorCardRenderContextNative {
    const keys = new Set<string>();
    return {
        prefix,
        className: (name: string) => `${prefix}${name}`,
        // the markdown of a field is a value of the card as well, never a template
        markdown: (text: string) => markdown(text).replace(/\{(?=\{)/g, "&#123;"),
        markdownTemplate: markdown,
        escape: escapeCardText,
        url: toCardUrl,
        once: (key: string) => {
            if (keys.has(key)) {
                return false;
            }
            keys.add(key);
            return true;
        }
    };
}

/**
 * the styles the cards of hubsome bring, in the stylesheet of the cards (`getEditorCardStylesheet`) - a theme without
 * styles of its own shows them readable.
 * `:where` gives them no specificity, so any rule of the theme wins; the colors follow custom properties of the theme
 * where it has them (`--hs-*`)
 */
const cardStyle: Record<string, string> = {
    callout: `
        :where(.hs-callout) { --hs-callout-color: var(--hs-color-info, #2563eb); margin: 1.5rem 0; padding: 1rem 1.25rem; border-left: 4px solid var(--hs-callout-color); border-radius: 0.5rem; background: color-mix(in srgb, var(--hs-callout-color) 8%, transparent); }
        :where(.hs-callout-tip) { --hs-callout-color: var(--hs-color-tip, #7c3aed); }
        :where(.hs-callout-success) { --hs-callout-color: var(--hs-color-success, #16a34a); }
        :where(.hs-callout-warning) { --hs-callout-color: var(--hs-color-warning, #d97706); }
        :where(.hs-callout-danger) { --hs-callout-color: var(--hs-color-danger, #dc2626); }
        :where(.hs-callout-title) { margin: 0 0 0.5rem; }
        :where(.hs-callout-body) > :first-child { margin-top: 0; }
        :where(.hs-callout-body) > :last-child { margin-bottom: 0; }
    `,
    faq: `
        :where(.hs-faq) { margin: 1.5rem 0; }
        :where(.hs-faq-item) { border-bottom: 1px solid color-mix(in srgb, currentColor 15%, transparent); }
        :where(.hs-faq-item > summary) { padding: 0.75rem 0; font-weight: 600; cursor: pointer; }
        :where(.hs-faq-answer) { padding-bottom: 0.75rem; }
    `,
    image: `
        :where(.hs-image) { margin: 1.5rem auto; }
        :where(.hs-image img) { display: block; max-width: 100%; height: auto; }
        :where(.hs-image-full img) { width: 100%; }
        :where(.hs-image-medium) { max-width: 66%; }
        :where(.hs-image-small) { max-width: 33%; }
        :where(.hs-image figcaption) { margin-top: 0.5rem; font-size: 0.875em; opacity: 0.75; }
        @media (width < 48rem) { :where(.hs-image-medium, .hs-image-small) { max-width: 100%; } }
    `,
    button: `
        :where(.hs-button-container) { margin: 1.5rem 0; }
        :where(.hs-button) { display: inline-block; padding: 0.6rem 1.2rem; border-radius: 0.5rem; text-decoration: none; font-weight: 600; }
        :where(.hs-button-primary) { color: var(--hs-button-text, #fff); background: var(--hs-color-primary, #111827); }
        :where(.hs-button-secondary) { color: var(--hs-color-primary, #111827); border: 2px solid currentColor; }
    `,
    item: `
        :where(.hs-list) { margin: 1.5rem 0; display: grid; gap: 1.5rem; }
        :where(.hs-list-grid) { grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr)); }
        :where(.hs-embed, .hs-list-item) img { display: block; width: 100%; height: auto; border-radius: 0.5rem; }
        :where(.hs-embed) { margin: 1.5rem 0; }
    `,
    section: `
        :where(.hs-section) { --hs-section-space: 2.5rem; margin: 1.5rem 0; padding: var(--hs-section-space) 1.5rem; border-radius: 0.75rem; }
        :where(.hs-section-space-small) { --hs-section-space: 1.25rem; }
        :where(.hs-section-space-large) { --hs-section-space: 4rem; }
        :where(.hs-section-light) { background: var(--hs-section-light, color-mix(in srgb, currentColor 5%, transparent)); }
        :where(.hs-section-dark) { color: var(--hs-section-dark-text, #fff); background: var(--hs-section-dark, #111827); }
        :where(.hs-section-primary) { color: var(--hs-button-text, #fff); background: var(--hs-color-primary, #111827); }
        :where(.hs-section-wide) { margin-inline: min(-2rem, calc((100% - 100vw) / 4)); }
        :where(.hs-section-full) { margin-inline: calc(50% - 50vw); border-radius: 0; }
        :where(.hs-section-none) { padding-inline: 0; }
        :where(.hs-section-inner) > :first-child { margin-top: 0; }
        :where(.hs-section-inner) > :last-child { margin-bottom: 0; }
    `,
    columns: `
        :where(.hs-columns) { display: flex; gap: 1.5rem; margin: 1.5rem 0; }
        :where(.hs-column) { flex: 1 1 0; min-width: 0; }
        :where(.hs-columns-wide-start) > :where(.hs-column):first-child { flex-grow: 2; }
        :where(.hs-columns-wide-end) > :where(.hs-column):last-child { flex-grow: 2; }
        :where(.hs-columns-center) { align-items: center; }
        :where(.hs-column) > :first-child { margin-top: 0; }
        :where(.hs-column) > :last-child { margin-bottom: 0; }
        @media (width < 48rem) { :where(.hs-columns) { flex-direction: column; } }
    `,
    tabs: `
        :where(.hs-tabs) { margin: 1.5rem 0; }
        :where(.hs-tabs-list) { display: flex; flex-wrap: wrap; gap: 0.25rem; border-bottom: 1px solid color-mix(in srgb, currentColor 15%, transparent); }
        :where(.hs-tabs-list) button { padding: 0.6rem 1rem; border: 0; border-bottom: 2px solid transparent; background: none; color: inherit; font: inherit; cursor: pointer; }
        :where(.hs-tabs-list) button[aria-selected="true"] { border-bottom-color: var(--hs-color-primary, currentColor); font-weight: 600; }
        :where(.hs-tabs-panel) { padding: 1rem 0; }
        :where(.hs-tabs-panel) > :last-child { margin-bottom: 0; }
        :where(.hs-tabs:not(.hs-tabs-ready)) > :where(.hs-tabs-list) { display: none; }
        :where(.hs-tabs-ready .hs-tabs-heading) { display: none; }
    `
};

/**
 * the scripts the cards of hubsome bring, once per content - written with the prefix "hs-" as their styles. the tabs
 * show every panel with its title until the script made them tabs (without it, or before it ran)
 */
const cardScript: Record<string, string> = {
    tabs: `
        (() => {
            function initialize() {
                for (const tabs of document.querySelectorAll(".hs-tabs:not(.hs-tabs-ready)")) {
                    const tab = [...tabs.querySelectorAll(":scope > [role=tablist] > [role=tab]")];
                    const panel = [...tabs.querySelectorAll(":scope > [role=tabpanel]")];
                    const select = (index, focus) => {
                        tab.forEach((item, position) => {
                            item.setAttribute("aria-selected", String(position === index));
                            item.tabIndex = position === index ? 0 : -1;
                            if (panel[position]) panel[position].hidden = position !== index;
                        });
                        if (focus) tab[index].focus();
                    };
                    tab.forEach((item, index) => {
                        item.addEventListener("click", () => select(index, false));
                        item.addEventListener("keydown", (event) => {
                            const target = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: tab.length - 1 }[event.key];
                            if (target === undefined) return;
                            event.preventDefault();
                            select((target + tab.length) % tab.length, true);
                        });
                    });
                    select(0, false);
                    tabs.classList.add("hs-tabs-ready");
                }
            }
            if (document.readyState === "loading") {
                document.addEventListener("DOMContentLoaded", initialize, { once: true });
            } else {
                initialize();
            }
        })();
    `
};

/** the stylesheet of the cards as it was made last - made anew for another prefix or once the cards changed */
let stylesheet: { prefix: string; css: string; version: string } | null = null;

/**
 * the basic styles of all cards in one stylesheet - those of hubsome (written with the prefix "hs-", they hold no
 * values of a card, only their own names) and the `style` of the cards of the extensions. delivered on every page of
 * the website while the settings allow it (see `editor/style`), versioned by its content so the browser keeps it
 */
export function getEditorCardStylesheet(prefix: string): { css: string; version: string } {
    if (stylesheet?.prefix === prefix) {
        return stylesheet;
    }
    const context = { prefix, className: (name: string) => `${prefix}${name}` };
    const part = Object.values(cardStyle).map(css => css.replaceAll("hs-", prefix));
    for (const definition of cardExtension.values()) {
        try {
            const css = typeof definition.style === "function" ? definition.style(context) : definition.style;
            if (typeof css === "string") {
                part.push(`/* ${definition.type} */\n${css}`);
            }
        } catch (error) {
            // one card that fails leaves out its styles, not the others
            console.error(`[scripts/editor/editor-card] the styles of the card ${definition.type} can not be made`, error);
        }
    }
    const css = part
        .map(item => item.split("\n").map(line => line.trim()).filter(Boolean).join("\n"))
        .filter(Boolean)
        .join("\n");
    stylesheet = { prefix, css, version: createHash("sha1").update(css).digest("hex").slice(0, 12) };
    return stylesheet;
}

function cardField(type: string, code: string): EditorCardField | undefined {
    return cardNative.find(item => item.type === type)?.field?.find(item => item.code === code);
}

/** the value if it is one of the options of the select, else its default (or its first option) */
function pickOption(field: EditorCardField | undefined, value: unknown): string {
    const option = field?.option ?? [];
    if (option.some(item => item.value === value)) {
        return value as string;
    }
    return String(field?.default ?? option[0]?.value ?? "");
}

function toList(value: unknown): EditorCardData[] {
    return Array.isArray(value) ? value.filter(item => item && typeof item === "object" && !Array.isArray(item)) : [];
}

/**
 * json-ld in a script element - it can not end the element (`</script>`), and as the content of a page is a template
 * as well, no `{` of a value starts a handlebars expression
 */
function toJsonLd(value: unknown): string {
    const json = JSON.stringify(value, (_key, entry) => (typeof entry === "string" ? entry.replace(/\{/g, "\u0000") : entry))
        .replace(/\\u0000/g, "\\u007b")
        .replace(/</g, "\\u003c")
        .replace(/>/g, "\\u003e")
        .replace(/&/g, "\\u0026");
    return `<script type="application/ld+json">${json}</script>`;
}

/** the markup of an item that a theme without a partial of its own gets - its cover, its name and a link */
function itemMarkupDefault(resource: string, className: string): string {
    return [
        `<article class="${className}">`,
        `{{#media type="cover" size="m"}}<img src="{{url}}" alt="" loading="lazy" decoding="async">{{/media}}`,
        // pages, posts and promotions have a title, articles a name
        `<h3>{{#if url}}<a href="{{url}}">{{#if title}}{{title}}{{else}}{{name}}{{/if}}</a>{{else}}{{#if title}}{{title}}{{else}}{{name}}{{/if}}{{/if}}</h3>`,
        // a post has an excerpt, a page a description
        resource === "post" ? `{{#if excerpt_html}}{{{excerpt_html}}}{{/if}}` : "",
        resource === "page" ? `{{#if description_html}}{{{description_html}}}{{/if}}` : "",
        `</article>`
    ].join("");
}

/**
 * the srcset of an image of the media - its versions in their widths, made when it was uploaded. null for an image
 * that is not one of the media (another url) or has no versions
 */
async function getMediaSrcset(src: string): Promise<string | null> {
    const pathMatch = src.match(/^(?:https?:\/\/[^/]+)?(\/media\/.+)$/);
    if (!pathMatch) {
        return null;
    }
    const { cacheMedia } = await import("../core/cache/media.js");
    const { createMediaUrlPath, parseMediaName } = await import("../file/utility.js");
    const original = cacheMedia.get(pathMatch[1]!);
    if (!original) {
        return null;
    }
    const prefix = src.slice(0, src.length - pathMatch[1]!.length);
    const root = parseMediaName(original.name).name;
    const version = [...cacheMedia.values()]
        .filter(item => (
            item.path === original.path &&
            item.extension === "webp" &&
            item.config?.width &&
            parseMediaName(item.name).name === root &&
            parseMediaName(item.name).size
        ))
        .sort((a, b) => (a.config!.width! - b.config!.width!));
    if (version.length === 0) {
        return null;
    }
    return version.map(item => `${prefix}${createMediaUrlPath(item)} ${item.config!.width}w`).join(", ");
}
