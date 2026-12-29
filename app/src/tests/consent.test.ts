/**
 * the cookie banner hubsome generates (see theme/consent.ts) and what its buttons save (theme/listener/cookie/consent.ts).
 * run with `npm test` after a build (`node --test` on the compiled files)
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import type { Cookie, ListenerTarget } from "@src/types/index.js";

// the core first, as the engine that renders the banner is part of its circular imports
import "../scripts/core/index.js";
import {
    consentCheckboxName,
    getChosenCookie,
    getConsentBannerSeed,
    isConsentBannerActive,
    isPrivacyUrl,
    localizeConsentBannerText,
    renderConsentBanner,
    type ConsentBannerCookie,
    type ConsentBannerRenderInput
} from "../scripts/theme/consent-banner.js";

function cookie(data: Partial<ConsentBannerCookie> & Pick<Cookie, "uuid" | "type">): ConsentBannerCookie {
    return {
        code: data.uuid,
        name: data.uuid,
        description_html: null,
        necessary: false,
        ...data
    };
}

/** the cookies offered - the essential one cannot be declined */
const cookieAll: ConsentBannerCookie[] = [
    cookie({ uuid: "session", type: "essential", necessary: true }),
    cookie({ uuid: "stats", type: "performance", name: "Statistics <b>" }),
    cookie({ uuid: "ads", type: "marketing", description_html: "<p>For ads</p>" })
];
const cookieOffered = cookieAll.map(item => item.uuid);

function input(data: Partial<ConsentBannerRenderInput> = {}): ConsentBannerRenderInput {
    return {
        cookie: cookieAll,
        consent: ["session"],
        submit: false,
        text: localizeConsentBannerText(getConsentBannerSeed(), "en", term => term, null),
        privacy_url: null,
        position: "bottom",
        styles: true,
        binding: { all: 'data-listener-uuid="a"', necessary: 'data-listener-uuid="n"', selection: 'data-listener-uuid="s"' },
        ...data
    };
}

function target(uuid: string, checked: boolean): ListenerTarget {
    return { attributes: { name: consentCheckboxName, value: uuid }, tag: "input", type: "checkbox", value: checked };
}

describe("cookie banner - whether it is generated", function () {
    it("follows the theme while the settings say so - off unless the config.json asks for it", function () {
        assert.equal(isConsentBannerActive({ banner: "theme" }, null), false);
        assert.equal(isConsentBannerActive({ banner: "theme" }, { banner: false }), false);
        assert.equal(isConsentBannerActive({ banner: "theme" }, { banner: true }), true);
        assert.equal(isConsentBannerActive(null, { banner: true }), true);
    });

    it("the settings win over the theme", function () {
        assert.equal(isConsentBannerActive({ banner: "on" }, { banner: false }), true);
        assert.equal(isConsentBannerActive({ banner: "off" }, { banner: true }), false);
    });
});

describe("cookie banner - texts", function () {
    /** what the dictionary hands back: the term, and what it was asked to translate it into */
    function record() {
        const call: { term: string; translation: Record<string, string> }[] = [];
        const translate = (term: string, translation: Record<string, string>) => {
            call.push({ term, translation });
            return term;
        };
        return { call, translate };
    }

    it("hubsome brings every text in german and english", function () {
        const seed = getConsentBannerSeed();
        for (const language of ["de", "en"]) {
            const text = seed[language]!;
            for (const key of ["title", "description", "accept_all", "necessary_only", "save", "settings", "privacy", "required"] as const) {
                assert.ok(text[key], `${language}.${key}`);
            }
            for (const type of ["essential", "functional", "performance", "marketing"] as const) {
                assert.ok(text.type[type], `${language}.type.${type}`);
            }
        }
    });

    it("the term is the text in the default language of the website, the other languages are its translations", function () {
        const { call, translate } = record();
        const text = localizeConsentBannerText(getConsentBannerSeed(), "de", translate, null);
        assert.equal(text.accept_all, "Alle akzeptieren");
        assert.deepEqual(call.find(item => item.term === "Alle akzeptieren")?.translation, { en: "Accept all" });
        assert.equal(localizeConsentBannerText(getConsentBannerSeed(), "de-AT", translate, null).save, "Auswahl speichern");
    });

    it("a website in a language hubsome brings no text for starts from english", function () {
        const { call, translate } = record();
        const text = localizeConsentBannerText(getConsentBannerSeed(), "fr", translate, null);
        assert.equal(text.accept_all, "Accept all");
        assert.deepEqual(call.find(item => item.term === "Accept all")?.translation, { de: "Alle akzeptieren" });
    });

    it("the heading and the text of the settings are terms of their own, the dictionary translates them", function () {
        const { call, translate } = record();
        const text = localizeConsentBannerText(getConsentBannerSeed(), "de", translate, { title: "Eigener Titel", description: null });
        assert.equal(text.title, "Eigener Titel");
        assert.deepEqual(call.find(item => item.term === "Eigener Titel")?.translation, {});
        assert.equal(text.description, getConsentBannerSeed().de!.description);
    });

    it("shows what the dictionary answers", function () {
        const text = localizeConsentBannerText(getConsentBannerSeed(), "de", (term, translation) => translation.en ?? term, null);
        assert.equal(text.accept_all, "Accept all");
        assert.equal(text.type.marketing, "Marketing");
    });
});

