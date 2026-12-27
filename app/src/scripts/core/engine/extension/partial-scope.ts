import { transform, type Selector, type SelectorComponent } from "lightningcss";

/**
 * the css of a partial made in the backend applies to the partial only: the outermost elements of its html name the
 * partial (`data-partial-scope`), and each selector of its css selects only these elements and what is within them. no
 * element is put around the partial, as that would change what the styles of the theme select (`.grid > .card`) and is
 * not possible everywhere (`<tr>`). no `@scope`: a selector in it does not select the outermost elements themselves
 */

/** the names of the partials an element is an outermost one of, separated by spaces - the client runtime reads it as well */
const scopeAttribute = "data-partial-scope";

/** elements without an end tag */
const voidElement = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);

/** elements whose content is text, also where it looks like a tag */
const textElement = new Set(["script", "style", "textarea", "title"]);

/** elements whose end tag may be left out - the next one of the same name ends them */
const optionalEndElement = new Set(["dd", "dt", "li", "option", "p", "td", "th", "tr"]);

/** a comment, or a tag: whether it is an end tag, its name and its attributes */
const tagPattern = /<!--[\s\S]*?-->|<(\/?)([a-z][^\s/>]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/gi;

/** the attribute in the attributes of a tag made by `withPartialScope` - always the first one */
const scopePattern = new RegExp(`^ ${scopeAttribute}="([^"]*)"`);

/**
 * the name of a partial as a value of the attribute - nothing that ends it, in html and in css
 */
function toScopeName(name: string): string {
    return name.replace(/[^\w/-]/g, "_");
}

/**
 * the rendered html of a partial with its name at its outermost elements - beside the name of a partial within it that
 * begins with the same element
 */
export function withPartialScope(name: string, html: string): string {
    const scope = toScopeName(name);
    const open: string[] = [];
    let result = "";
    let position = 0;
    tagPattern.lastIndex = 0;
    for (let match = tagPattern.exec(html); match; match = tagPattern.exec(html)) {
        const [tag, end, tagName, attribute = ""] = match;
        if (!tagName) {
            continue;
        }
        const element = tagName.toLowerCase();
        if (end) {
            const index = open.lastIndexOf(element);
            if (index !== -1) {
                open.length = index;
            }
            continue;
        }
        if (optionalEndElement.has(element) && open.at(-1) === element) {
            open.pop();
        }
        if (open.length === 0 && element !== "script" && element !== "style") {
            const known = scopePattern.exec(attribute);
            const names = known ? known[1]!.split(" ") : [];
            if (!names.includes(scope)) {
                const start = match.index + 1 + tagName.length;
                result += `${html.slice(position, start)} ${scopeAttribute}="${[...names, scope].join(" ")}"`;
                position = start + (known?.[0].length ?? 0);
            }
        }
        if (textElement.has(element)) {
            const rest = html.slice(tagPattern.lastIndex).search(new RegExp(`</${element}[\\s/>]`, "i"));
            if (rest === -1) {
                break;
            }
            tagPattern.lastIndex += rest;
            continue;
        }
        const isForeign = element === "svg" || element === "math" || open.includes("svg") || open.includes("math");
        if (!voidElement.has(element) && !(isForeign && tag.endsWith("/>"))) {
            open.push(element);
        }
    }
    return result + html.slice(position);
}

/**
 * the css of a partial for its elements only: what a selector selects is limited with `:where()`, which leaves its
 * weight as it is - so `.dark .box` still finds a class around the partial. `:scope` are the outermost elements.
 * `@keyframes`, `@font-face`, `@property` and `@import` hold for the whole page. css that can not be parsed is left out
 * rather than applied to the page
 */
export function toPartialScopeStyle(name: string, css: string): string {
    const element: SelectorComponent = {
        type: "attribute",
        name: scopeAttribute,
        operation: { operator: "includes", value: toScopeName(name), caseSensitivity: "case-sensitive" }
    };
    const within: SelectorComponent = {
        type: "pseudo-class",
        kind: "where",
        selectors: [[element], [element, { type: "combinator", value: "descendant" }, { type: "universal" }]]
    };
    // in a scope of its own `:scope` is the one of that
    const isScoped = /@scope\b/i.test(css);
    const isElement = (item: SelectorComponent) => item.type === "attribute" && item.name === scopeAttribute;
    function toScoped(selector: Selector): Selector | void {
        // the ones added here are visited as well
        if (selector.some(isElement)) {
            return;
        }
        const result = selector.map(item => !isScoped && item.type === "pseudo-class" && item.kind === "scope" ? element : item);
        // a pseudo-element is the end of a selector
        const last = result.findLastIndex(item => item.type === "combinator" && item.value !== "pseudo-element");
        const pseudo = result.findIndex((item, index) => index > last && (item.type === "pseudo-element" || item.type === "combinator"));
        result.splice(pseudo === -1 ? result.length : pseudo, 0, within);
        return result;
    }
    try {
        return transform({
            code: Buffer.from(css),
            filename: "partial.css",
            minify: true,
            errorRecovery: true,
            visitor: { Selector: toScoped }
        }).code.toString();
    } catch (error) {
        console.warn(`the css of the partial ${name} can not be parsed`, error);
        return "";
    }
}
