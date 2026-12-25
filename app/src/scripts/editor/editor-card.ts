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
            const mermaidCDNURL: MermaidCDNURL = "https://cdn.jsdelivr.net/npm/mermaid@13/dist/mermaid.min.js";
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
    },
    {
        type: "hero",
        kind: "layout",
        icon: "web",
        title: "Hero",
        subtitle: "A large heading with text, an image and buttons - e.g. at the top of a landing page",
        output: "html",
        field: [
            { code: "eyebrow", label: "Eyebrow", description: "A short line above the heading", type: "text", translate: true },
            { code: "title", label: "Heading", type: "text", translate: true, required: true },
            { code: "text", label: "Text", type: "markdown", translate: true },
            {
                code: "level",
                label: "Heading level",
                description: "h1 when the hero is the heading of the page - a page has one h1",
                type: "select",
                default: "h2",
                option: [
                    { value: "h1", label: "h1" },
                    { value: "h2", label: "h2" }
                ]
            },
            { code: "image", label: "Image", type: "media" },
            { code: "alt", label: "Alternative text", description: "Describes the image for screen readers and search engines", type: "text", translate: true },
            {
                code: "layout",
                label: "Layout",
                type: "select",
                default: "side",
                option: [
                    { value: "side", label: "Image beside the text" },
                    { value: "background", label: "Image as background" },
                    { value: "center", label: "Centered, image below" }
                ]
            },
            { code: "button_label", label: "Label of the button", type: "text", translate: true },
            { code: "button_url", label: "Link target of the button", type: "url" },
            { code: "secondary_label", label: "Label of the second button", type: "text", translate: true },
            { code: "secondary_url", label: "Link target of the second button", type: "url" }
        ],
        render: async (data: EditorCardData, context) => {
            const title = toText(data.title);
            if (!title) {
                return null;
            }
            const c = context.className;
            const level = pickOption(cardField("hero", "level"), data.level);
            const layout = pickOption(cardField("hero", "layout"), data.layout);
            const eyebrow = toText(data.eyebrow);
            const text = toText(data.text);
            const button = [
                [data.button_label, data.button_url, "primary"],
                [data.secondary_label, data.secondary_url, "secondary"]
            ]
                .map(([label, url, variant]) => ({ label: toText(label), url: context.url(url), variant }))
                .filter(item => item.label && item.url)
                .map(item => `<a class="${c("button")} ${c(`button-${item.variant}`)}" href="${context.escape(item.url)}">${context.escape(item.label)}</a>`)
                .join("");
            const src = context.url(data.image);
            let image = "";
            if (src) {
                const srcset = await getMediaSrcset(src);
                const sizes = layout === "side" ? "(min-width: 48rem) 50vw, 100vw" : "100vw";
                // the image of the hero is above the fold - it is not loaded lazily
                image = `<div class="${c("hero-media")}"><img src="${context.escape(src)}" alt="${layout === "background" ? "" : context.escape(toText(data.alt))}" decoding="async" fetchpriority="high"${srcset ? ` srcset="${context.escape(srcset)}" sizes="${sizes}"` : ""}></div>`;
            }
            const body = [
                eyebrow ? `<p class="${c("hero-eyebrow")}">${context.escape(eyebrow)}</p>` : "",
                `<${level} class="${c("hero-title")}">${context.escape(title)}</${level}>`,
                text ? `<div class="${c("hero-text")}">${context.markdown(text)}</div>` : "",
                button ? `<p class="${c("hero-actions")}">${button}</p>` : ""
            ].join("");
            return `<section class="${c("hero")} ${c(`hero-${layout}`)}${image ? ` ${c("hero-has-media")}` : ""}"><div class="${c("hero-body")}">${body}</div>${image}</section>`;
        }
    },
    {
        type: "toc",
        kind: "layout",
        icon: "toc",
        title: "Table of contents",
        subtitle: "The headings of the content as links, made when it is saved",
        output: "html",
        field: [
            { code: "title", label: "Title", type: "text", translate: true },
            {
                code: "depth",
                label: "Headings",
                type: "select",
                default: "3",
                option: [
                    { value: "2", label: "Level 2 (h2)" },
                    { value: "3", label: "Levels 2 and 3 (h2, h3)" },
                    { value: "4", label: "Levels 2 to 4 (h2 - h4)" }
                ]
            }
        ],
        render: (data: EditorCardData, context) => {
            const depth = pickOption(cardField("toc", "depth"), data.depth);
            const title = toText(data.title);
            // the list is made once the whole content is there, see `fillEditorToc`
            return `<nav class="${context.className("toc")}" ${tocAttribute}="${depth}">${title ? `<p class="${context.className("toc-title")}"><strong>${context.escape(title)}</strong></p>` : ""}${tocMarker}</nav>`;
        }
    },
    {
        type: "quote",
        kind: "text",
        icon: "format-quote",
        title: "Quote",
        subtitle: "A quote or a testimonial with the person who said it",
        output: "html",
        field: [
            { code: "quote", label: "Quote", type: "markdown", translate: true, required: true },
            { code: "name", label: "Name", type: "text" },
            { code: "role", label: "Role", description: "E.g. the position and the company", type: "text", translate: true },
            { code: "image", label: "Image", description: "A portrait or a logo", type: "media" },
            { code: "url", label: "Source", description: "A link to where it was said", type: "url" }
        ],
        render: async (data: EditorCardData, context) => {
            const quote = toText(data.quote);
            if (!quote) {
                return null;
            }
            const c = context.className;
            const name = toText(data.name);
            const role = toText(data.role);
            const url = context.url(data.url);
            const src = context.url(data.image);
            const image = src ? `<img class="${c("quote-image")}" src="${context.escape(src)}" alt="" loading="lazy" decoding="async">` : "";
            const person = [
                name ? `<span class="${c("quote-name")}">${context.escape(name)}</span>` : "",
                role ? `<span class="${c("quote-role")}">${context.escape(role)}</span>` : ""
            ].join("");
            const caption = image || person
                ? `<figcaption class="${c("quote-caption")}">${image}${person ? `<span class="${c("quote-person")}">${person}</span>` : ""}</figcaption>`
                : "";
            return `<figure class="${c("quote")}"><blockquote${url ? ` cite="${context.escape(url)}"` : ""}>${context.markdown(quote)}</blockquote>${caption}</figure>`;
        }
    },
    {
        type: "gallery",
        kind: "element",
        icon: "photo-library",
        title: "Gallery",
        subtitle: "Several images as a grid or a row to swipe, enlarged on a click",
        output: "html",
        field: [
            {
                code: "image",
                label: "Images",
                type: "list",
                field: [
                    { code: "src", label: "Image", type: "media", required: true },
                    { code: "alt", label: "Alternative text", description: "Describes the image for screen readers and search engines", type: "text", translate: true },
                    { code: "caption", label: "Caption", type: "text", translate: true }
                ]
            },
            {
                code: "layout",
                label: "Layout",
                type: "select",
                default: "grid",
                option: [
                    { value: "grid", label: "Grid" },
                    { value: "row", label: "Row to swipe" }
                ]
            },
            {
                code: "columns",
                label: "Columns",
                description: "Of the grid, on large screens",
                type: "select",
                default: "3",
                option: [
                    { value: "2", label: "2" },
                    { value: "3", label: "3" },
                    { value: "4", label: "4" }
                ]
            },
            { code: "lightbox", label: "Enlarge on a click", type: "boolean", default: true }
        ],
        render: async (data: EditorCardData, context) => {
            const item = toList(data.image)
                .map(entry => ({ src: context.url(entry.src), alt: toText(entry.alt), caption: toText(entry.caption) }))
                .filter((entry): entry is { src: string; alt: string; caption: string } => Boolean(entry.src));
            if (item.length === 0) {
                return null;
            }
            const c = context.className;
            const layout = pickOption(cardField("gallery", "layout"), data.layout);
            const columns = pickOption(cardField("gallery", "columns"), data.columns);
            const lightbox = data.lightbox !== false;
            const sizes = layout === "row" ? "(min-width: 48rem) 40vw, 80vw" : `(min-width: 48rem) ${Math.round(100 / Number(columns))}vw, 50vw`;
            const figure: string[] = [];
            for (const entry of item) {
                const srcset = await getMediaSrcset(entry.src);
                let image = `<img src="${context.escape(entry.src)}" alt="${context.escape(entry.alt)}" loading="lazy" decoding="async"${srcset ? ` srcset="${context.escape(srcset)}" sizes="${sizes}"` : ""}>`;
                if (lightbox) {
                    // without the script the link opens the image itself
                    image = `<a href="${context.escape(entry.src)}" data-lightbox${entry.caption ? ` data-caption="${context.escape(entry.caption)}"` : ""}>${image}</a>`;
                }
                figure.push(`<figure class="${c("gallery-item")}">${image}${entry.caption ? `<figcaption>${context.escape(entry.caption)}</figcaption>` : ""}</figure>`);
            }
            const html = `<div class="${c("gallery")} ${c(`gallery-${layout}`)} ${c(`gallery-columns-${columns}`)}">${figure.join("")}</div>`;
            return {
                html,
                js: lightbox && context.once("script:lightbox") ? (cardScript.lightbox?.replaceAll("hs-", context.prefix) ?? null) : null
            };
        }
    },
    {
        type: "video",
        kind: "element",
        icon: "play-circle",
        title: "Video",
        subtitle: "A video of YouTube or Vimeo, loaded only once it is played - or a video file",
        output: "html",
        field: [
            {
                code: "url",
                label: "Video",
                description: "A link to a video of YouTube or Vimeo, or the address of a video file (mp4, webm)",
                type: "url",
                required: true
            },
            { code: "title", label: "Title", description: "Names the video for screen readers", type: "text", translate: true },
            { code: "poster", label: "Preview image", description: "Shown until the video is played - nothing is loaded from the provider before", type: "media" },
            { code: "note", label: "Note", description: "Shown below the button, e.g. that the video is loaded from YouTube", type: "text", translate: true },
            { code: "caption", label: "Caption", type: "text", translate: true }
        ],
        render: (data: EditorCardData, context) => {
            const url = context.url(data.url);
            const video = url ? parseVideoUrl(url) : null;
            if (!url || !video) {
                return null;
            }
            const c = context.className;
            const title = toText(data.title);
            const poster = context.url(data.poster);
            const caption = toText(data.caption) ? `<figcaption>${context.escape(toText(data.caption))}</figcaption>` : "";
            if (video.provider === "file") {
                return `<figure class="${c("video")}"><video src="${context.escape(url)}" controls preload="metadata" playsinline${poster ? ` poster="${context.escape(poster)}"` : ""}${title ? ` aria-label="${context.escape(title)}"` : ""}></video>${caption}</figure>`;
            }
            const note = toText(data.note);
            const play = `<svg class="${c("video-icon")}" viewBox="0 0 68 48" aria-hidden="true"><rect width="68" height="48" rx="12" fill="currentColor"/><path d="M27 15v18l16-9z" fill="#fff"/></svg>`;
            // a link to the video until it is played: without the script it opens the video at the provider. the
            // player is loaded on the click only - nothing reaches the provider before
            const link = `<a class="${c("video-play")}" href="${context.escape(url)}" data-video="${context.escape(video.embed)}" data-video-title="${context.escape(title || video.label)}" target="_blank" rel="noopener">${poster ? `<img src="${context.escape(poster)}" alt="" loading="lazy" decoding="async">` : ""}${play}<span class="${c("video-label")}">${context.escape(title || video.label)}</span></a>`;
            return {
                html: `<figure class="${c("video")}"><div class="${c("video-frame")}">${link}</div>${note ? `<p class="${c("video-note")}">${context.escape(note)}</p>` : ""}${caption}</figure>`,
                js: context.once("script:video") ? (cardScript.video?.replaceAll("hs-", context.prefix) ?? null) : null
            };
        }
    },
    {
        type: "download",
        kind: "data",
        icon: "download",
        title: "Downloads",
        subtitle: "Files of the file browser to download, with their type and size",
        output: "template",
        trusted: true,
        field: [
            {
                code: "file",
                label: "Files",
                description: "A file the visitor may not download (its policies) is not listed",
                type: "list",
                field: [
                    { code: "uuid", label: "File", type: "resource", resource: "file", required: true },
                    { code: "label", label: "Label", description: "Shown instead of the name of the file", type: "text", translate: true }
                ]
            }
        ],
        render: (data: EditorCardData, context) => {
            const item = toList(data.file)
                .map(entry => ({ uuid: toUuid(entry.uuid), label: toText(entry.label) }))
                .filter((entry): entry is { uuid: string; label: string } => Boolean(entry.uuid));
            if (item.length === 0) {
                return null;
            }
            const c = context.className;
            const icon = `<svg class="${c("download-icon")}" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M5 20h14v-2H5v2zM19 9h-4V3H9v6H5l7 7 7-7z"/></svg>`;
            const entry = item.map(entry => (
                `{{#get file "uuid:${entry.uuid}"}}<li><a class="${c("download-item")}" href="/download/{{uuid}}" download>${icon}<span class="${c("download-text")}"><span class="${c("download-name")}">${entry.label ? context.escape(entry.label) : "{{#if display_name}}{{display_name}}{{else}}{{name}}{{/if}}"}</span>{{#if description}}<span class="${c("download-description")}">{{description}}</span>{{/if}}<span class="${c("download-meta")}">{{#if extension}}{{string "uppercase" extension}} · {{/if}}{{format "file_size" "auto" size}}</span></span></a></li>{{/get}}`
            )).join("");
            return `<ul class="${c("download")}">${entry}</ul>`;
        }
    },
    {
        type: "restricted",
        kind: "layout",
        icon: "lock",
        title: "Members only",
        subtitle: "Cards only signed in members or the members of a policy see - everyone else sees other cards",
        output: "template",
        trusted: true,
        field: [
            {
                code: "audience",
                label: "Shown to",
                type: "select",
                default: "member",
                option: [
                    { value: "member", label: "Signed in members" },
                    { value: "policy", label: "Members of a policy" },
                    { value: "guest", label: "Visitors who are not signed in" }
                ]
            },
            {
                code: "policy",
                label: "Policy",
                description: "For \"Members of a policy\" - who passes it sees the content. An inactive policy lets everyone in",
                type: "resource",
                resource: "policy"
            },
            { code: "content", label: "Content", type: "editor", required: true },
            { code: "fallback", label: "Shown to everyone else", description: "E.g. a teaser of what members get", type: "editor" },
            { code: "signin", label: "Button to sign in for everyone else", type: "boolean", default: true }
        ],
        render: (data: EditorCardData, context) => {
            const content = toText(data.content);
            if (!content) {
                return null;
            }
            const c = context.className;
            const t = (context as EditorCardRenderContextNative).term;
            const audience = pickOption(cardField("restricted", "audience"), data.audience);
            const policy = toUuid(data.policy);
            let condition: string;
            switch (audience) {
                case "policy":
                    // without a policy nobody passes - the content is not shown by mistake
                    condition = policy ? `{{#if (access "policy:${policy}")}}` : "{{#if false}}";
                    break;
                case "guest":
                    condition = "{{#unless @root.session.signin.frontend}}";
                    break;
                default:
                    condition = "{{#if @root.session.signin.frontend}}";
            }
            const close = audience === "guest" ? "{{/unless}}" : "{{/if}}";
            const fallback = toText(data.fallback);
            // the signin page of the theme with the way back here - for visitors who are not signed in only
            const signin = audience !== "guest" && data.signin !== false
                ? `{{#unless @root.session.signin.frontend}}{{#get "page" "slug:signin"}}<p class="${c("button-container")}"><a class="${c("button")} ${c("button-primary")}" href="{{url}}?redirect={{format "uri" "encode_component" @root.connection.request.original_url}}">${t("Sign in")}</a></p>{{/get}}{{/unless}}`
                : "";
            const other = fallback || signin ? `{{else}}<div class="${c("restricted-fallback")}">${fallback}${signin}</div>` : "";
            // the marks keep the content out of the search of the website - see `stripEditorRestricted`
            return `<div class="${c("restricted")}">${condition}${restrictedOpen}${content}${restrictedClose}${other}${close}</div>`;
        }
    },
    {
        type: "buy",
        kind: "data",
        icon: "shopping-cart",
        title: "Buy button",
        subtitle: "An article with its price and a button that puts it in the cart",
        output: "template",
        trusted: true,
        field: [
            { code: "uuid", label: "Article", type: "resource", resource: "article", required: true },
            { code: "label", label: "Label", description: "\"Add to cart\" when empty", type: "text", translate: true },
            { code: "name", label: "Show the name of the article", type: "boolean", default: true },
            { code: "price", label: "Show the price", description: "The gross price, tax included", type: "boolean", default: true },
            { code: "cart_url", label: "Link to the cart", description: "Shown once the article is in the cart, e.g. /cart", type: "url" }
        ],
        render: (data: EditorCardData, context) => {
            const uuid = toUuid(data.uuid);
            if (!uuid) {
                return null;
            }
            const c = context.className;
            const t = (context as EditorCardRenderContextNative).term;
            const label = toText(data.label) ? context.escape(toText(data.label)) : t("Add to cart");
            const cartUrl = context.url(data.cart_url);
            return [
                `{{#get article "uuid:${uuid}"}}<div class="${c("buy")}">`,
                data.name !== false ? `<p class="${c("buy-name")}">{{#if url}}<a href="{{url}}">{{name}}</a>{{else}}{{name}}{{/if}}</p>` : "",
                data.price !== false ? `<p class="${c("buy-price")}">${priceGross}</p>` : "",
                `<p class="${c("buy-actions")}"><button type="button" class="${c("button")} ${c("button-primary")}" {{on "click" "@hubsome/cart/add-article" option-uuid="${uuid}"}}>${label}</button>`,
                cartUrl ? `${cartContains(uuid, `<a class="${c("button")} ${c("button-secondary")}" href="${context.escape(cartUrl)}">${t("Go to cart")}</a>`)}` : "",
                `</p>`,
                // the article could not be added - see the listener @hubsome/cart/add-article
                `{{#has @root.cart_error.article_uuid "===" "${uuid}"}}<p class="${c("buy-error")}" role="alert">{{#has @root.cart_error.code "===" "sold_out"}}${t("Sold out")}{{else}}${t("Not enough in stock")}{{/has}}</p>{{/has}}`,
                `</div>{{/get}}`
            ].join("");
        }
    },
    {
        type: "pricing",
        kind: "data",
        icon: "credit-card",
        title: "Pricing table",
        subtitle: "Articles side by side with their price, what they include and a button - e.g. the plans of a subscription",
        output: "template",
        trusted: true,
        field: [
            {
                code: "plan",
                label: "Plans",
                type: "list",
                field: [
                    { code: "uuid", label: "Article", type: "resource", resource: "article", required: true },
                    { code: "badge", label: "Badge", description: "E.g. \"Popular\" - the plan stands out", type: "text", translate: true },
                    { code: "feature", label: "What it includes", description: "E.g. a list of what the plan offers", type: "markdown", translate: true },
                    { code: "label", label: "Label of the button", type: "text", translate: true },
                    {
                        code: "action",
                        label: "Button",
                        type: "select",
                        default: "subscribe",
                        option: [
                            { value: "subscribe", label: "Subscribe (Stripe)" },
                            { value: "cart", label: "Add to cart" },
                            { value: "link", label: "Link" }
                        ]
                    },
                    { code: "url", label: "Link target", description: "For the button \"Link\"", type: "url" }
                ]
            },
            {
                code: "period",
                label: "Period of the price",
                description: "Shown after the price. A subscription through Stripe is billed monthly",
                type: "select",
                default: "month",
                option: [
                    { value: "none", label: "None (one-off price)" },
                    { value: "month", label: "per month" },
                    { value: "year", label: "per year" }
                ]
            }
        ],
        render: (data: EditorCardData, context) => {
            const plan = toList(data.plan)
                .map(entry => ({
                    uuid: toUuid(entry.uuid),
                    badge: toText(entry.badge),
                    feature: toText(entry.feature),
                    label: toText(entry.label),
                    action: pickOption(cardField("pricing", "plan", "action"), entry.action),
                    url: context.url(entry.url)
                }))
                .filter(entry => entry.uuid);
            if (plan.length === 0) {
                return null;
            }
            const c = context.className;
            const t = (context as EditorCardRenderContextNative).term;
            const period = pickOption(cardField("pricing", "period"), data.period);
            const periodText = period === "none" ? "" : `<span class="${c("pricing-period")}">${t(period === "year" ? "per year" : "per month")}</span>`;
            const html = plan.map(entry => {
                const label = entry.label ? context.escape(entry.label) : "";
                let button: string;
                switch (entry.action) {
                    case "cart":
                        button = `<button type="button" class="${c("button")} ${c("button-primary")}" {{on "click" "@hubsome/cart/add-article" option-uuid="${entry.uuid}"}}>${label || t("Add to cart")}</button>`;
                        break;
                    case "link":
                        button = entry.url ? `<a class="${c("button")} ${c("button-primary")}" href="${context.escape(entry.url)}">${label || t("Choose")}</a>` : "";
                        break;
                    default: {
                        // the label is a string of the helper - without what would end it
                        const text = entry.label ? `"${entry.label.replace(/["\\{}]/g, "")}"` : t("Subscribe", true);
                        // a subscription is for a signed in member - everyone else signs in first
                        button = `{{#if @root.session.signin.frontend}}{{stripe "button_subscription" article_uuid="${entry.uuid}" text=${text} class="${c("button")} ${c("button-primary")}" error_text=${t("The subscription could not be started.", true)}}}{{else}}{{#get "page" "slug:signin"}}<a class="${c("button")} ${c("button-primary")}" href="{{url}}?redirect={{format "uri" "encode_component" @root.connection.request.original_url}}">${t("Sign in to subscribe")}</a>{{/get}}{{/if}}`;
                    }
                }
                return [
                    `{{#get article "uuid:${entry.uuid}"}}<div class="${c("pricing-plan")}${entry.badge ? ` ${c("pricing-highlight")}` : ""}">`,
                    entry.badge ? `<p class="${c("pricing-badge")}">${context.escape(entry.badge)}</p>` : "",
                    `<h3 class="${c("pricing-name")}">{{name}}</h3>`,
                    `<p class="${c("pricing-price")}"><span class="${c("pricing-amount")}">${priceGross}</span>${periodText}</p>`,
                    entry.feature ? `<div class="${c("pricing-feature")}">${context.markdown(entry.feature)}</div>` : "",
                    button ? `<p class="${c("pricing-action")}">${button}</p>` : "",
                    entry.action === "cart" ? `{{#has @root.cart_error.article_uuid "===" "${entry.uuid}"}}<p class="${c("buy-error")}" role="alert">{{#has @root.cart_error.code "===" "sold_out"}}${t("Sold out")}{{else}}${t("Not enough in stock")}{{/has}}</p>{{/has}}` : "",
                    `</div>{{/get}}`
                ].join("");
            }).join("");
            return `<div class="${c("pricing")} ${c(`pricing-${Math.min(plan.length, 4)}`)}">${html}</div>`;
        }
    },
    {
        type: "signin",
        kind: "data",
        icon: "login",
        title: "Sign-in form",
        subtitle: "Members sign in with a link by email or with their password",
        output: "template",
        trusted: true,
        field: [
            { code: "title", label: "Title", type: "text", translate: true },
            { code: "text", label: "Text", type: "markdown", translate: true },
            {
                code: "method",
                label: "Method",
                type: "select",
                default: "email",
                option: [
                    { value: "email", label: "Link by email" },
                    { value: "password", label: "Email and password" }
                ]
            },
            { code: "label", label: "Label of the button", description: "\"Sign in\" when empty", type: "text", translate: true },
            { code: "signed_in", label: "Shown to signed in members", description: "\"You are signed in.\" when empty", type: "text", translate: true }
        ],
        render: (data: EditorCardData, context) => {
            const c = context.className;
            const t = (context as EditorCardRenderContextNative).term;
            const method = pickOption(cardField("signin", "method"), data.method);
            const title = toText(data.title);
            const text = toText(data.text);
            const label = toText(data.label) ? context.escape(toText(data.label)) : t("Sign in");
            const signedIn = toText(data.signed_in) ? context.escape(toText(data.signed_in)) : t("You are signed in.");
            const field = (name: string, type: string, labelTerm: string, autocomplete: string) => (
                `<label class="${c("signin-field")}"><span>${t(labelTerm)}</span><input type="${type}" name="${name}" autocomplete="${autocomplete}" required></label>`
            );
            const submit = `<button type="submit" class="${c("button")} ${c("button-primary")}"{{#if @root.signin_loading}} disabled{{/if}}>${label}</button>`;
            const error = `{{#if @root.signin_error}}<p class="${c("signin-error")}" role="alert">${t(method === "password" ? "The email address or the password is not right." : "The email could not be sent. Check the address.")}</p>{{/if}}`;
            return [
                `<div class="${c("signin")}">`,
                title ? `<h2 class="${c("signin-title")}">${context.escape(title)}</h2>` : "",
                `{{#if @root.session.signin.frontend}}<p class="${c("signin-done")}">${signedIn}</p>`,
                `{{else if @root.signin_success}}<p class="${c("signin-done")}" role="status">${t("We sent you an email with a link to sign in. It is valid for two hours.")}</p>`,
                // the second factor of an account that has one, after the password
                `{{else if @root.signin_two_factor}}<form class="${c("signin-form")}" {{on "submit" "@hubsome/signin/two-factor" target="input[name]"}}><input type="hidden" name="challenge" value="{{@root.signin_two_factor.challenge}}">${field("code", "text", "Code of your authenticator app", "one-time-code")}{{#if @root.signin_two_factor.error}}<p class="${c("signin-error")}" role="alert">${t("The code is not right.")}</p>{{/if}}<button type="submit" class="${c("button")} ${c("button-primary")}">${t("Confirm")}</button></form>`,
                `{{else}}`,
                text ? `<div class="${c("signin-text")}">${context.markdown(text)}</div>` : "",
                `<form class="${c("signin-form")}" {{on "submit" "@hubsome/signin/request" option-method="${method}" target="input[name]"}}>`,
                field("email", "email", "Email address", "email"),
                method === "password" ? field("password", "password", "Password", "current-password") : "",
                error,
                submit,
                `</form>{{/if}}</div>`
            ].join("");
        }
    }
];

