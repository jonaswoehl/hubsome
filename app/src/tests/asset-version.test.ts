/**
 * the versions of the assets of the backend and their minification while `MINIFY` is on (see shared/asset-version.ts and
 * `setting.asset.minify` in docs/themes.md): a stylesheet carries the versions of what it references, a minified file
 * gets another version, files with `.min.` stay as they are and a file that fails to minify is served as it is.
 * run with `npm test` after a build (`node --test` on the compiled files). it reads the built assets of the backend and
 * writes a few files of its own into a directory of them, removed afterwards. the theme (`frontend`) needs a running
 * instance and is left out
 */
import { after, afterEach, before, beforeEach, describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import * as config from "../config.js";
import { getAssetRoot, getAssetVersion, getScript, getStylesheet, warmAssets } from "../scripts/shared/asset-version.js";

const minifyBefore = config.performance.minify;
/** a directory of this test among the assets of the backend */
const directory = `test-asset-version-${process.pid}`;
const root = getAssetRoot("backend");

function write(name: string, content: string): void {
    fs.writeFileSync(path.join(root, directory, name), content);
}

describe("asset version", function () {
    before(function () {
        fs.mkdirSync(path.join(root, directory), { recursive: true });
    });

    after(function () {
        fs.rmSync(path.join(root, directory), { recursive: true, force: true });
        config.performance.minify = minifyBefore;
    });

    beforeEach(function () {
        config.performance.minify = false;
        mock.restoreAll();
    });

    afterEach(function () {
        mock.restoreAll();
    });

    it("serves the assets of the backend from its static assets", function () {
        assert.equal(path.basename(root), "assets");
        assert.ok(fs.existsSync(path.join(root, "stylesheets", "main.css")));
    });

    it("gives a short hash of the content as the version", function () {
        const version = getAssetVersion("backend", "stylesheets/main.css");
        assert.match(version ?? "", /^[0-9a-f]{10}$/);
        assert.equal(getAssetVersion("backend", "/stylesheets/main.css?x=1#top"), version);
    });

    it("gives no version for a file that is not there or lies outside the assets", function () {
        assert.equal(getAssetVersion("backend", "stylesheets/missing.css"), null);
        assert.equal(getAssetVersion("backend", "../../config.js"), null);
        assert.equal(getAssetVersion("backend", "stylesheets"), null);
    });

    it("writes the versions of the files a stylesheet references into it", async function () {
        write("icon.svg", "<svg></svg>");
        write("other.css", ".other { color: red; }");
        write(
            "style.css",
            [
                `@import "other.css";`,
                `.a { background: url("icon.svg"); }`,
                `.b { background: url('icon.svg?size=2#part'); }`,
                `.c { background: url(https://example.com/x.svg); }`,
                `.d { background: url("/absolute.svg"); }`,
                `.e { background: url("../../outside.svg"); }`,
                `.f { background: url("missing.svg"); }`
            ].join("\n")
        );
        const iconVersion = getAssetVersion("backend", `${directory}/icon.svg`);
        const otherVersion = getAssetVersion("backend", `${directory}/other.css`);
        const result = await getStylesheet("backend", `/${directory}/style.css`);
        assert.ok(result);
        assert.match(result.content, new RegExp(`@import "other\\.css\\?v=${otherVersion}";`));
        assert.match(result.content, new RegExp(`url\\("icon\\.svg\\?v=${iconVersion}"\\)`));
        assert.match(result.content, new RegExp(`url\\('icon\\.svg\\?size=2&v=${iconVersion}#part'\\)`));
        assert.match(result.content, /url\(https:\/\/example\.com\/x\.svg\)/);
        assert.match(result.content, /url\("\/absolute\.svg"\)/);
        assert.match(result.content, /url\("\.\.\/\.\.\/outside\.svg"\)/);
        assert.match(result.content, /url\("missing\.svg"\)/);
        assert.equal(result.version, getAssetVersion("backend", `${directory}/style.css`));
    });

    it("gives a stylesheet a new version when a file it references changes", async function () {
        write("font.woff2", "font");
        write("font.css", `@font-face { src: url("font.woff2"); }`);
        const before = getAssetVersion("backend", `${directory}/font.css`);
        write("font.woff2", "another font");
        const after = getAssetVersion("backend", `${directory}/font.css`);
        assert.notEqual(after, before);
        assert.match((await getStylesheet("backend", `/${directory}/font.css`))!.content, new RegExp(`font\\.woff2\\?v=${getAssetVersion("backend", `${directory}/font.woff2`)}`));
    });

    it("survives stylesheets that import each other", async function () {
        write("loop-a.css", `@import "loop-b.css"; .a { color: red; }`);
        write("loop-b.css", `@import "loop-a.css"; .b { color: blue; }`);
        const result = await getStylesheet("backend", `/${directory}/loop-a.css`);
        assert.ok(result);
        assert.match(result.content, /@import "loop-b\.css\?v=[0-9a-f]{10}";/);
    });

    it("serves a stylesheet as it is while minify is off", async function () {
        write("plain.css", ".plain {\n    color: #ff0000;\n}\n");
        const result = await getStylesheet("backend", `/${directory}/plain.css`);
        assert.equal(result?.content, ".plain {\n    color: #ff0000;\n}\n");
    });

    it("serves no script of its own while minify is off", async function () {
        write("plain.js", "var a = 1;");
        assert.equal(await getScript("backend", `/${directory}/plain.js`), null);
    });

    it("refuses a request that is no stylesheet, resp. no script, or leaves the assets", async function () {
        write("data.txt", "text");
        assert.equal(await getStylesheet("backend", `/${directory}/data.txt`), null);
        assert.equal(await getStylesheet("backend", "/../../config.css"), null);
        assert.equal(await getStylesheet("backend", "/%E0%A4%A"), null);
        config.performance.minify = true;
        assert.equal(await getScript("backend", `/${directory}/data.txt`), null);
        assert.equal(await getScript("backend", "/../../config.js"), null);
    });

    it("minifies a stylesheet while minify is on and gives it another version", async function () {
        write("minify.css", "/* a comment */\n.box {\n    color: #ff0000;\n    background: url(\"icon.svg\");\n}\n");
        write("icon.svg", "<svg></svg>");
        const plain = await getStylesheet("backend", `/${directory}/minify.css`);
        config.performance.minify = true;
        const minified = await getStylesheet("backend", `/${directory}/minify.css`);
        assert.ok(plain && minified);
        assert.notEqual(minified.version, plain.version);
        assert.equal(minified.content, `.box{color:red;background:url(icon.svg?v=${getAssetVersion("backend", `${directory}/icon.svg`)})}`);
    });

    it("minifies a script while minify is on and keeps the names other code reaches", async function () {
        const source = "function openCart(cartIdentifier) {\n    var cartElement = document.getElementById(cartIdentifier);\n    return cartElement;\n}\nwindow.closeCart = function () {};\n";
        write("cart.js", source);
        const plainVersion = getAssetVersion("backend", `${directory}/cart.js`);
        config.performance.minify = true;
        const result = await getScript("backend", `/${directory}/cart.js`);
        assert.ok(result);
        assert.notEqual(result.version, plainVersion);
        assert.ok(result.content.length < source.length);
        assert.match(result.content, /function openCart\(/);
        assert.match(result.content, /window\.closeCart=/);
    });

    it("leaves files with .min. in their name as they are", async function () {
        write("library.min.js", "var  spaced  =  1 ;");
        write("library.min.css", ".a  {  color : red  }");
        const scriptVersion = getAssetVersion("backend", `${directory}/library.min.js`);
        config.performance.minify = true;
        assert.equal(await getScript("backend", `/${directory}/library.min.js`), null);
        assert.equal(getAssetVersion("backend", `${directory}/library.min.js`), scriptVersion);
        assert.equal((await getStylesheet("backend", `/${directory}/library.min.css`))?.content, ".a  {  color : red  }");
    });

    it("serves a script that fails to minify as it is, with a warning", async function () {
        const warn = mock.method(console, "warn", () => undefined);
        const source = "function broken( {\n    return 1;\n";
        write("broken.js", source);
        config.performance.minify = true;
        const result = await getScript("backend", `/${directory}/broken.js`);
        assert.equal(result?.content, source);
        assert.equal(warn.mock.callCount(), 1);
        assert.match(String(warn.mock.calls[0]!.arguments[0]), /can not minify .*broken\.js, it is served as it is/);
        await getScript("backend", `/${directory}/broken.js`);
        assert.equal(warn.mock.callCount(), 1, "warned once per version");
    });

    it("serves a changed script minified anew", async function () {
        config.performance.minify = true;
        write("change.js", "var first = 1;");
        const first = await getScript("backend", `/${directory}/change.js`);
        write("change.js", "var second = 22;");
        const second = await getScript("backend", `/${directory}/change.js`);
        assert.equal(first?.content, "var first=1;");
        assert.equal(second?.content, "var second=22;");
        assert.notEqual(second?.version, first?.version);
    });

    it("warms nothing while minify is off", async function () {
        await assert.doesNotReject(warmAssets("backend"));
    });
});
