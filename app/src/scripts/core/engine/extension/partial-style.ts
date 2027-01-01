import type { TemplateDelegate } from "handlebars";
import type { EngineExtension, RenderData } from "../engine.js";

import Handlebars from "handlebars";

import { toPartialScopeStyle, withPartialScope } from "./partial-scope.js";

/**
 * the css of the partials of a page: each render that shows a partial notes its css once, however often it is included -
 * also within another partial or a block that is shown. the page gets the css of these partials only, in its head. a
 * partial an async block shows once the page is rendered brings its css along, the client runtime moves it into the head
 *
 * the css of a partial registered at runtime (made in the backend) applies to the partial only (see `partial-scope`),
 * the one of a file of the theme to the whole page
 *
 * the css of the view itself (the file beside it) comes after the one of the partials, so a view may change them
 */

type RenderStyle = {
    /** the css of the partials rendered so far, by their name */
    css: Map<string, string>;
    /** whether the page is rendered - what an async block renders from then on brings its css along */
    delivered: boolean;
};

/** by the render, which an async block keeps as well */
const styles = new WeakMap<RenderData["engine"], RenderStyle>();

function getStyle(engine: RenderData["engine"]): RenderStyle {
    let style = styles.get(engine);
    if (!style) {
        style = { css: new Map(), delivered: false };
        styles.set(engine, style);
    }
    return style;
}

/**
 * the css of a partial as a style element - named, so the client runtime keeps one of each
 */
function toElement(name: string, css: string): string {
    return `<style data-core-type="partial" data-partial="${Handlebars.escapeExpression(name)}">${css}</style>`;
}

/**
 * a partial that notes its css where it is shown
 */
function withStyle(source: TemplateDelegate, { name, css, origin }: Parameters<NonNullable<EngineExtension["partial"]>>[1]): TemplateDelegate {
    const scoped = origin === "runtime";
    const own = css?.trim() && scoped ? toPartialScopeStyle(name, css) : css;
    if (!own?.trim()) {
        return source;
    }
    return (context, options) => {
        const engine = (options as { data?: Partial<RenderData> } | undefined)?.data?.engine;
        const style = engine ? getStyle(engine) : null;
        const isFirst = style !== null && !style.css.has(name);
        // before the partials within it, whose css comes after
        if (isFirst) {
            style.css.set(name, own);
        }
        const html = source(context, options);
        // only a page has the css
        const rendered = scoped && engine?.document ? withPartialScope(name, html) : html;
        return isFirst && style.delivered ? toElement(name, own) + rendered : rendered;
    };
}

/**
 * the page with the css of the partials it shows and of its view in its head - before the css of the page itself, which
 * may change it.
 * in front of html that is no document
 */
function withPartialStyle(html: string, { engine }: RenderData): string {
    const style = getStyle(engine);
    style.delivered = true;
    const elements = Array.from(style.css, ([name, css]) => toElement(name, css));
    if (engine.css?.trim()) {
        elements.push(`<style data-core-type="view">${engine.css}</style>`);
    }
    if (elements.length === 0) {
        return html;
    }
    const element = elements.join("\r\n");
    const end = html.search(/<\/head>|<body[\s>]/i);
    const page = html.indexOf('<style data-core-type="inject">');
    const position = page !== -1 && page < end ? page : Math.max(end, 0);
    return `${html.slice(0, position)}${element}\r\n${html.slice(position)}`;
}

export const partialStyleExtension: EngineExtension = {
    partial: withStyle,
    document: withPartialStyle
};
