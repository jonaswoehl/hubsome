/**
 * the minification of stylesheets and scripts (see shared/minify.ts and `setting.asset.minify` in docs/themes.md): a
 * script of the backend or a theme keeps the names other code reaches - top-level names (`onclick="x()"`), properties
 * (`window.x = …`, `client.execute("x")`) and the names of functions and classes - and does the same as before.
 * run with `npm test` after a build (`node --test` on the compiled files)
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";

import { minifyAssetCSS, minifyAssetJS, minifyCSS, minifyJS } from "../scripts/shared/minify.js";

/** runs a classic script in a page of its own - `window` is the global object, as in a browser */
function runScript(code: string): vm.Context {
    const context = vm.createContext({});
    vm.runInContext("var window = globalThis;", context);
    vm.runInContext(code, context);
    return context;
}

const script = `
    // a helper of the page
    function formatPrice(amountInCent, currencyCode) {
        var amountInEuro = amountInCent / 100;
        var formattedAmount = amountInEuro.toFixed(2);
        return formattedAmount + " " + currencyCode;
    }

    class ShoppingCart {
        constructor() {
            this.itemList = [];
        }
        add(articleName, priceInCent) {
            this.itemList.push({ articleName: articleName, priceInCent: priceInCent });
            return this;
        }
        get total() {
            var totalInCent = 0;
            for (var index = 0; index < this.itemList.length; index++) {
                totalInCent += this.itemList[index].priceInCent;
            }
            return totalInCent;
        }
    }

    window.openCart = function () {
        var cart = new ShoppingCart().add("apple", 120).add("pear", 99);
        return formatPrice(cart.total, "EUR");
    };

    var client = {
        execute: function (functionName) {
            return window[functionName]();
        }
    };
`;

