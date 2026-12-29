/**
 * the assets of the theme embedded in a mail (email/inline-asset): the address the helper `asset` gives with
 * `format="cid"`, the attachments of the mail and the html of the preview. run with `npm test` after a build
 * (`node --test` on the compiled files). it writes a theme of its own into a temporary directory
 */
import { after, before, describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import nodemailer from "nodemailer";

import core from "../scripts/core/index.js";
import { getInlineAssets, getInlineAssetUrl, resolveInlineAssets } from "../scripts/email/inline-asset.js";
import { resetCache, seedCache, setting } from "./support/cache.js";

const content = Buffer.from("a png");
let directory: string;

function image(subpath: string): string {
    return `<img src="${getInlineAssetUrl(subpath)}" alt="">`;
}

describe("inline assets of a mail", function () {
    before(function () {
        directory = fs.mkdtempSync(path.join(os.tmpdir(), "hubsome-inline-asset-"));
        fs.mkdirSync(path.join(directory, "theme", "assets", "logo"), { recursive: true });
        fs.writeFileSync(path.join(directory, "theme", "assets", "logo", "mail.png"), content);
        fs.writeFileSync(path.join(directory, "theme", "secret.txt"), "secret");
        core.cache.theme.cache.set("data", { file: { path_absolute: path.join(directory, "theme") } });
        mock.method(console, "warn", () => {});
    });

    after(function () {
        core.cache.theme.clear();
        resetCache();
        fs.rmSync(directory, { recursive: true, force: true });
        mock.restoreAll();
    });

    it("attaches an asset once, with the id its image refers to", async function () {
        const attachment = await getInlineAssets(image("logo/mail.png") + image("logo/mail.png"));
        assert.equal(attachment?.length, 1);
        assert.equal(`cid:${attachment![0]!.cid}`, getInlineAssetUrl("logo/mail.png"));
        assert.equal(attachment![0]!.filename, "mail.png");
        assert.equal(attachment![0]!.contentDisposition, "inline");
        assert.deepEqual(attachment![0]!.content, content);
    });

    it("attaches nothing to a mail without one, nor for an address in its text", async function () {
        assert.equal(await getInlineAssets(`<img src="https://example.com/a.png">`), null);
        assert.equal(await getInlineAssets(`<p>${getInlineAssetUrl("logo/mail.png")}</p>`), null);
    });

    it("leaves out a file that is missing or outside of the assets", async function () {
        assert.equal(await getInlineAssets(image("logo/missing.png")), null);
        assert.equal(await getInlineAssets(image("../secret.txt")), null);
    });

    it("is an inline image of the mail that is sent", async function () {
        const html = image("logo/mail.png");
        const { message } = await nodemailer
            .createTransport({ streamTransport: true, buffer: true })
            .sendMail({ from: "a@example.com", to: "b@example.com", html, attachments: (await getInlineAssets(html))! });
        const source = message.toString();
        assert.match(source, /Content-Type: multipart\/related/);
        assert.match(source, /Content-Type: image\/png/);
        assert.match(source, /Content-Disposition: inline/);
        assert.ok(source.toLowerCase().includes(`content-id: <${getInlineAssetUrl("logo/mail.png").slice(4)}>`.toLowerCase()));
    });

    it("shows the url of the asset in the preview", function () {
        seedCache({ setting: setting({ core: { link: { root: { url: "https://example.com" } } } }) });
        assert.equal(resolveInlineAssets(image("logo/mail.png")), `<img src="https://example.com/assets/logo/mail.png" alt="">`);
    });
});