describe("cookie banner - markup", function () {
    it("lists the active cookies by type, a necessary one checked and disabled", async function () {
        const html = await renderConsentBanner(input());
        assert.match(html, /data-cookie-type="essential"/);
        assert.match(html, /data-cookie-type="performance"/);
        assert.match(html, /data-cookie-type="marketing"/);
        assert.doesNotMatch(html, /data-cookie-type="functional"/, "a type without cookies is left out");
        assert.match(html, /role="switch" class="hubsome-consent__toggle"[^>]*value="session" checked disabled/);
        assert.match(html, /value="stats">/);
        assert.ok(html.indexOf('data-cookie-type="essential"') < html.indexOf('data-cookie-type="marketing"'));
    });

    it("checks the cookies consented to, escapes the names and keeps the description of the editor", async function () {
        const html = await renderConsentBanner(input({ consent: ["session", "ads"], submit: true }));
        assert.match(html, /value="ads" checked>/);
        assert.match(html, /Statistics &lt;b&gt;/);
        assert.match(html, /<p>For ads<\/p>/);
    });

    it("is shown until the visitor chose and hidden after", async function () {
        assert.doesNotMatch(await renderConsentBanner(input()), /id="hubsome-consent"[^>]*hidden/);
        assert.match(await renderConsentBanner(input({ submit: true })), /id="hubsome-consent"[^>]*hidden/);
    });

    it("binds each button to the listener", async function () {
        const html = await renderConsentBanner(input());
        assert.match(html, /data-consent-mode="all" data-listener-uuid="a"/);
        assert.match(html, /data-consent-mode="necessary" data-listener-uuid="n"/);
        assert.match(html, /data-consent-mode="selection" data-listener-uuid="s"/);
    });

    it("links the privacy policy, writes its styles and its position only as asked", async function () {
        const html = await renderConsentBanner(input({ privacy_url: "/privacy?a=1&b=2", styles: false, position: "center" }));
        assert.match(html, /href="\/privacy\?a&#x3D;1&amp;b&#x3D;2"/);
        assert.match(html, /hubsome-consent--center/);
        assert.doesNotMatch(html, /<style/);
        assert.match(await renderConsentBanner(input()), /<style data-core-type="consent">/);
    });

    it("brings no script - the runtime opens it again", async function () {
        assert.doesNotMatch(await renderConsentBanner(input()), /<script/);
    });
});

describe("cookie banner - what a choice consents to", function () {
    it("all: every cookie offered", function () {
        assert.deepEqual(getChosenCookie("all", null, cookieOffered), ["session", "stats", "ads"]);
    });

    it("necessary: none - the hook adds the necessary ones", function () {
        assert.deepEqual(getChosenCookie("necessary", [target("ads", true)], cookieOffered), []);
    });

    it("selection: the checked checkboxes, also those of a theme with data-cookie-uuid", function () {
        const own: ListenerTarget = { attributes: { "data-cookie-uuid": "stats" }, tag: "input", type: "checkbox", value: true };
        assert.deepEqual(
            getChosenCookie("selection", [target("session", true), target("ads", false), own, target("", true)], cookieOffered),
            ["session", "stats"]
        );
    });
});

describe("cookie banner - settings", function () {
    it("links a page of the website or an address with http(s) only", function () {
        assert.equal(isPrivacyUrl("/privacy"), true);
        assert.equal(isPrivacyUrl("https://example.com/privacy"), true);
        assert.equal(isPrivacyUrl("//example.com"), false);
        assert.equal(isPrivacyUrl("javascript:alert(1)"), false);
        assert.equal(isPrivacyUrl("privacy"), false);
    });
});
