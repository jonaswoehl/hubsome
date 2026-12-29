/**
 * the preview and the test email of a template, and the preview of an item of a custom resource on its render template
 * and of a page with one of its items - in a browser, on a running app (see run.ts). the test email goes to a small
 * smtp server of the test itself, on `TEST_PORT_SMTP` (4325 by default)
 */
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import crypto from "node:crypto";
import net from "node:net";
import path from "node:path";
import puppeteer, { type Browser, type Page } from "puppeteer";

import type { Template } from "@src/types/index.js";

import { boot, connection, core, disconnect, get, hook, restoreConsole } from "./support.js";
import { renderTemplateSample } from "../../scripts/template/render.js";
import { toTemplateDraft } from "../../scripts/template/preview.js";

const base = process.env.APP_URL!;
const account = { email: "editor@example.com", password: crypto.randomUUID() };
let app: ChildProcess;
let browser: Browser;
let page: Page;
let namespace: string;
let smtp: net.Server;
let renderPage: string;
let item: string;
let itemPlain: string;
/** the mails the smtp server of the test received - the recipients and the data */
const received: { to: string[]; data: string }[] = [];

const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * waits until the page says so - the interface answers over a socket
 */
async function until(condition: () => Promise<boolean>, what: string): Promise<void> {
    for (let attempt = 0; attempt < 150; attempt++) {
        if (await condition().catch(() => false)) {
            return;
        }
        await pause(100);
    }
    assert.fail(`${what} - not within 15 seconds`);
}

/**
 * opens a page of the backend and waits for the runtime to have its listeners
 */
async function open(address: string): Promise<void> {
    await page.goto(base + address, { waitUntil: "load" });
    await pause(1200);
}

/**
 * a template of hubsome by its code
 */
function template(code: string): Template {
    return get<Template>("template").find(entry => entry.code === code)!;
}

/**
 * an address of the backend as the browser of the user gets it - its status, its policy and its body
 */
async function request(address: string): Promise<{ status: number; type: string; policy: string; body: string }> {
    return await page.evaluate(`fetch(${JSON.stringify(address)}).then(async response => ({
        status: response.status,
        type: response.headers.get("content-type") ?? "",
        policy: response.headers.get("content-security-policy") ?? "",
        body: await response.text()
    }))`) as { status: number; type: string; policy: string; body: string };
}

/**
 * the text of an element in the page the preview shows - empty while it can not be read
 */
async function previewText(selector: string): Promise<string> {
    return String(await page.evaluate(`document.querySelector("iframe[data-content-preview-frame]")?.contentDocument?.querySelector(${JSON.stringify(selector)})?.textContent ?? ""`));
}

/**
 * writes a value into a field of the view as the user would, with the event the field sends
 */
async function fill(selector: string, value: string, event: "input" | "change" = "input"): Promise<void> {
    await page.evaluate(`(() => {
        const element = document.querySelector(${JSON.stringify(selector)});
        element.value = ${JSON.stringify(value)};
        element.dispatchEvent(new Event(${JSON.stringify(event)}, { bubbles: true }));
    })()`);
}

/**
 * writes the content of the editor of the view and sends it to the preview, as a change of the editor does
 */
async function writeContent(content: unknown[]): Promise<void> {
    await page.evaluate(`(() => {
        document.querySelector('input[type=hidden][name="content"]').value = ${JSON.stringify(JSON.stringify(content))};
        document.querySelector("[data-content-preview-trigger]").dispatchEvent(new Event("input"));
    })()`);
}

/**
 * an smtp server that takes every mail - enough of the protocol for nodemailer
 */
function startSmtp(): Promise<number> {
    smtp = net.createServer(socket => {
        let buffer = "";
        let data: string | null = null;
        let to: string[] = [];
        socket.write("220 localhost ESMTP test\r\n");
        socket.on("data", chunk => {
            buffer += chunk.toString("utf8");
            let index: number;
            while ((index = buffer.indexOf("\r\n")) >= 0) {
                const line = buffer.slice(0, index);
                buffer = buffer.slice(index + 2);
                if (data !== null) {
                    if (line === ".") {
                        received.push({ to, data });
                        data = null;
                        to = [];
                        socket.write("250 queued\r\n");
                    } else {
                        data += `${line.startsWith("..") ? line.slice(1) : line}\n`;
                    }
                    continue;
                }
                const command = line.slice(0, 4).toUpperCase();
                if (command === "EHLO") {
                    socket.write("250-localhost\r\n250-AUTH PLAIN LOGIN\r\n250 8BITMIME\r\n");
                } else if (command === "AUTH") {
                    socket.write("235 accepted\r\n");
                } else if (command === "RCPT") {
                    to.push(line.replace(/^RCPT TO:\s*<?([^>]*)>?.*$/i, "$1"));
                    socket.write("250 ok\r\n");
                } else if (command === "DATA") {
                    data = "";
                    socket.write("354 go ahead\r\n");
                } else if (command === "QUIT") {
                    socket.end("221 bye\r\n");
                } else {
                    socket.write("250 ok\r\n");
                }
            }
        });
    });
    // the port of a mailbox is a smallint - below 32768, unlike the ports the system hands out
    const port = Number(process.env.TEST_PORT_SMTP ?? 4325);
    return new Promise((resolve, reject) => {
        smtp.once("error", reject);
        smtp.listen(port, "127.0.0.1", () => resolve(port));
    });
}