describe("minify a script of the backend or a theme", function () {
    it("makes the script smaller", async function () {
        const minified = await minifyAssetJS(script);
        assert.ok(minified.length < script.length / 2, minified);
        assert.doesNotMatch(minified, /a helper of the page/);
    });

    it("does the same as the original script", async function () {
        const original = runScript(script);
        const minified = runScript(await minifyAssetJS(script));
        assert.equal(minified.openCart(), original.openCart());
        assert.equal(minified.openCart(), "2.19 EUR");
        assert.equal(vm.runInContext(`formatPrice(12345, "CHF")`, minified), "123.45 CHF");
        assert.equal(vm.runInContext(`new ShoppingCart().add("a", 5).add("b", 7).total`, minified), 12);
    });

    it("keeps a top-level function callable by its name, e.g. from onclick", async function () {
        const minified = await minifyAssetJS(script);
        assert.match(minified, /function formatPrice\(/);
        const context = runScript(minified);
        assert.equal(typeof context.formatPrice, "function");
        assert.equal(context.formatPrice.name, "formatPrice");
    });

    it("keeps the properties, e.g. window.x and the function client.execute calls", async function () {
        const minified = await minifyAssetJS(script);
        const context = runScript(minified);
        assert.equal(typeof context.openCart, "function");
        assert.equal(vm.runInContext(`client.execute("openCart")`, context), "2.19 EUR");
        assert.equal(vm.runInContext(`new ShoppingCart().add("a", 1).itemList[0].articleName`, context), "a");
    });

    it("keeps the top-level variables and the names of classes", async function () {
        const context = runScript(await minifyAssetJS(script));
        assert.equal(typeof context.client, "object");
        assert.equal(vm.runInContext("ShoppingCart.name", context), "ShoppingCart");
    });

    it("keeps the names of functions within the script (.name)", async function () {
        const source = `
            var registered = [];
            (function () {
                function onSubmitForm() { return 1; }
                class FormValidator {}
                registered.push(onSubmitForm.name, FormValidator.name);
            })();
        `;
        const context = runScript(await minifyAssetJS(source));
        assert.deepEqual([...context.registered], ["onSubmitForm", "FormValidator"]);
    });

    it("renames the local variables", async function () {
        const minified = await minifyAssetJS(script);
        assert.doesNotMatch(minified, /amountInEuro|totalInCent|functionName/);
    });

    it("keeps imports and exports of a script loaded as a module", async function () {
        const source = `
            import { formatPrice } from "./price.js";
            export function showPrice(amountInCent) {
                const formattedPrice = formatPrice(amountInCent);
                return formattedPrice;
            }
        `;
        const minified = await minifyAssetJS(source);
        assert.match(minified, /import\{formatPrice\}from"\.\/price\.js"/);
        assert.match(minified, /export function showPrice\(/);
        assert.doesNotMatch(minified, /formattedPrice/);
    });

    it("minifies a module that awaits at its top level", async function () {
        const minified = await minifyAssetJS(`const response = await fetch("/data.json");\nexport const data = await response.json();\n`);
        assert.match(minified, /^const response=await fetch\("\/data\.json"\);export const data=await response\.json\(\);?$/);
    });

    it("keeps license comments and drops the others", async function () {
        const minified = await minifyAssetJS(`/*! library 1.0 */\n/* a note */\n/** @license MIT */\nvar a = 1;\n// the end\n`);
        assert.match(minified, /library 1\.0/);
        assert.match(minified, /@license MIT/);
        assert.doesNotMatch(minified, /a note|the end/);
    });

    it("refuses a script that can not be parsed, so it is served as it is", async function () {
        await assert.rejects(minifyAssetJS("function (") as Promise<unknown>);
    });

    it("returns an empty script empty", async function () {
        assert.equal(await minifyAssetJS(""), "");
    });
});

describe("minify a stylesheet of the backend or a theme", function () {
    const stylesheet = `
        /* the buttons */
        .button {
            color: #ff0000;
            margin: 0px 0px 0px 0px;
        }

        .card {
            padding: 1rem;
            & .title {
                font-weight: bold;
            }
        }

        .icon {
            background: url("../icons/arrow.svg?v=0123456789");
        }
    `;

    it("makes the stylesheet smaller and drops the comments", function () {
        const minified = minifyAssetCSS(stylesheet, "main.css");
        assert.ok(minified.length < stylesheet.length / 2, minified);
        assert.doesNotMatch(minified, /the buttons/);
        assert.match(minified, /\.button\{color:red;margin:0\}/);
    });

    it("keeps nesting as it is", function () {
        assert.match(minifyAssetCSS(stylesheet, "main.css"), /\.card\{padding:1rem;& \.title\{font-weight:700\}\}/);
    });

    it("keeps the version in a reference", function () {
        assert.match(minifyAssetCSS(stylesheet, "main.css"), /url\(\.\.\/icons\/arrow\.svg\?v=0123456789\)/);
    });

    it("keeps the rules around one it can not parse instead of failing", function () {
        const minified = minifyAssetCSS(".a { color: red; } .b) { color: blue; } .c { color: green; }", "broken.css");
        assert.match(minified, /\.a\{color:red\}/);
        assert.match(minified, /\.c\{color:green\}/);
    });

    it("keeps an at-rule it does not know", function () {
        assert.match(minifyAssetCSS("@unknown foo { x: y } .c { color: green }", "main.css"), /@unknown foo/);
    });
});

describe("minify css and js", function () {
    it("minifies a stylesheet", function () {
        assert.equal(minifyCSS(".a {\n    color: #ffffff;\n}\n"), ".a{color:#fff}");
    });

    it("throws on a stylesheet it can not parse", function () {
        assert.throws(() => minifyCSS("}}} .a{"));
    });

    it("minifies a script that does the same", async function () {
        const minified = await minifyJS("function add(first, second) { var sum = first + second; return sum; } var result = add(2, 3);");
        assert.ok(minified.length > 0);
        assert.equal(runScript(minified).result, 5);
    });
});
