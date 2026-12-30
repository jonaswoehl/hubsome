/**
 * the terms of a text the dictionary indexes and their replacement when a record is localized (scripts/locale/term.ts).
 * run with `npm test` after a build (`node --test` on the compiled files)
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import type { Locale } from "@src/types/index.js";

import {
    escapeTranslation,
    extractTerms,
    getTranslationOfProperty,
    isHtmlProperty,
    normalizeTerm,
    replaceTerms,
    segment,
    takeExisting
} from "../scripts/locale/term.js";

function row(data: Partial<Locale> & { en: string; de?: string | null }): Locale {
    return {
        id: 1,
        uuid: "0f8fad5b-d9cb-469f-a165-70867728950e",
        resource: "page",
        resource_uuid: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
        resource_property: "html",
        updated_at: null,
        updated_by: "",
        _resource: "locale",
        ...data
    } as unknown as Locale;
}

function translate(source: string, rows: Locale[], property = "html"): string {
    return replaceTerms(source, getTranslationOfProperty(rows, property, "en", "de"), { html: isHtmlProperty(property) });
}

/** the html card of the page "building themes" of hubsome.dev, shortened - where a code block gave the term "and " */
const pageThemes = `<h2>{{localize "Helpers"}}</h2>
        <p>{{localize "Text and translation, media and assets, lists and lookups."}}</p>
{{{{raw}}}}<pre class="code" data-language="text"><code>views/partials/**      partials, used as {{> name}}
assets/**              served at /assets/**, used through {{asset}} and {{svg}}</code></pre>{{{{/raw}}}}`;

/** the html card of the page "developers" of hubsome.dev, shortened - where a code block gave the term "&lt;form " */
const pageDevelopers = `<p>{{localize "Markup binds an event to a named listener."}}</p>
{{{{raw}}}}<pre class="code" data-language="hbs"><code>&lt;form {{on "submit" "contact/send" target=":is(input, textarea)[name]"}}&gt;
    &lt;input name="email"&gt;
&lt;/form&gt;</code></pre>{{{{/raw}}}}
    </div>`;

describe("the terms of a text", () => {
    it("are the text between the tags, trimmed and with collapsed whitespace", () => {
        assert.deepEqual(
            extractTerms("<p>Hello <strong>world</strong>,\n    how are\n    you?</p>"),
            ["Hello", "world", ", how are you?"]
        );
    });

    it("are the whole text of a field without markup", () => {
        assert.deepEqual(extractTerms("Rock & Roll"), ["Rock & Roll"]);
        assert.deepEqual(extractTerms("  Building themes  "), ["Building themes"]);
        assert.deepEqual(extractTerms("I <3 it"), ["I <3 it"]);
    });

    it("are each listed once", () => {
        assert.deepEqual(extractTerms("<p>Read more</p><p>Read more</p>"), ["Read more"]);
    });

    it("leave out segments without a letter", () => {
        assert.deepEqual(extractTerms("<p> · </p><p>2026</p><p>&nbsp;&rarr;</p><p>→</p>"), []);
        assert.deepEqual(extractTerms("<p>Über uns</p>"), ["Über uns"]);
    });

    it("leave out handlebars expressions, also those over several lines and with a > in them", () => {
        assert.deepEqual(extractTerms(`<p>{{localize "Text and translation"}}</p>`), []);
        assert.deepEqual(extractTerms(`{{> site/hero\n    title=(localize "A title")\n    lead=(localize "A lead")}}`), []);
        assert.deepEqual(extractTerms(`<p>{{#if (gt count 1)}}Many{{else}}One{{/if}}</p>`), ["Many", "One"]);
        assert.deepEqual(extractTerms(`<p>{{{excerpt_html}}} and more</p>`), ["and more"]);
        assert.deepEqual(extractTerms(`{{!-- a comment with }} in it --}}<p>Text</p>`), ["Text"]);
    });

    it("leave out raw blocks of handlebars, code, pre, script, style and comments", () => {
        assert.deepEqual(extractTerms(`{{{{raw}}}}<p>{{asset}} and {{svg}}</p>{{{{/raw}}}}<p>Text</p>`), ["Text"]);
        assert.deepEqual(extractTerms(`<p>Run <code>npm install</code> first</p>`), ["Run", "first"]);
        assert.deepEqual(extractTerms(`<pre class="code"><code>const a = b and c;</code></pre>`), []);
        assert.deepEqual(extractTerms(`<script>const text = "and";</script><style>a::after { content: "and"; }</style>`), []);
        assert.deepEqual(extractTerms(`<!-- a note --><p>Text</p>`), ["Text"]);
        assert.deepEqual(extractTerms(`<svg viewBox="0 0 1 1"><text>Label</text></svg>`), []);
    });

    it("are the attributes that hold text for people as well", () => {
        assert.deepEqual(
            extractTerms(`<img src="/a.webp" alt="A team at work"><input placeholder='Your name' ARIA-LABEL="Name"><iframe title="A video"></iframe>`),
            ["A team at work", "Your name", "Name", "A video"]
        );
        assert.deepEqual(extractTerms(`<img alt=""><img alt="2026"><img alt>`), []);
    });

    it("leave out every other attribute, and one with a handlebars expression in it", () => {
        assert.deepEqual(extractTerms(`<a class="button" href="/about" data-title="Not shown" value="Value">Home</a>`), ["Home"]);
        assert.deepEqual(extractTerms(`<img alt="{{localize "A title"}}"><img alt="Photo of {{name}}">`), []);
        assert.deepEqual(extractTerms(`<div {{on "click" "a/b" title="Not an attribute"}}></div>`), []);
        assert.deepEqual(extractTerms(`<img {{#if alt}}alt="A picture"{{/if}}>`), ["A picture"]);
        assert.deepEqual(extractTerms(`<svg aria-label="Icon"><title>Icon</title></svg><!-- <img alt="Old"> -->`), []);
        assert.deepEqual(extractTerms(`{{{{raw}}}}<img alt="An example">{{{{/raw}}}}`), []);
    });

    it("keep the text of attributes with a > in them whole", () => {
        assert.deepEqual(extractTerms(`<div {{on "input" target=":is(a > b)"}} title="a > b">Text</div>`), ["a > b", "Text"]);
        assert.deepEqual(extractTerms(`<a href="/" data-x='1 > 0'>Home</a>`), ["Home"]);
    });

    it("of the pages of hubsome.dev hold no code - neither \"and\" nor \"&lt;form\"", () => {
        assert.deepEqual(extractTerms(pageThemes), []);
        assert.deepEqual(extractTerms(pageDevelopers), []);
    });

    it("are cut by the same segments as they are replaced - joined again the segments are the text", () => {
        for (const source of [pageThemes, pageDevelopers, "<p>Hello <b>world</b></p>", `<img class="a" alt = "A > b" {{on "x"}} title='c'/>Text`, "plain", ""]) {
            assert.equal(segment(source).map(item => item.value).join(""), source);
        }
    });

    it("are normalized like the rows of the dictionary", () => {
        assert.equal(normalizeTerm("  and \n "), "and");
        assert.equal(normalizeTerm("&lt;form "), "&lt;form");
        assert.equal(normalizeTerm("&nbsp;&rarr; 2026"), null);
        assert.equal(normalizeTerm(null), null);
    });
});