before(async function () {
    await boot();
    const port = await startSmtp();
    await hook["mailbox/create"]({ title: "Test", name: "Shop", email: "shop@example.com", server: "127.0.0.1", port, secure: false, user: "shop", password: "secret", default: true, active: true, created_by: "setup" });
    const role = get<{ uuid: string }>("role")[0]!;
    await hook["user/create"]({ first_name: "Eda", last_name: "Editor", email: account.email, active: true, role_uuid: role.uuid, created_by: "setup" } as never);
    const { hash } = await import("../../scripts/shared/credential.js");
    await connection.query('UPDATE "user" SET password = $1 WHERE email = $2', [await hash(account.password), account.email]);
    await connection.query(`UPDATE setting SET data = data || '{"setup":{"complete":true,"link_confirmed":true,"language_confirmed":true}}' WHERE kind = 'core' AND type = 'status'`);
    // the render template of the concerts: the headline of the item it renders
    renderPage = (await hook["page/create"]({ slug: "concert-page", title: "Concert", published: true, content: [{ type: "html", data: '<p id="headline">{{connection.request.resource_alias.headline}}</p>' }], created_by: "setup" } as never)).uuid;
    await hook["resource/create"]({ code: "concert", name: "Concerts", template: "shared", created_by: "setup", field: [{ resource: "concert", code: "headline", name: "Headline", type: "text", created_by: "setup" }] } as never);
    // without a rule the website reads nothing of a custom resource - and its items have no page
    await hook["member_access/update"]("concert", { read: true }, { created_by: "setup" });
    item = (await hook["shared/create"]({ headline: "Saved headline", slug: "launch", page_uuid: renderPage, published: true, created_by: "setup" } as never, "concert")).uuid;
    // one without a render template
    itemPlain = (await hook["shared/create"]({ headline: "Plain", slug: "plain", published: true, created_by: "setup" } as never, "concert")).uuid;
    const { default: core } = await import("../../scripts/core/index.js");
    namespace = core.cache.core.get("setting").core.link.backend.namespace;
    restoreConsole();

    app = spawn(process.execPath, [path.resolve(import.meta.dirname, "../../index.js")], { env: process.env, stdio: "ignore" });
    browser = await puppeteer.launch({ args: ["--no-sandbox"], acceptInsecureCerts: true });
    page = await browser.newPage();
    await until(async () => {
        const response = await page.goto(`${base}/${namespace}/signin`);
        return response?.status() === 200 && (await page.$("#signin-password")) !== null;
    }, "the app starts");
    await pause(1200);
    await page.type("input[type=email]", account.email);
    await page.type("#signin-password", account.password);
    await page.keyboard.press("Enter");
    await until(async () => !page.url().includes("signin"), "the dashboard opens");
});

after(async function () {
    await browser?.close();
    app?.kill();
    smtp?.close();
    await disconnect();
    setImmediate(() => process.exit());
});

