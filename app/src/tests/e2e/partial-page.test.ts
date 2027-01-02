/**
 * a partial made in the backend on the pages that show it, as an instance in production serves them: the views are kept
 * there, and a change of the partial still has to arrive. run with `npm run test:e2e` after a build
 */
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import https from "node:https";

import type { Template } from "@src/types/index.js";

// read when hubsome is loaded, which is why it is imported below
process.env.NODE_ENV = "production";
const { connection, core, disconnect, hook, restoreConsole } = await import("./support.js");

/**
 * the html of a page in the default language, as a visitor gets it
 */
async function getPage(slug: string): Promise<string> {
    return await new Promise(function (resolve, reject) {
        https.get(`${process.env.APP_URL}/en/${slug}`, { rejectUnauthorized: false }, function (res) {
            let body = "";
            res.on("data", chunk => body += chunk);
            res.on("end", () => resolve(body));
        }).on("error", reject);
    });
}

const toContent = (text: string) => [{ type: "html", data: `<p>${text}</p>` }];

describe("a partial on the pages that show it", function () {
    let partial: Template;
    const update = async (data: object) => {
        const { uuid, type, kind, code, name, content, inline_css } = partial;
        partial = await hook["template/update"]({ uuid, type, kind, code, name, content, inline_css, updated_by: "setup", ...data } as never);
    };

    before(async function () {
        console.log = () => {};
        await import("../../index.js");
        while (core.boot.maintenanceMode) {
            await new Promise(resolve => setTimeout(resolve, 20));
        }
        await connection.query(`UPDATE setting SET data = data || '{"setup":{"complete":true,"link_confirmed":true,"language_confirmed":true}}' WHERE kind = 'core' AND type = 'status'`);
        await core.cache.core.initializeResource("setting");
        partial = await hook["template/create"]({ type: "partial", kind: "site", code: "probe", name: "Probe", content: toContent("first text"), created_by: "setup" } as never);
        // as an extension does in its `init`
        core.engine.frontend.registerPartial("extension/badge", "<b>badge</b>");
        await hook["page/create"]({ slug: "card", title: "Card", published: true, created_by: "setup", content: [{ type: "partial", data: { uuid: partial.uuid } }] } as never);
        await hook["page/create"]({ slug: "name", title: "Name", published: true, created_by: "setup", content: [{ type: "html", data: "{{> probe}}{{> extension/badge}}" }] } as never);
    });

    after(async function () {
        restoreConsole();
        await disconnect();
        setTimeout(() => process.exit(), 500).unref();
    });

    it("shows a change with the next request", async function () {
        for (const slug of ["card", "name"]) {
            assert.match(await getPage(slug), /first text/, slug);
        }
        await update({ content: toContent("second text") });
        for (const slug of ["card", "name"]) {
            const html = await getPage(slug);
            assert.match(html, /second text/, slug);
            assert.doesNotMatch(html, /first text/, slug);
        }
    });

    it("keeps the partials of the extensions", async function () {
        assert.match(await getPage("name"), /<b>badge<\/b>/);
    });

    it("is still shown by the card once its identifier changed, and no longer by the old one", async function () {
        await update({ code: "probe_new" });
        assert.match(await getPage("card"), /second text/);
        assert.doesNotMatch(await getPage("name"), /second text/);
    });
});
