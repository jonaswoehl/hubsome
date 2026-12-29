/**
 * several tabs of one session: each is answered with its own page, whatever another one opened since - in a browser, on
 * a running app (see run.ts)
 */
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import crypto from "node:crypto";
import path from "node:path";
import puppeteer, { type Browser, type Page } from "puppeteer";

import { boot, connection, core, disconnect, get, hook, restoreConsole } from "./support.js";

const base = process.env.APP_URL!;
const account = { email: "tabs@example.com", password: crypto.randomUUID() };
const post: Record<"a" | "b", string> = { a: "", b: "" };
let app: ChildProcess;
let browser: Browser;
let namespace: string;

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

const evaluate = async (tab: Page, script: string) => await tab.evaluate(script);
const text = async (tab: Page, selector: string) => String(await evaluate(tab, `document.querySelector(${JSON.stringify(selector)})?.textContent ?? ""`));
const click = async (tab: Page, selector: string) => await evaluate(tab, `document.querySelector(${JSON.stringify(selector)}).click()`);
const clientUuid = async (tab: Page) => await evaluate(tab, `window.socket.config.client_uuid`) as string | null;

/**
 * opens an address in a tab and waits for the socket of its page
 */
async function open(address: string, tab?: Page): Promise<Page> {
    tab ??= await browser.newPage();
    await tab.goto(base + address, { waitUntil: "load" });
    await until(async () => (await clientUuid(tab)) !== null, `the socket of ${address}`);
    await pause(400);
    return tab;
}

/**
 * writes the title of the post of a tab and saves it
 */
async function save(tab: Page, title: string): Promise<void> {
    await evaluate(tab, `(() => {
        const element = document.querySelector('[name="title"]');
        element.value = ${JSON.stringify(title)};
        element.dispatchEvent(new Event("input", { bubbles: true }));
    })()`);
    await click(tab, "button.toggle-resource-update");
}

const getTitle = async (uuid: string) => (await connection.query<{ title: string }>("SELECT title FROM post WHERE uuid = $1", [uuid])).rows[0]!.title;

before(async function () {
    await boot();
    const role = get<{ uuid: string }>("role")[0]!;
    await hook["user/create"]({ first_name: "Tara", last_name: "Tabs", email: account.email, active: true, role_uuid: role.uuid, created_by: "setup" } as never);
    const { hash } = await import("../../scripts/shared/credential.js");
    await connection.query('UPDATE "user" SET password = $1 WHERE email = $2', [await hash(account.password), account.email]);
    await connection.query(`UPDATE setting SET data = data || '{"setup":{"complete":true,"link_confirmed":true,"language_confirmed":true}}' WHERE kind = 'core' AND type = 'status'`);
    // english is the default - german is offered as well
    const german = get<{ uuid: string; locale: string }>("country").find(item => item.locale === "de")!.uuid;
    await connection.query(`UPDATE setting SET data = jsonb_set(data, '{available}', data->'available' || to_jsonb($1::text)) || '{"method":"session"}' WHERE kind = 'core' AND type = 'language'`, [german]);
    for (const slug of ["one", "two"]) {
        await hook["page/create"]({ slug, title: slug, published: true, created_by: "setup", content: [{ type: "html", data: `
            <div id="area"><p id="shown">${slug} {{connection.request.query.topic}} {{site.url.path}} {{connection.request.locale}} {{show}}</p></div>
            <button id="show" {{on "click" "@hubsome/set" option-key="show" option-value="refreshed" option-query_selector="#area"}}>Show</button>` }] } as never);
    }
    for (const key of ["a", "b"] as const) {
        post[key] = (await hook["post/create"]({ slug: `post-${key}`, title: `Post ${key}`, published: true, content: [{ type: "html", data: "<p>Text</p>" }], created_by: "setup" } as never)).uuid;
    }
    await hook["file/file/create-directory"]({ name: "inner", path: "/", kind: "file", type: "directory", created_by: "setup" } as never);
    namespace = core.cache.core.get("setting").core.link.backend.namespace;
    restoreConsole();

    app = spawn(process.execPath, [path.resolve(import.meta.dirname, "../../index.js")], { env: process.env, stdio: "ignore" });
    browser = await puppeteer.launch({ args: ["--no-sandbox"], acceptInsecureCerts: true });
    const tab = await browser.newPage();
    await until(async () => (await tab.goto(`${base}/${namespace}/signin`))?.status() === 200 && (await tab.$("#signin-password")) !== null, "the app starts");
    await pause(1200);
    await tab.type("input[type=email]", account.email);
    await tab.type("#signin-password", account.password);
    await tab.keyboard.press("Enter");
    await until(async () => !tab.url().includes("signin"), "the dashboard opens");
    await tab.close();
});

after(async function () {
    await browser?.close();
    app?.kill();
    await disconnect();
    setImmediate(() => process.exit());
});