describe("the replacement of the terms", () => {
    it("replaces a segment that is the term - keeping the whitespace around it", () => {
        assert.equal(
            translate("<p>\n    Hello\n</p><p>world</p>", [row({ en: "Hello", de: "Hallo" }), row({ en: "world", de: "Welt" })]),
            "<p>\n    Hallo\n</p><p>Welt</p>"
        );
    });

    it("never replaces a part of a segment, of an attribute or of a handlebars expression", () => {
        const rows = [row({ en: "and ", de: "und" })];
        const source = `<p title="this and that">{{localize "Text and translation"}}</p><p>Black and white</p>`;
        assert.equal(translate(source, rows), source);
    });

    it("replaces the whole value of an attribute that holds text for people, and no other one", () => {
        const rows = [row({ en: "Contact", de: "Kontakt" })];
        assert.equal(
            translate(`<a class="Contact" title="Contact" data-title="Contact"><img alt='Contact'>Contact</a>`, rows),
            `<a class="Contact" title="Kontakt" data-title="Contact"><img alt='Kontakt'>Kontakt</a>`
        );
    });

    it("leaves the code of the pages of hubsome.dev as it is, even with the rows of the earlier extraction", () => {
        const rows = [
            row({ en: "and ", de: "und" }),
            row({ en: "&lt;form ", de: "<form " })
        ];
        assert.equal(translate(pageThemes, rows), pageThemes);
        assert.equal(translate(pageDevelopers, rows), pageDevelopers);
    });

    it("finds the segment of a row written with its whitespace or the indentation stripped", () => {
        assert.equal(translate("<p>Hello </p>", [row({ en: "Hello ", de: "Hallo " })]), "<p>Hallo </p>");
        assert.equal(
            translate("<p>first line\n        second line</p>", [row({ en: "first line\nsecond line", de: "erste Zeile, zweite Zeile" })]),
            "<p>erste Zeile, zweite Zeile</p>"
        );
    });

    it("translates a field without markup as a whole, and not a part of it", () => {
        assert.equal(translate("Shirt", [row({ en: "Shirt", de: "Hemd", resource_property: "name" })], "name"), "Hemd");
        assert.equal(translate("Shirt red", [row({ en: "Shirt", de: "Hemd", resource_property: "name" })], "name"), "Shirt red");
    });

    it("leaves a term without a translation as it is", () => {
        assert.equal(translate("<p>Hello</p>", [row({ en: "Hello", de: null })]), "<p>Hello</p>");
        assert.equal(translate("<p>Hello</p>", [row({ en: "Hello", de: "  " })]), "<p>Hello</p>");
    });

    it("takes only the rows of the property, and a row bound to it over one bound to none", () => {
        const rows = [
            row({ en: "Title", de: "Titel (allgemein)", resource_property: null as unknown as string }),
            row({ en: "Title", de: "Titel", resource_property: "title" }),
            row({ en: "Title", de: "Überschrift", resource_property: "html" })
        ];
        assert.equal(translate("Title", rows, "title"), "Titel");
        assert.equal(translate("Title", rows, "meta_title"), "Titel (allgemein)");
        assert.equal(translate("<h1>Title</h1>", rows, "html"), "<h1>Überschrift</h1>");
    });
});

