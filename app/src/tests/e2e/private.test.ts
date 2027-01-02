/**
 * private mode: a visitor without the password sees the private view only, also after their page is rendered again over
 * the socket - in a browser, on a running app (see run.ts)
 */
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import path from "node:path";
import puppeteer, { type Browser, type BrowserContext, type Page } from "puppeteer";

import { boot, core, disconnect, connection, hook, restoreConsole } from "./support.js";

const listing = ["/sitemap.xml", "/feed.xml", "/rss.xml", "/llms.txt", "/.well-known/ai-catalog.json"];

const base = process.env.APP_URL!;
const password = "open sesame";
const secret = "only with the password";
let app: ChildProcess;
let browser: Browser;

const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * waits until the page says so - the website answers over a socket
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

const evaluate = async (tab: Page, script: string) => await tab.evaluate(script);
const isPrivate = async (tab: Page) => await evaluate(tab, `document.querySelector("#private-password") !== null`) as boolean;
const text = async (tab: Page) => String(await evaluate(tab, `document.body.textContent`));

/**
 * opens an address as a new visitor and keeps what the server sends over the socket
 */
async function visit(address: string): Promise<{ context: BrowserContext; tab: Page; received: string[] }> {
    const context = await browser.createBrowserContext();
    const tab = await context.newPage();
    const received: string[] = [];
    const client = await tab.createCDPSession();
    await client.send("Network.enable");
    client.on("Network.webSocketFrameReceived", ({ response }) => received.push(response.payloadData));
    await tab.goto(base + address, { waitUntil: "load" });
    // the first visit reports the time zone of the browser, which renders the page again
    await until(async () => received.some(item => item.includes("@hubsome/client/refresh")), `the refresh of ${address}`);
    await pause(500);
    return { context, tab, received };
}

/**
 * sends the form of the private view
 */
async function enter(tab: Page, value: string): Promise<void> {
    await evaluate(tab, `(() => {
        const input = document.querySelector("#private-password");
        input.value = ${JSON.stringify(value)};
        input.form.requestSubmit();
    })()`);
}

function start(): void {
    app = spawn(process.execPath, [path.resolve(import.meta.dirname, "../../index.js")], { env: process.env, stdio: "ignore" });
}

before(async function () {
    await boot();
    await connection.query(`UPDATE setting SET data = data || '{"setup":{"complete":true,"link_confirmed":true,"language_confirmed":true}}' WHERE kind = 'core' AND type = 'status'`);
    await hook["page/create"]({ slug: "secret", title: "Secret", published: true, created_by: "setup", content: [{ type: "html", data: `<p id="secret">${secret}</p>` }] } as never);
    // rules of its own, which private mode leaves alone
    await connection.query(`UPDATE setting SET data = jsonb_set(data, '{robots,rules}', '[{"user_agent":"GPTBot","allow":null,"disallow":["/internal"]}]') WHERE kind = 'core' AND type = 'seo'`);
    const access = structuredClone(core.cache.core.get("setting").core.access);
    access.private = { active: true, password: [{ value: password, description: null }] } as never;
    await hook["setting/core/update-access"](access, "setup" as never);
    restoreConsole();

    start();
    // a time zone other than the one of the app, so the first visit always renders the page again
    browser = await puppeteer.launch({ args: ["--no-sandbox"], acceptInsecureCerts: true, env: { ...process.env, TZ: "America/New_York" } });
    const tab = await browser.newPage();
    await until(async () => (await tab.goto(`${base}/secret`))?.status() === 200 && await isPrivate(tab), "the app starts");
    await tab.close();
});

after(async function () {
    await browser?.close();
    app?.kill();
    await disconnect();
    setImmediate(() => process.exit());
});

