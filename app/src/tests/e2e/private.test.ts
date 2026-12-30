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

before(async function () {
    await boot();
    await connection.query(`UPDATE setting SET data = data || '{"setup":{"complete":true,"link_confirmed":true,"language_confirmed":true}}' WHERE kind = 'core' AND type = 'status'`);
    await hook["page/create"]({ slug: "secret", title: "Secret", published: true, created_by: "setup", content: [{ type: "html", data: `<p id="secret">${secret}</p>` }] } as never);
    const access = structuredClone(core.cache.core.get("setting").core.access);
    access.private = { active: true, password: [{ value: password, description: null }] } as never;
    await hook["setting/core/update-access"](access, "setup" as never);
    restoreConsole();

    app = spawn(process.execPath, [path.resolve(import.meta.dirname, "../../index.js")], { env: process.env, stdio: "ignore" });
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
});