describe("the rows of a record kept by the index", () => {
    it("are found by their normalized term and property, and taken out of the rows to clean up", () => {
        const existing = new Set([row({ en: "Hello " }), row({ en: "Hello", resource_property: "title" })]);
        assert.equal(takeExisting(existing, "html", "Hello", "en"), true);
        assert.equal(existing.size, 1);
        assert.equal(takeExisting(existing, "html", "Hello", "en"), false);
    });

    it("keep the row with the most translations of the same term", () => {
        const empty = row({ en: "Hello", de: null });
        const translated = row({ en: "Hello ", de: "Hallo" });
        const existing = new Set([empty, translated]);
        assert.equal(takeExisting(existing, "html", "Hello", "en"), true);
        assert.deepEqual([...existing], [empty]);
    });
});

describe("a translation put into html", () => {
    it("is only escaped in the html of a record, not in a property of plain text", () => {
        assert.equal(isHtmlProperty("html"), true);
        assert.equal(isHtmlProperty("description_html"), true);
        assert.equal(isHtmlProperty("title"), false);
        assert.equal(isHtmlProperty("name"), false);
    });

    it("brings no markup of its own - the \"<form\" of the page developers of hubsome.dev stays text", () => {
        assert.equal(
            translate("<p>Form </p><p>end</p>", [row({ en: "Form ", de: "<form " })]),
            "<p>&lt;form </p><p>end</p>"
        );
        assert.equal(
            translate("<p>Bold</p>", [row({ en: "Bold", de: "<b onclick=\"alert(1)\">Fett</b>" })]),
            "<p>&lt;b onclick=\"alert(1)\"&gt;Fett&lt;/b&gt;</p>"
        );
    });

    it("can not end the attribute it is put into", () => {
        const rows = [row({ en: "Photo", de: `"x" onerror="alert(1)" 'y' & <b>` })];
        const escaped = "&quot;x&quot; onerror=&quot;alert(1)&quot; &#39;y&#39; &amp; &lt;b&gt;";
        assert.equal(translate(`<img alt="Photo">`, rows), `<img alt="${escaped}">`);
        assert.equal(translate(`<img alt='Photo'>`, rows), `<img alt='${escaped}'>`);
        assert.equal(translate(`<img alt="Photo">`, [row({ en: "Photo", de: "{{> secret}}" })]), `<img alt="Photo">`);
    });

    it("keeps its entities and escapes a lone &", () => {
        assert.equal(escapeTranslation("Tom & Jerry"), "Tom &amp; Jerry");
        assert.equal(escapeTranslation("Tom &amp; Jerry&nbsp;&#8594; &#x2192;"), "Tom &amp; Jerry&nbsp;&#8594; &#x2192;");
        assert.equal(escapeTranslation("a &lt; b"), "a &lt; b");
        assert.equal(translate("<p>Tom &amp; Jerry</p>", [row({ en: "Tom &amp; Jerry", de: "Tom & Jerry" })]), "<p>Tom &amp; Jerry</p>");
    });

    it("with a handlebars expression is left out - the html of a record is rendered as a template", () => {
        assert.equal(escapeTranslation("Hallo {{member.name}}"), null);
        assert.equal(translate("<p>Hello</p>", [row({ en: "Hello", de: "Hallo {{> secret}}" })]), "<p>Hello</p>");
    });

    it("of a property of plain text stays as it is - the view escapes it", () => {
        const rows = [row({ en: "Tom and Jerry", de: "Tom & Jerry <3", resource_property: "title" })];
        assert.equal(translate("Tom and Jerry", rows, "title"), "Tom & Jerry <3");
    });
});