describe("the private mode", function () {
    it("keeps the private view on the first visit, and sends nothing of the page", async function () {
        const { context, tab, received } = await visit("/secret");
        assert.equal(await isPrivate(tab), true);
        assert.ok(!(await text(tab)).includes(secret));
        assert.ok(!received.some(item => item.includes(secret)), "the page was sent over the socket");
        await context.close();
    });

    it("keeps the private view for an address without a page", async function () {
        const { context, tab } = await visit("/no-such-page");
        assert.equal(await isPrivate(tab), true);
        await context.close();
    });

    it("keeps the private view after a wrong password, and opens the page with the right one", async function () {
        const { context, tab, received } = await visit("/secret");
        const refreshes = () => received.filter(item => item.includes("@hubsome/client/refresh")).length;
        const count = refreshes();
        await enter(tab, "wrong");
        await until(async () => refreshes() > count, "the refresh after the wrong password");
        await pause(300);
        assert.equal(await isPrivate(tab), true);
        assert.ok(!received.some(item => item.includes(secret)), "the page was sent over the socket");
        // the form of the refreshed view still works
        await enter(tab, password);
        await until(async () => (await text(tab)).includes(secret), "the page opens");
        assert.equal(await isPrivate(tab), false);
        await context.close();
    });

    it("lists nothing without the password, and tells no title", async function () {
        const { context, tab } = await visit("/secret");
        const status = async (address: string) => await tab.evaluate(`fetch(${JSON.stringify(address)}).then(response => response.status)`);
        assert.equal(await tab.title().then(title => title.includes("Secret")), false);
        assert.match((await tab.reload())!.headers()["x-robots-tag"] ?? "", /noindex/);
        for (const address of listing) {
            assert.equal(await status(address), 404, address);
        }
        await until(async () => (await evaluate(tab, `window.socket.config.client_uuid`)) !== null, "the socket after the reload");
        await enter(tab, password);
        await until(async () => (await text(tab)).includes(secret), "the page opens");
        for (const address of listing) {
            assert.equal(await status(address), 200, address);
        }
        await context.close();
    });

    it("opens the page of another tab once the password was entered in one", async function () {
        const { context, tab } = await visit("/secret");
        const other = await context.newPage();
        await other.goto(`${base}/secret`, { waitUntil: "load" });
        await until(async () => (await evaluate(other, `window.socket.config.client_uuid`)) !== null, "the socket of the other tab");
        await enter(tab, password);
        await until(async () => (await text(tab)).includes(secret), "the page opens");
        // a refresh of the tab that still shows the private view
        await enter(other, "wrong");
        await until(async () => (await text(other)).includes(secret), "the other tab opens the page");
        await context.close();
    });

    it("overrules robots.txt without a change of its rules", async function () {
        const context = await browser.createBrowserContext();
        const tab = await context.newPage();
        const robots = async () => await (await tab.goto(`${base}/robots.txt`))!.text();
        assert.equal(await robots(), "User-agent: *\nDisallow: /");
        const stored = async () => (await connection.query<{ data: { robots: unknown } }>("SELECT data FROM setting WHERE kind = 'core' AND type = 'seo'")).rows[0]!.data.robots;
        const before = await stored();
        // switched off - the app reads the settings as it starts
        await connection.query(`UPDATE setting SET data = jsonb_set(data, '{private,active}', 'false') WHERE kind = 'core' AND type = 'access'`);
        app.kill();
        await pause(1000);
        start();
        // while it starts, every address is redirected to the maintenance view, which answers with 200 as well
        await until(async () => {
            const response = await tab.goto(`${base}/sitemap.xml`);
            return response?.status() === 200 && response.url().endsWith("/sitemap.xml");
        }, "the app starts again");
        const text = await robots();
        assert.match(text, /User-agent: GPTBot\nDisallow: \/internal/);
        assert.match(text, /Sitemap: /);
        assert.deepEqual(await stored(), before);
        for (const address of listing) {
            assert.equal((await tab.goto(base + address))!.status(), 200, address);
        }
        await context.close();
    });
});
