/**
 * the languages a browser asks for (`Accept-Language`) - see locale/accept-language.ts.
 * run with `npm test` after a build (`node --test` on the compiled files)
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { getAcceptedLocale, parseAcceptLanguage } from "../scripts/locale/accept-language.js";

function supported(...locale: string[]) {
    return (value: string): boolean => locale.includes(value);
}

describe("parseAcceptLanguage", function () {
    it("reads languages, their locale and their quality", function () {
        assert.deepEqual(parseAcceptLanguage("de-AT,en;q=0.8"), [
            { language: "de-AT", locale: "de", quality: 1 },
            { language: "en", locale: "en", quality: 0.8 }
        ]);
    });

    it("orders by quality, then as they came", function () {
        const result = parseAcceptLanguage("fr;q=0.5, en;q=0.9, de, it;q=0.9, es");
        assert.deepEqual(result.map((item) => item.language), ["de", "es", "en", "it", "fr"]);
    });

    it("lower cases the locale and keeps the language as sent", function () {
        assert.deepEqual(parseAcceptLanguage("EN-us"), [{ language: "EN-us", locale: "en", quality: 1 }]);
    });

    it("takes blanks around the parts and other parameters", function () {
        assert.deepEqual(parseAcceptLanguage("  en ; q=0.7 ,de;level=1;q=0.6"), [
            { language: "en", locale: "en", quality: 0.7 },
            { language: "de", locale: "de", quality: 0.6 }
        ]);
    });

    it("leaves out *, the quality 0 and empty entries", function () {
        assert.deepEqual(parseAcceptLanguage("*").length, 0);
        assert.deepEqual(parseAcceptLanguage("de;q=0, en;q=0.000, *;q=0.5, , fr;q=0.1").map((item) => item.language), ["fr"]);
    });

    it("leaves out an entry of a malformed quality", function () {
        assert.deepEqual(parseAcceptLanguage("de;q=abc, en;q=, fr;q=0.5x, it").map((item) => item.language), ["it"]);
    });

    it("has nothing without a header", function () {
        assert.deepEqual(parseAcceptLanguage(""), []);
        assert.deepEqual(parseAcceptLanguage(null), []);
        assert.deepEqual(parseAcceptLanguage(undefined), []);
        assert.deepEqual(parseAcceptLanguage(42 as unknown as string), []);
        assert.deepEqual(parseAcceptLanguage(",;,"), []);
    });

    it("reads the parameter q in any case", function () {
        assert.deepEqual(parseAcceptLanguage("de;Q=0.1, en;q=0.5").map((item) => item.language), ["en", "de"]);
    });
});

describe("getAcceptedLocale", function () {
    it("picks the first supported language by quality", function () {
        assert.equal(getAcceptedLocale("fr, en;q=0.5, de;q=0.8", supported("de", "en")), "de");
        assert.equal(getAcceptedLocale("en;q=0.5, de;q=0.5", supported("de", "en")), "en");
    });

    it("matches a regional language by its locale", function () {
        assert.equal(getAcceptedLocale("de-CH", supported("de", "en")), "de");
        assert.equal(getAcceptedLocale("pt-BR,en;q=0.1", supported("pt")), "pt");
    });

    it("has none when nothing is supported or asked for", function () {
        assert.equal(getAcceptedLocale("fr, it", supported("de", "en")), null);
        assert.equal(getAcceptedLocale("*", supported("de", "en")), null);
        assert.equal(getAcceptedLocale("de;q=0", supported("de", "en")), null);
        assert.equal(getAcceptedLocale(undefined, supported("de")), null);
    });
});