describe("the example data of a template", function () {
    it("renders a view of an email with its links and codes", async function () {
        const signin = template("signin");
        const rendered = await renderTemplateSample(signin, toTemplateDraft(signin, null, null));
        assert.equal(rendered.type, "html");
        // the engine escapes the `=` of the link
        assert.match(rendered.type === "html" ? rendered.html : "", /signin\?token(=|&#x3D;)example/);
    });

    it("renders the email of an order with its articles", async function () {
        const order = template("order_created");
        const rendered = await renderTemplateSample(order, toTemplateDraft(order, null, null));
        const html = rendered.type === "html" ? rendered.html : "";
        assert.match(html, /00001/);
        assert.match(html, /Example article/);
    });

    it("makes the invoice a pdf, also without a business that writes invoices", async function () {
        const invoice = template("invoice");
        const rendered = await renderTemplateSample(invoice, toTemplateDraft(invoice, null, null));
        assert.equal(rendered.type, "pdf");
        assert.equal(rendered.type === "pdf" ? rendered.pdf.subarray(0, 4).toString() : "", "%PDF");
    });
});

describe("the preview of a template", function () {
    it("shows the saved template in a sandbox, then the content of the editor - nothing is saved", async function () {
        const signin = template("signin");
        await open(`/${namespace}/template/edit?uuid=${signin.uuid}`);
        await page.evaluate(`document.querySelector("[data-action=content-preview]").click()`);
        await until(async () => String(await page.evaluate(`document.querySelector("iframe[data-content-preview-frame]")?.getAttribute("src") ?? ""`)).includes("/template/preview"), "the preview loads the template");
        const address = `/${namespace}/template/preview?uuid=${signin.uuid}&@hubsome-content-preview=1`;
        const saved = await request(address);
        assert.equal(saved.status, 200);
        assert.match(saved.policy, /sandbox/);
        assert.match(saved.body, /signin\?token(=|&#x3D;)example/);
        await writeContent([{ type: "html", data: "<p>Draft mail {{signin.code}}</p>" }]);
        await until(async () => (await request(address)).body.includes("Draft mail 123456"), "the preview renders the draft");
        // without the parameter the saved template, and the template itself is unchanged
        assert.doesNotMatch((await request(`/${namespace}/template/preview?uuid=${signin.uuid}`)).body, /Draft mail/);
        const stored = await connection.query<{ content: unknown }>("SELECT content FROM template WHERE uuid = $1", [signin.uuid]);
        assert.doesNotMatch(JSON.stringify(stored.rows[0]!.content), /Draft mail/);
    });

    it("sends the content of the editor as a test email to the user signed in, chosen by default", async function () {
        const signin = template("signin");
        await page.evaluate(`document.querySelector("input[type=hidden][name=test_recipient]").closest(".tile").querySelector("button").click()`);
        await until(async () => received.some(mail => mail.to.includes(account.email)), "the test email arrives");
        const mail = received.find(entry => entry.to.includes(account.email))!;
        assert.match(mail.data, /Draft mail 123456/);
        assert.match(mail.data, new RegExp(`Subject: .*${signin.name}`));
    });

    it("shows a document as its pdf", async function () {
        const invoice = template("invoice");
        const response = await request(`/${namespace}/template/preview?uuid=${invoice.uuid}`);
        assert.equal(response.status, 200);
        assert.match(response.type, /application\/pdf/);
        assert.doesNotMatch(response.policy, /sandbox/);
    });
});

describe("the preview of an item on its render template", function () {
    it("shows the values of the form on the page of the item - nothing is saved", async function () {
        await open(`/${namespace}/concert/edit?uuid=${item}`);
        const opened = await page.evaluate(`document.querySelector("[data-action=content-preview]")?.getAttribute("aria-pressed")`);
        if (opened !== "true") {
            await page.evaluate(`document.querySelector("[data-action=content-preview]").click()`);
        }
        await until(async () => (await previewText("#headline")) === "Saved headline", "the preview shows the saved item");
        await fill('input[name="headline"]', "Draft headline");
        await until(async () => (await previewText("#headline")) === "Draft headline", "the preview shows the value of the form");
        const stored = await connection.query<{ headline: string }>("SELECT headline FROM concert WHERE uuid = $1", [item]);
        assert.equal(stored.rows[0]!.headline, "Saved headline");
    });

    it("is only there with a render template - it comes and goes when one is saved", async function () {
        await open(`/${namespace}/concert/edit?uuid=${itemPlain}`);
        const count = async () => Number(await page.evaluate(`document.querySelectorAll("[data-action=content-preview], [data-content-preview]").length`));
        const save = async (value: string) => {
            await fill('select[name="page_uuid"]', value, "change");
            await page.evaluate(`document.querySelector("form button[type=submit].toggle-resource-update").click()`);
        };
        assert.equal(await count(), 0);
        await save(renderPage);
        await until(async () => (await count()) === 2, "the preview is there with the render template");
        // the preview was left open by the item before
        await until(async () => (await previewText("#headline")) === "Plain", "the preview shows the item");
        await save("");
        await until(async () => (await count()) === 0, "the preview is gone without the render template");
        assert.equal(await page.evaluate(`document.querySelector('input[name="headline"]').offsetWidth > 0`), true);
    });

    it("shows a page with an item it is the render template of, with the draft of the page", async function () {
        await open(`/${namespace}/page/edit?uuid=${renderPage}`);
        const option = String(await page.evaluate(`document.querySelector("select[data-content-preview-item] option[value]:not([value=''])")?.value ?? ""`));
        assert.match(option, /launch$/);
        await fill("select[data-content-preview-item]", option, "change");
        // the item keeps the draft of its own form in this session
        await until(async () => (await previewText("#headline")) === "Draft headline", "the preview shows the page with the item");
        await writeContent([{ type: "html", data: '<p id="headline">Page draft: {{connection.request.resource_alias.headline}}</p>' }]);
        await until(async () => (await previewText("#headline")) === "Page draft: Draft headline", "the preview shows the draft of the page with the item");
    });
});

describe("the settings of the editor", function () {
    it("change the classes of the cards of a partial as well, as the website renders it", async function () {
        const content = [{ id: "quote01", type: "quote", data: JSON.stringify({ quote: "Quote" }) }];
        await hook["template/create"]({ type: "partial", kind: "site", code: "test_prefix", name: "test_prefix", content, created_by: "setup" } as never);
        const render = async () => await core.engine.frontend.renderString("{{> test_prefix}}", {});
        const setPrefix = (prefix: string) => hook["event/run"]({ created_by: "setup" }, () => hook["setting/theme/update-editor"]({ class_prefix: prefix }));
        assert.match(await render(), /class="hs-quote/);
        await setPrefix("my-");
        assert.match(await render(), /class="my-quote/);
        await setPrefix("hs-");
    });
});