describe("two tabs of the website", function () {
    it("each refresh their own page, with its address and query", async function () {
        const one = await open("/one?topic=first&locale=en");
        const two = await open("/two?topic=second");
        await click(one, "#show");
        await until(async () => (await text(one, "#shown")).includes("refreshed"), "the first tab refreshes");
        assert.equal(await text(one, "#shown"), "one first /one en refreshed");
        // the temp value of the one is not in the other
        assert.equal((await text(two, "#shown")).trim(), "two second /two en");
        await click(two, "#show");
        await until(async () => (await text(two, "#shown")).includes("refreshed"), "the second tab refreshes");
        assert.equal(await text(two, "#shown"), "two second /two en refreshed");
        await Promise.all([one.close(), two.close()]);
    });

    it("keep their page when the time zone of a new visitor renders it again", async function () {
        const context = await browser.createBrowserContext();
        const address = ["/one", "/two", "/one?topic=x", "/two?topic=y"];
        // the first page gives the session its cookie, but no time zone yet
        const first = await context.newPage();
        await first.setJavaScriptEnabled(false);
        await first.goto(`${base}/one?locale=en`);
        const tab = await Promise.all(address.map(async item => {
            const page = await context.newPage();
            await page.goto(base + item, { waitUntil: "load" });
            return page;
        }));
        await pause(1500);
        for (const [index, page] of tab.entries()) {
            const [slug] = address[index]!.slice(1).split("?");
            assert.ok((await text(page, "#shown")).startsWith(slug!), `${address[index]} shows ${await text(page, "#shown")}`);
            // the listeners of a page stay, although others were opened before its socket was
            await click(page, "#show");
            await until(async () => (await text(page, "#shown")).includes("refreshed"), `${address[index]} refreshes`);
            assert.ok((await text(page, "#shown")).startsWith(slug!));
        }
        await context.close();
    });

    it("stay in their language", async function () {
        const german = await open("/one?locale=de");
        const english = await open("/two?locale=en");
        await click(german, "#show");
        await until(async () => (await text(german, "#shown")).includes("refreshed"), "the german tab refreshes");
        assert.match(await text(german, "#shown"), / de refreshed$/);
        await click(english, "#show");
        await until(async () => (await text(english, "#shown")).includes("refreshed"), "the english tab refreshes");
        assert.match(await text(english, "#shown"), / en refreshed$/);
        await Promise.all([german.close(), english.close()]);
    });

    it("keep their page after a lost connection", async function () {
        const one = await open("/one");
        const uuid = await clientUuid(one);
        const two = await open("/two");
        await evaluate(one, `window.socket.webSocket.close()`);
        await until(async () => (await clientUuid(one)) === null, "the connection is gone");
        await evaluate(one, `window.dispatchEvent(new Event("pageshow"))`);
        await until(async () => (await clientUuid(one)) !== null, "the page connects again");
        assert.equal(await clientUuid(one), uuid);
        await pause(400);
        await click(one, "#show");
        await until(async () => (await text(one, "#shown")).includes("refreshed"), "the page refreshes");
        assert.match(await text(one, "#shown"), /^one /);
        // also when the server did not notice the end of the connection yet
        await evaluate(one, `window.socket.connect()`);
        await until(async () => (await evaluate(one, `window.socket.config.handshake_complete`)) === true, "the page connects anew");
        await pause(400);
        assert.equal(await clientUuid(one), uuid);
        await evaluate(one, `document.querySelector("#shown").textContent = ""`);
        await click(one, "#show");
        await until(async () => (await text(one, "#shown")).startsWith("one "), "the page refreshes over the new connection");
        await Promise.all([one.close(), two.close()]);
    });

    it("are told apart when they come from the same html, and not given to another session", async function () {
        const one = await open("/one");
        const uuid = (await clientUuid(one))!;
        // what a socket opened with the uuid of this page is answered
        const ask = (tab: Page) => tab.evaluate(`new Promise(resolve => {
            const socket = new WebSocket(${JSON.stringify(`${base.replace("https", "wss")}/?client_uuid=${uuid}&document=other`)});
            socket.onopen = () => socket.send('3[{"namespace":"/"}]');
            socket.onmessage = event => { if (event.data.startsWith("3")) { resolve(JSON.parse(event.data.slice(1))[0].client_uuid); socket.close(); } };
        })`) as Promise<string>;
        assert.notEqual(await ask(one), uuid);
        const context = await browser.createBrowserContext();
        const foreign = await context.newPage();
        await foreign.goto(`${base}/two`, { waitUntil: "load" });
        assert.notEqual(await ask(foreign), uuid);
        await click(one, "#show");
        await until(async () => (await text(one, "#shown")).includes("refreshed"), "the page still refreshes");
        await context.close();
        await one.close();
    });
});

describe("two tabs of the backend", function () {
    it("each save their own post, also a second time", async function () {
        const a = await open(`/${namespace}/post/edit?uuid=${post.a}`);
        const b = await open(`/${namespace}/post/edit?uuid=${post.b}`);
        const title = (tab: Page) => evaluate(tab, `document.querySelector('[name="title"]').value`);
        for (const value of ["First change", "Second change"]) {
            await a.bringToFront();
            await save(a, value);
            await until(async () => (await getTitle(post.a)) === value, "the post is saved");
            await until(async () => (await evaluate(a, `document.querySelector("#overlay-status-success").matches(":popover-open")`)) === true, "the tab is refreshed");
            assert.equal(await title(a), value);
            assert.equal(await getTitle(post.b), "Post b");
            await pause(300);
        }
        assert.equal(await title(b), "Post b");
        await Promise.all([a.close(), b.close()]);
    });

    it("create a folder in the one they show", async function () {
        const root = await open(`/${namespace}/file?path=/`);
        const inner = await open(`/${namespace}/file?path=/inner`);
        await evaluate(root, `(() => {
            const form = document.querySelector("#overlay-directory-create");
            form.querySelector("[name=name]").value = "from-root";
            form.requestSubmit();
        })()`);
        const getPath = async () => (await connection.query<{ path: string }>("SELECT path FROM file WHERE name = 'from-root'")).rows[0]?.path;
        await until(async () => (await getPath()) !== undefined, "the folder is created");
        assert.equal(await getPath(), "/");
        await Promise.all([root.close(), inner.close()]);
    });
});