/** the mark of the place of the list of a table of contents, see `fillEditorToc` */
const tocMarker = "<!--hs-toc-->";
/** the attribute of a table of contents that holds the deepest level of its headings */
const tocAttribute = "data-hs-toc";

/**
 * the marks around the content of a card "members only" - handlebars comments, so they never reach a page. the
 * template of a page holds the content of every audience, the search of the website leaves out what is between them
 */
const restrictedOpen = "{{!-- hubsome:restricted --}}";
const restrictedClose = "{{!-- /hubsome:restricted --}}";

/** the template of the gross price of an article in its context - net price and tax rate, see docs/commerce.md */
const priceGross = `{{format "number" (calculate price_sales "*" "(" 1 "+" (ternary tax_rate.rate tax_rate.rate 0) "/" 100 ")")}} {{currency.symbol}}`;

/** the template that shows `html` once the cart of the visitor (member or guest) holds the article */
function cartContains(uuid: string, html: string): string {
    const check = (cart: string) => `{{#foreach ${cart} limit=1}}{{#foreach article}}{{#has uuid "===" "${uuid}"}}${html}{{/has}}{{/foreach}}{{/foreach}}`;
    return `{{#if @root.session.signin.frontend}}${check("@root.session.member.cart")}{{else}}${check("@root.session.guest.cart")}{{/if}}`;
}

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
        group: item.group ? `group:${item.group}` : item.kind,
        kind_title: translate(item.group ?? kindTitle[item.kind]),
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
export function hasEditorField(field: EditorCardField[] | undefined): boolean {
    return (field ?? []).some(item => item.type === "editor" || (item.type === "list" && hasEditorField(item.field)));
}

