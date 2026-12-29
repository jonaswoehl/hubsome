/**
 * the mails to users of the backend (email/backend): the views of the active theme take the place of those of
 * hubsome, and one that fails never keeps the mail from being sent. run with `npm test` after a build (`node --test` on
 * the compiled files). it writes a theme of its own into a temporary directory
 */
import { after, before, beforeEach, describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import core from "../scripts/core/index.js";
import { renderBackendMail } from "../scripts/email/backend.js";
import { resetCache, seedCache, setting } from "./support/cache.js";

const context = {
    layout: "email",
    prevent_callback: true,
    setting: setting({ core: { link: { root: { name: "Example", url: "https://example.com" } } } }),
    signin: { url: "https://example.com/link" }
};
let directory: string;

function write(subpath: string, content: string): void {
    const file = path.join(directory, "views", subpath);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
}

describe("mails to users of the backend", function () {
    before(function () {
        directory = fs.mkdtempSync(path.join(os.tmpdir(), "hubsome-backend-mail-"));
        mock.method(console, "warn", () => {});
    });

    beforeEach(function () {
        fs.rmSync(path.join(directory, "views"), { recursive: true, force: true });
        resetCache();
        seedCache({ setting: context.setting });
        core.cache.theme.cache.set("data", { file: { path_absolute: directory } });
        core.cache.theme.cache.set("layout", ["default", "email"]);
    });

    after(function () {
        core.cache.theme.clear();
        resetCache();
        fs.rmSync(directory, { recursive: true, force: true });
        mock.restoreAll();
    });

    it("are the views of hubsome without one of the theme", async function () {
        write("layouts/email.hbs", "<theme>{{{view}}}</theme>");
        const html = await renderBackendMail("signin", context, "en");
        assert.match(html, /<!DOCTYPE html>/);
        assert.match(html, /Your login link/);
        assert.doesNotMatch(html, /<theme>/);
    });

    it("are the view and the layout of the theme, every time, in the language of the user", async function () {
        write("layouts/email.hbs", "<theme>{{{view}}}</theme>");
        write("email/signin.hbs", `{{connection.request.locale_backend}} {{localize "Your login link"}} {{signin.url}}`);
        for (let index = 0; index < 3; index++) {
            assert.equal(await renderBackendMail("signin", context, "en"), "<theme>en Your login link https://example.com/link</theme>");
        }
        assert.match(await renderBackendMail("signin", context, "de"), /^<theme>de (?!Your login link)/);
    });

    it("have no layout when the theme brings a view only", async function () {
        core.cache.theme.cache.set("layout", ["default"]);
        write("email/signin.hbs", "view");
        assert.equal(await renderBackendMail("signin", context, "en"), "view");
    });

    it("fall back to the view of hubsome when the one of the theme fails", async function () {
        write("email/signin.hbs", "{{#if}");
        const html = await renderBackendMail("signin", context, "en");
        assert.match(html, /Your login link/);
        assert.match(html, /https:\/\/example\.com\/link/);
    });
});