/** the icon of a card without one (of an extension) */
export const editorCardIconDefault = "extension";

const fieldType: EditorCardField["type"][] = ["text", "textarea", "lines", "markdown", "url", "number", "boolean", "select", "media", "resource", "list", "editor"];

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
    if (definition.group !== undefined && (typeof definition.group !== "string" || !definition.group.trim())) {
        throw `the group of the card ${definition.type} is a name - leave it out for the group of its kind`;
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
 * the id of a card as it is kept (see `EditorContent.id`) - nothing for one that is none
 */
export function toEditorId(id: unknown): { id?: string } {
    return typeof id === "string" && /^[A-Za-z0-9_-]{6,40}$/.test(id) ? { id } : {};
}

/**
 * a new id of a card
 */
export function createEditorId(): string {
    return crypto.randomUUID().replaceAll("-", "").slice(0, 12);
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
            case "lines": {
                const entry = toEditorLines(value);
                if (entry.length > 0) {
                    result[item.code] = entry;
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
 * the entries of a field of type lines, trimmed and without empty ones - text, as such a field was a field of type
 * textarea before (e.g. the points of a tile), is one entry per line
 */
export function toEditorLines(value: unknown): string[] {
    const entry: unknown[] = typeof value === "string" ? value.split("\n") : Array.isArray(value) ? value : [];
    return entry
        .map(item => (typeof item === "string" ? item.trim() : typeof item === "number" ? String(item) : ""))
        .filter(Boolean);
}

/**
 * the cards of a field of type editor, as they are written: a list of blocks - or text, as such a field was a field of
 * markdown before (e.g. the answer of a question), which becomes a card of text. the cards the field does not take
 * (`accept`) are left out, the data of each card is as written yet
 */
export function toEditorFieldContent(field: EditorCardField, value: unknown): { id?: string; type: string; data: unknown }[] {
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
        .map(item => ({ ...toEditorId(item.id), type: item.type as string, data: item.data }));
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
        content.push(item.type === "separator" ? { ...toEditorId(item.id), type: item.type } : { ...toEditorId(item.id), type: item.type, data });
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
 * "" for none, and each field of type lines as its entries. see `EditorCardDefinition.render`
 */
export async function renderEditorCardFields(
    definition: EditorCardDefinition,
    data: EditorCardData,
    render: (content: EditorContent[]) => Promise<string>
): Promise<EditorCardData> {
    if (!definition.field) {
        return data;
    }
    const value = mapEditorLines(definition.field, data);
    if (!hasEditorField(definition.field)) {
        return value;
    }
    return await mapEditorFieldValueAsync(definition.field, value, async (_field, content) => (
        content.length > 0 ? await render(content) : ""
    ));
}

/**
 * the data with each field of type lines as its entries - also one stored as text, before the field was of this type
 * (it is a list once the card is saved again)
 */
function mapEditorLines(field: EditorCardField[], data: EditorCardData): EditorCardData {
    const result: EditorCardData = { ...data };
    for (const item of field) {
        if (item.type === "list" && Array.isArray(data[item.code])) {
            result[item.code] = toList(data[item.code]).map(entry => mapEditorLines(item.field ?? [], entry));
        } else if (item.type === "lines" && data[item.code] !== undefined && data[item.code] !== null) {
            result[item.code] = toEditorLines(data[item.code]);
        }
    }
    return result;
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

/** which texts of a card `mapEditorCardText` maps - all of them by default */
type EditorCardTextOption = {
    /** the texts of the cards within it as well */
    nested?: boolean;
    /** whether to map the text of a field - null for the data of a card that is text as a whole */
    field?: (field: EditorCardField | null) => boolean;
};

/**
 * the card with each of its texts for people replaced by what `replace` makes of it - its data as a whole, or the
 * values of its fields marked `translate`, and the texts of the cards within it. always in the same order
 */
function mapEditorCardText<T extends { type?: unknown; data?: unknown }>(
    item: T,
    replace: (text: string, path: (string | number)[]) => string,
    path: (string | number)[] = [],
    depth: number = 1,
    option: EditorCardTextOption = {}
): T {
    const definition = getEditorCardDefinition(item.type);
    if (!definition || typeof item.data !== "string" || !item.data.trim() || depth > editorDepthLimit) {
        return item;
    }
    if (!definition.field) {
        return definition.translate && (option.field?.(null) ?? true) ? { ...item, data: replace(item.data, path) } : item;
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
                if (content.length > 0 && option.nested !== false) {
                    result[entry.code] = content.map((child, index) => mapEditorCardText(child, replace, [...at, entry.code, index], depth + 1, option));
                    changed = true;
                }
                continue;
            }
            const included = entry.translate && (option.field?.(entry) ?? true);
            // each entry a text of its own - also of one stored as text, before the field was of this type
            if (entry.type === "lines") {
                const line = toEditorLines(fieldValue);
                if (included && line.length > 0) {
                    result[entry.code] = line.map((text, index) => replace(text, [...at, entry.code, index]));
                    changed = true;
                }
                continue;
            }
            if (included && ["text", "textarea", "markdown"].includes(entry.type) && typeof fieldValue === "string" && fieldValue.trim()) {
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

/**
 * the characters of a mark of a text in the preview of the content: tag characters of unicode, which are not shown even
 * where a mark is left in a text. a mark is `start`, its payload in ascii, each character as the tag character of
 * `offset` plus its code, and `end` - see `markEditorCardText`
 */
export const editorTextMark = { start: "\u{E0001}", end: "\u{E007F}", offset: 0xE0000 } as const;

/**
 * a mark of a text in the preview - its payload in tag characters, none for the mark that closes it
 */
function toEditorTextMark(payload: string): string {
    return editorTextMark.start + Array.from(payload, character => String.fromCodePoint(editorTextMark.offset + character.charCodeAt(0))).join("") + editorTextMark.end;
}

/**
 * the card with each of its own texts the preview can edit within marks: one that opens it with the id of the card and
 * the path of the text (`<id> <path as json>`), one that closes it. the texts of fields of type text, textarea and lines
 * marked `translate`, and not `inline` false - markdown is no text as it is shown. the cards within it are marked as
 * they are rendered. the preview reads the marks and takes them out of the page (static/assets/scripts/
 * content-preview-card), nothing else gets them
 */
export function markEditorCardText<T extends { id?: unknown; type?: unknown; data?: unknown }>(item: T): T {
    const id = toEditorId(item.id).id;
    if (!id) {
        return item;
    }
    return mapEditorCardText(item, (text, path) => {
        const payload = `${id} ${JSON.stringify(path)}`;
        // ascii only - a code of a field with another character is not marked
        return /^[\x20-\x7e]*$/.test(payload) ? `${toEditorTextMark(payload)}${text}${toEditorTextMark("")}` : text;
    }, [], 1, {
        nested: false,
        field: field => !!field && field.inline !== false && ["text", "textarea", "lines"].includes(field.type)
    });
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
    /**
     * a text of hubsome for the visitor (e.g. "Add to cart") as a `localize` expression - `subexpression` for the
     * argument of a helper. see `createEditorTerm`
     */
    term: (text: string, subexpression?: boolean) => string;
};

/**
 * the texts of hubsome for the visitor as `localize` expressions: the term is the text in the default language of
 * the website (as `localize` takes it), the other languages hubsome knows the text in come along as inline
 * translations. `translate` gives the text in a language - the term itself for one it does not know
 */
export function createEditorTerm(
    localeDefault: string,
    translate: (text: string, locale: string) => string,
    locales: string[] = ["en", "de"]
): (text: string, subexpression?: boolean) => string {
    // a string of handlebars - without what would end it
    const quote = (value: string) => `"${value.replace(/["\\{}]/g, "")}"`;
    return (text, subexpression = false) => {
        // a language hubsome has no text in is left to the dictionary of the website
        const inline = locales
            .filter(locale => locale !== localeDefault)
            .map(locale => ({ locale, value: locale === "en" ? text : translate(text, locale) }))
            .filter(item => item.locale === "en" || item.value !== text)
            .map(item => ` locale-${item.locale}=${quote(item.value)}`)
            .join("");
        const expression = `localize ${quote(localeDefault === "en" ? text : translate(text, localeDefault))}${inline}`;
        return subexpression ? `(${expression})` : `{{${expression}}}`;
    };
}

/** the context the cards are rendered with, one per compiled content */
export function createEditorCardRenderContext(
    markdown: (markdown: string) => string,
    /** the prefix of the classes, see `SettingThemeEditor` - "hs-" if none is given */
    prefix: string = "hs-",
    /** the texts for the visitor, see `createEditorTerm` - in english without */
    term: EditorCardRenderContextNative["term"] = createEditorTerm("en", text => text, ["en"])
): EditorCardRenderContextNative {
    const keys = new Set<string>();
    return {
        prefix,
        className: (name: string) => `${prefix}${name}`,
        // the markdown of a field is a value of the card as well, never a template
        markdown: (text: string) => markdown(text).replace(/\{(?=\{)/g, "&#123;"),
        markdownTemplate: markdown,
        term,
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
    `,
    hero: `
        :where(.hs-hero) { display: grid; gap: 2rem; align-items: center; margin: 1.5rem 0; padding: 3rem 0; }
        :where(.hs-hero-side.hs-hero-has-media) { grid-template-columns: 1fr 1fr; }
        :where(.hs-hero-center) { text-align: center; justify-items: center; }
        :where(.hs-hero-center .hs-hero-body) { max-width: 44rem; }
        :where(.hs-hero-background) { position: relative; isolation: isolate; overflow: hidden; padding: 5rem 2rem; border-radius: 0.75rem; color: var(--hs-section-dark-text, #fff); background: var(--hs-section-dark, #111827); }
        :where(.hs-hero-background .hs-hero-media) { position: absolute; inset: 0; z-index: -1; }
        :where(.hs-hero-background .hs-hero-media img) { width: 100%; height: 100%; object-fit: cover; opacity: 0.45; }
        :where(.hs-hero-media img) { display: block; width: 100%; height: auto; border-radius: 0.75rem; }
        :where(.hs-hero-background .hs-hero-media img) { border-radius: 0; }
        :where(.hs-hero-eyebrow) { margin: 0 0 0.5rem; font-size: 0.875em; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; opacity: 0.75; }
        :where(.hs-hero-title) { margin: 0 0 1rem; font-size: clamp(2rem, 5vw, 3.25rem); line-height: 1.1; }
        :where(.hs-hero-text) { margin: 0 0 1.5rem; font-size: 1.15em; opacity: 0.85; }
        :where(.hs-hero-text) > :first-child { margin-top: 0; }
        :where(.hs-hero-text) > :last-child { margin-bottom: 0; }
        :where(.hs-hero-actions) { display: flex; flex-wrap: wrap; gap: 0.75rem; margin: 0; }
        :where(.hs-hero-center .hs-hero-actions) { justify-content: center; }
        :where(.hs-hero-background .hs-button-secondary) { color: inherit; }
        @media (width < 48rem) { :where(.hs-hero-side.hs-hero-has-media) { grid-template-columns: 1fr; } }
    `,
    toc: `
        :where(.hs-toc) { margin: 1.5rem 0; padding: 1rem 1.25rem; border-radius: 0.5rem; background: color-mix(in srgb, currentColor 5%, transparent); }
        :where(.hs-toc-title) { margin: 0 0 0.5rem; }
        :where(.hs-toc ol) { margin: 0; padding-left: 1.25rem; }
        :where(.hs-toc li) { margin: 0.25rem 0; }
        :where(.hs-toc-level-3) { margin-left: 1rem; list-style-type: circle; }
        :where(.hs-toc-level-4) { margin-left: 2rem; list-style-type: square; }
    `,
    quote: `
        :where(.hs-quote) { margin: 2rem 0; padding: 1.5rem; border-left: 4px solid var(--hs-color-primary, currentColor); border-radius: 0.5rem; background: color-mix(in srgb, currentColor 4%, transparent); }
        :where(.hs-quote blockquote) { margin: 0; font-size: 1.15em; font-style: italic; }
        :where(.hs-quote blockquote) > :first-child { margin-top: 0; }
        :where(.hs-quote blockquote) > :last-child { margin-bottom: 0; }
        :where(.hs-quote-caption) { display: flex; align-items: center; gap: 0.75rem; margin-top: 1rem; }
        :where(.hs-quote-image) { width: 3rem; height: 3rem; border-radius: 50%; object-fit: cover; }
        :where(.hs-quote-person) { display: flex; flex-direction: column; }
        :where(.hs-quote-name) { font-weight: 600; }
        :where(.hs-quote-role) { font-size: 0.875em; opacity: 0.75; }
    `,
    gallery: `
        :where(.hs-gallery) { margin: 1.5rem 0; }
        :where(.hs-gallery-grid) { display: grid; gap: 0.75rem; grid-template-columns: repeat(var(--hs-gallery-columns, 3), minmax(0, 1fr)); }
        :where(.hs-gallery-columns-2) { --hs-gallery-columns: 2; }
        :where(.hs-gallery-columns-4) { --hs-gallery-columns: 4; }
        :where(.hs-gallery-row) { display: flex; gap: 0.75rem; overflow-x: auto; scroll-snap-type: x mandatory; padding-bottom: 0.5rem; }
        :where(.hs-gallery-row .hs-gallery-item) { flex: 0 0 min(80%, 24rem); scroll-snap-align: start; }
        :where(.hs-gallery-item) { margin: 0; }
        :where(.hs-gallery-item img) { display: block; width: 100%; aspect-ratio: 4 / 3; object-fit: cover; border-radius: 0.5rem; }
        :where(.hs-gallery-item figcaption) { margin-top: 0.35rem; font-size: 0.875em; opacity: 0.75; }
        @media (width < 48rem) { :where(.hs-gallery-grid) { --hs-gallery-columns: 2; } }
        :where(.hs-lightbox) { max-width: min(92vw, 80rem); max-height: 92vh; padding: 0; border: 0; border-radius: 0.5rem; background: #000; color: #fff; }
        :where(.hs-lightbox)::backdrop { background: rgb(0 0 0 / 0.8); }
        :where(.hs-lightbox img) { display: block; max-width: 100%; max-height: 85vh; margin: auto; object-fit: contain; }
        :where(.hs-lightbox p) { margin: 0; padding: 0.5rem 1rem; font-size: 0.875em; }
        :where(.hs-lightbox button) { position: absolute; top: 0.5rem; padding: 0.25rem 0.6rem; border: 0; border-radius: 0.35rem; background: rgb(0 0 0 / 0.6); color: #fff; font: inherit; font-size: 1.25rem; cursor: pointer; }
        :where(.hs-lightbox [data-close]) { right: 0.5rem; }
        :where(.hs-lightbox [data-previous]) { left: 0.5rem; top: 50%; }
        :where(.hs-lightbox [data-next]) { right: 0.5rem; top: 50%; }
    `,
    video: `
        :where(.hs-video) { margin: 1.5rem 0; }
        :where(.hs-video video) { display: block; width: 100%; border-radius: 0.5rem; }
        :where(.hs-video-frame) { position: relative; aspect-ratio: 16 / 9; overflow: hidden; border-radius: 0.5rem; background: #111827; }
        :where(.hs-video-frame iframe) { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; }
        :where(.hs-video-play) { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0.75rem; color: #fff; text-decoration: none; }
        :where(.hs-video-play img) { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
        :where(.hs-video-icon) { position: relative; width: 4.25rem; height: 3rem; color: rgb(0 0 0 / 0.7); transition: color 0.15s; }
        :where(.hs-video-play:hover .hs-video-icon, .hs-video-play:focus-visible .hs-video-icon) { color: #dc2626; }
        :where(.hs-video-label) { position: relative; padding: 0.2rem 0.6rem; border-radius: 0.35rem; background: rgb(0 0 0 / 0.6); font-size: 0.875em; }
        :where(.hs-video-note), :where(.hs-video figcaption) { margin: 0.5rem 0 0; font-size: 0.875em; opacity: 0.75; }
    `,
    download: `
        :where(.hs-download) { display: grid; gap: 0.5rem; margin: 1.5rem 0; padding: 0; list-style: none; }
        :where(.hs-download-item) { display: flex; align-items: center; gap: 0.75rem; padding: 0.75rem 1rem; border: 1px solid color-mix(in srgb, currentColor 15%, transparent); border-radius: 0.5rem; color: inherit; text-decoration: none; }
        :where(.hs-download-item:hover) { background: color-mix(in srgb, currentColor 5%, transparent); }
        :where(.hs-download-icon) { flex: none; width: 1.5rem; height: 1.5rem; color: var(--hs-color-primary, currentColor); }
        :where(.hs-download-text) { display: flex; flex-direction: column; min-width: 0; }
        :where(.hs-download-name) { font-weight: 600; overflow-wrap: anywhere; }
        :where(.hs-download-description, .hs-download-meta) { font-size: 0.875em; opacity: 0.75; }
    `,
    restricted: `
        :where(.hs-restricted-fallback) { margin: 1.5rem 0; padding: 1.25rem; border: 1px dashed color-mix(in srgb, currentColor 30%, transparent); border-radius: 0.5rem; }
        :where(.hs-restricted-fallback) > :first-child { margin-top: 0; }
        :where(.hs-restricted-fallback) > :last-child { margin-bottom: 0; }
    `,
    buy: `
        :where(.hs-buy) { margin: 1.5rem 0; }
        :where(.hs-buy-name) { margin: 0 0 0.25rem; font-weight: 600; }
        :where(.hs-buy-price) { margin: 0 0 0.75rem; font-size: 1.25em; font-weight: 600; }
        :where(.hs-buy-actions) { display: flex; flex-wrap: wrap; gap: 0.75rem; margin: 0; }
        :where(.hs-buy-actions button) { border: 0; font: inherit; cursor: pointer; }
        :where(.hs-buy-error) { margin: 0.5rem 0 0; color: var(--hs-color-danger, #dc2626); }
    `,
    pricing: `
        :where(.hs-pricing) { display: grid; gap: 1.5rem; margin: 1.5rem 0; grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr)); align-items: stretch; }
        :where(.hs-pricing-plan) { position: relative; display: flex; flex-direction: column; padding: 1.5rem; border: 1px solid color-mix(in srgb, currentColor 15%, transparent); border-radius: 0.75rem; }
        :where(.hs-pricing-highlight) { border: 2px solid var(--hs-color-primary, currentColor); }
        :where(.hs-pricing-badge) { position: absolute; top: 0; left: 50%; transform: translate(-50%, -50%); margin: 0; padding: 0.2rem 0.75rem; border-radius: 999px; color: var(--hs-button-text, #fff); background: var(--hs-color-primary, #111827); font-size: 0.8em; font-weight: 600; white-space: nowrap; }
        :where(.hs-pricing-name) { margin: 0 0 0.5rem; }
        :where(.hs-pricing-price) { display: flex; align-items: baseline; gap: 0.4rem; margin: 0 0 1rem; }
        :where(.hs-pricing-amount) { font-size: 1.75em; font-weight: 700; }
        :where(.hs-pricing-period) { opacity: 0.75; }
        :where(.hs-pricing-feature) { flex: 1; margin: 0 0 1.25rem; }
        :where(.hs-pricing-feature) > :first-child { margin-top: 0; }
        :where(.hs-pricing-feature ul) { padding-left: 1.25rem; }
        :where(.hs-pricing-feature li) { margin: 0.35rem 0; }
        :where(.hs-pricing-action) { margin: 0; }
        :where(.hs-pricing-action) :is(a, button) { display: block; width: 100%; box-sizing: border-box; text-align: center; border: 0; font: inherit; cursor: pointer; }
    `,
    signin: `
        :where(.hs-signin) { max-width: 26rem; margin: 1.5rem 0; }
        :where(.hs-signin-title) { margin: 0 0 0.75rem; }
        :where(.hs-signin-form) { display: grid; gap: 0.75rem; }
        :where(.hs-signin-field) { display: grid; gap: 0.25rem; }
        :where(.hs-signin-field input) { padding: 0.55rem 0.75rem; border: 1px solid color-mix(in srgb, currentColor 25%, transparent); border-radius: 0.5rem; font: inherit; color: inherit; background: transparent; }
        :where(.hs-signin-form button) { justify-self: start; border: 0; font: inherit; cursor: pointer; }
        :where(.hs-signin-form button[disabled]) { opacity: 0.6; cursor: wait; }
        :where(.hs-signin-error) { margin: 0; color: var(--hs-color-danger, #dc2626); }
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
    `,
    // the images of a gallery enlarged in a dialog - one dialog for every gallery of the page, the arrows go through
    // the images of the gallery that was clicked. without the script the link opens the image
    lightbox: `
        (() => {
            if (window.hsLightbox) return;
            window.hsLightbox = true;
            let dialog = null;
            let list = [];
            let index = 0;
            function show() {
                const link = list[index];
                const image = dialog.querySelector("img");
                image.src = link.href;
                image.alt = link.querySelector("img")?.alt ?? "";
                const caption = dialog.querySelector("p");
                caption.textContent = link.dataset.caption ?? "";
                caption.hidden = !link.dataset.caption;
                dialog.querySelector("[data-previous]").hidden = list.length < 2;
                dialog.querySelector("[data-next]").hidden = list.length < 2;
            }
            function open(link) {
                if (!dialog) {
                    dialog = document.createElement("dialog");
                    dialog.className = "hs-lightbox";
                    dialog.innerHTML = '<img alt=""><p></p><button type="button" data-previous aria-label="&#8592;">&#8592;</button><button type="button" data-next aria-label="&#8594;">&#8594;</button><button type="button" data-close aria-label="&#215;">&#215;</button>';
                    dialog.querySelector("[data-close]").addEventListener("click", () => dialog.close());
                    dialog.querySelector("[data-previous]").addEventListener("click", () => { index = (index - 1 + list.length) % list.length; show(); });
                    dialog.querySelector("[data-next]").addEventListener("click", () => { index = (index + 1) % list.length; show(); });
                    dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
                    dialog.addEventListener("keydown", (event) => {
                        if (event.key === "ArrowLeft") dialog.querySelector("[data-previous]").click();
                        if (event.key === "ArrowRight") dialog.querySelector("[data-next]").click();
                    });
                    document.body.appendChild(dialog);
                }
                list = [...(link.closest(".hs-gallery") ?? document).querySelectorAll("a[data-lightbox]")];
                index = Math.max(list.indexOf(link), 0);
                show();
                dialog.showModal();
            }
            // delegated, so galleries a refresh brings work as well
            document.addEventListener("click", (event) => {
                const link = event.target.closest?.("a[data-lightbox]");
                if (!link || event.metaKey || event.ctrlKey || event.shiftKey) return;
                event.preventDefault();
                open(link);
            });
        })();
    `,
    // a video of a provider is a link until it is clicked - then the player of the provider replaces it
    video: `
        (() => {
            if (window.hsVideo) return;
            window.hsVideo = true;
            document.addEventListener("click", (event) => {
                const link = event.target.closest?.("a[data-video]");
                if (!link || event.metaKey || event.ctrlKey || event.shiftKey) return;
                event.preventDefault();
                const iframe = document.createElement("iframe");
                iframe.src = link.dataset.video;
                iframe.title = link.dataset.videoTitle ?? "";
                iframe.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
                iframe.allowFullscreen = true;
                iframe.referrerPolicy = "strict-origin-when-cross-origin";
                link.replaceWith(iframe);
                iframe.focus();
            });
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

/** the link to the stylesheet of the cards (`getEditorCardStyleLink` of `editor/style`) with its line break */
const editorCardStyleLinkPattern = /<link\b[^>]*\bdata-core-type="editor-card"[^>]*>(\r?\n)?/;

/**
 * a rendered page without the link to the stylesheet of the cards if it shows no card
 */
export function removeUnusedEditorCardStyle(html: string): string {
    const prefix = getEditorClassPrefix();
    if (!prefix || html.includes(`class="${prefix}`)) {
        return html;
    }
    return html.replace(editorCardStyleLinkPattern, "");
}

/** a field of a card of hubsome - `entry` a field of the entries of the list `code` */
function cardField(type: string, code: string, entry?: string): EditorCardField | undefined {
    const field = cardNative.find(item => item.type === type)?.field?.find(item => item.code === code);
    return entry ? field?.field?.find(item => item.code === entry) : field;
}

/** a value of a field of text, trimmed - "" for anything else */
function toText(value: unknown): string {
    return typeof value === "string" ? value.trim() : "";
}

/** a uuid of an item, null for anything else - it ends up in the query of a template */
function toUuid(value: unknown): string | null {
    return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value.trim()) ? value.trim().toLowerCase() : null;
}

/**
 * the player of a video address: youtube (played from youtube-nocookie.com) or vimeo (with do not track), or a file
 * of its own (mp4, webm, ogg, mov) - null for an address that is none of them
 */
export function parseVideoUrl(url: string): { provider: "youtube" | "vimeo"; embed: string; label: string } | { provider: "file" } | null {
    let parsed: URL;
    try {
        parsed = new URL(url, "https://localhost");
    } catch {
        return null;
    }
    const host = parsed.hostname.replace(/^(www\.|m\.)/, "");
    if (/\.(mp4|webm|ogv|ogg|mov|m4v)$/i.test(parsed.pathname)) {
        return { provider: "file" };
    }
    let id: string | null = null;
    if (host === "youtu.be") {
        id = parsed.pathname.slice(1).split("/")[0] ?? null;
    } else if (host === "youtube.com" || host === "youtube-nocookie.com") {
        id = parsed.searchParams.get("v") ?? parsed.pathname.match(/^\/(?:embed|shorts|live)\/([^/?#]+)/)?.[1] ?? null;
    }
    if (id && /^[\w-]{6,20}$/.test(id)) {
        return { provider: "youtube", embed: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`, label: "YouTube" };
    }
    if (host === "vimeo.com" || host === "player.vimeo.com") {
        const vimeo = parsed.pathname.match(/(?:^|\/)(\d{6,12})(?:\/([0-9a-f]{6,20}))?(?:$|[/?#])/);
        if (vimeo) {
            const hash = vimeo[2] ? `&h=${vimeo[2]}` : (parsed.searchParams.get("h") ? `&h=${encodeURIComponent(parsed.searchParams.get("h")!)}` : "");
            return { provider: "vimeo", embed: `https://player.vimeo.com/video/${vimeo[1]}?autoplay=1&dnt=1${hash}`, label: "Vimeo" };
        }
    }
    return null;
}

/** the slug of a heading for its id - letters, digits and -, without accents */
function slugifyHeading(text: string): string {
    const slug = text
        .toLowerCase()
        .replace(/ß/g, "ss")
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/&[a-z#0-9]+;/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
    return slug || "section";
}

/**
 * fills the tables of contents of the html of a content (see the card "toc"): every heading from h2 to the level of
 * the table gets an id (one it has is kept), and the table the links to them. a table without headings is left out
 */
export function fillEditorToc(html: string): string {
    if (!html.includes(tocMarker)) {
        return html;
    }
    const used = new Set<string>();
    for (const match of html.matchAll(/\sid="([^"]+)"/g)) {
        used.add(match[1]!);
    }
    const heading: { level: number; id: string; text: string }[] = [];
    const withId = html.replace(/<h([2-4])((?:\s[^>]*)?)>([\s\S]*?)<\/h\1>/gi, (whole, level: string, attribute: string, inner: string) => {
        const text = inner.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
        // a heading of a template (e.g. the name of an embedded item) is known on the page only
        if (!text || text.includes("{{")) {
            return whole;
        }
        const existing = attribute.match(/\sid="([^"]+)"/)?.[1];
        if (existing) {
            heading.push({ level: Number(level), id: existing, text });
            return whole;
        }
        const base = slugifyHeading(text);
        let id = base;
        for (let index = 2; used.has(id); index++) {
            id = `${base}-${index}`;
        }
        used.add(id);
        heading.push({ level: Number(level), id, text });
        return `<h${level}${attribute} id="${id}">${inner}</h${level}>`;
    });
    // the headings within the content of a card "members only" get their id, but are not listed for everyone
    const visible = new Set([...stripEditorRestricted(withId).matchAll(/<h[2-4]\s[^>]*\bid="([^"]+)"/gi)].map(match => match[1]));
    return withId.replace(new RegExp(`<nav class="([^"]*)" ${tocAttribute}="(\\d)">([\\s\\S]*?)${tocMarker}</nav>`, "g"), (_whole, className: string, depth: string, title: string) => {
        const entry = heading.filter(item => item.level <= Number(depth) && visible.has(item.id));
        if (entry.length === 0) {
            return "";
        }
        const prefix = className.replace(/toc$/, "");
        const list = entry.map(item => `<li class="${prefix}toc-level-${item.level}"><a href="#${item.id}">${item.text}</a></li>`).join("");
        return `<nav class="${className}">${title}<ol>${list}</ol></nav>`;
    });
}

/** the template without the content of the cards "members only" - for the search of the website */
export function stripEditorRestricted(template: string): string {
    if (!template.includes(restrictedOpen)) {
        return template;
    }
    let result = "";
    let position = 0;
    // nested cards "members only" - the outer one ends with the last of its marks
    let depth = 0;
    const mark = /\{\{!-- (\/?)hubsome:restricted --\}\}/g;
    for (const match of template.matchAll(mark)) {
        if (match[1] !== "/") {
            if (depth === 0) {
                result += template.slice(position, match.index);
            }
            depth++;
        } else if (depth > 0) {
            depth--;
            if (depth === 0) {
                position = match.index + match[0].length;
            }
        }
    }
    // a mark that is never closed hides the rest
    return depth > 0 ? result : result + template.slice(position);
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
    const { createMediaUrlPath, getMediaSizeName, parseMediaName } = await import("../file/utility.js");
    const { get } = await import("../core/cache/core.js");
    const sizeAll = getMediaSizeName(get("setting"));
    const original = cacheMedia.get(pathMatch[1]!);
    if (!original) {
        return null;
    }
    const prefix = src.slice(0, src.length - pathMatch[1]!.length);
    const root = parseMediaName(original.name, sizeAll).name;
    const version = [...cacheMedia.values()]
        .filter(item => (
            item.path === original.path &&
            item.extension === "webp" &&
            item.config?.width &&
            parseMediaName(item.name, sizeAll).name === root &&
            parseMediaName(item.name, sizeAll).size
        ))
        .sort((a, b) => (a.config!.width! - b.config!.width!));
    if (version.length === 0) {
        return null;
    }
    return version.map(item => `${prefix}${createMediaUrlPath(item)} ${item.config!.width}w`).join(", ");
}
