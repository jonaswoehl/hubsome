/**
 * the background jobs as a user of the backend sees them: on every page, and also after the app was killed - in a
 * browser, on a running app (see run.ts)
 */
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import puppeteer, { type Browser, type ElementHandle, type Page } from "puppeteer";

import { boot, connection, core, disconnect, get, hook, restoreConsole } from "./support.js";

const { makePathAbsolute } = await import("../../scripts/file/utility.js");

const base = process.env.APP_URL!;
const account = { email: "job@example.com", password: crypto.randomUUID() };
const termCount = 400;
let app: ChildProcess;
let browser: Browser;
let ai: http.Server;
let tab: Page;
let namespace: string;

const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function until(condition: () => Promise<boolean>, what: string): Promise<void> {
    for (let attempt = 0; attempt < 300; attempt++) {
        if (await condition().catch(() => false)) {
            return;
        }
        await pause(100);
    }
    assert.fail(`${what} - not within 30 seconds`);
}

const evaluate = async <T>(script: string) => await tab.evaluate(script) as T;
const isShown = () => evaluate<boolean>(`document.querySelector("#background-job-indicator")?.hidden === false`);
const isListShown = () => evaluate<boolean>(`document.querySelector(".background-job-table").checkVisibility()`);
const getPercent = async () => parseInt(await evaluate<string>(`document.querySelector("#background-job-indicator .value").textContent`));
const startApp = () => spawn(process.execPath, [path.resolve(import.meta.dirname, "../../index.js")], { env: process.env, stdio: "ignore" });
const getTranslated = async () => Number((await connection.query<{ count: string }>("SELECT COUNT(*) FROM locale WHERE en LIKE 'Term %' AND de IS NOT NULL")).rows[0]!.count);

async function open(address: string): Promise<void> {
    await tab.goto(`${base}/${namespace}${address}`, { waitUntil: "load" });
    await until(() => evaluate<boolean>("window.socket.config.client_uuid !== null"), `the socket of ${address}`);
}

before(async function () {
    await boot();
    const role = get<{ uuid: string }>("role")[0]!;
    await hook["user/create"]({ first_name: "Jo", last_name: "Job", email: account.email, active: true, role_uuid: role.uuid, created_by: "setup" } as never);
    const { hash } = await import("../../scripts/shared/credential.js");
    await connection.query('UPDATE "user" SET password = $1 WHERE email = $2', [await hash(account.password), account.email]);
    await connection.query(`UPDATE setting SET data = data || '{"setup":{"complete":true,"link_confirmed":true,"language_confirmed":true}}' WHERE kind = 'core' AND type = 'status'`);
    const country = (locale: string) => get<{ uuid: string; locale: string }>("country").find(item => item.locale === locale)!.uuid;
    await connection.query("ALTER TABLE locale ADD COLUMN IF NOT EXISTS en text");
    await connection.query("UPDATE setting SET data = jsonb_set(data, '{available}', $1::jsonb) WHERE kind = 'core' AND type = 'language'", [JSON.stringify([country("en"), country("de")])]);
    await connection.query("INSERT INTO locale (uuid, en) SELECT gen_random_uuid(), 'Term ' || i FROM generate_series(1, $1::int) i", [termCount]);
    // a model that takes its time
    ai = http.createServer(async (req, res) => {
        const chunk: Buffer[] = [];
        for await (const item of req) {
            chunk.push(item as Buffer);
        }
        const prompt = String(JSON.parse(Buffer.concat(chunk).toString()).messages.at(-1).content);
        const text = JSON.parse(prompt.slice(prompt.lastIndexOf("\n[") + 1)) as { id: string; text: string }[];
        await pause(400);
        res.setHeader("content-type", "application/json");
        res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ translation: text.map(item => ({ id: item.id, text: `Begriff ${item.text}` })) }) } }], usage: {} }));
    }).listen(0, "127.0.0.1");
    await new Promise(resolve => ai.once("listening", resolve));
    const { port } = ai.address() as { port: number };
    await hook["ai_instance/create"]({ code: "test", name: "Test", type: "openai_compatible", base_url: `http://127.0.0.1:${port}/v1`, model: "test", active: true, created_by: "setup" } as never);
    namespace = core.cache.core.get("setting").core.link.backend.namespace;
    restoreConsole();

    app = startApp();
    browser = await puppeteer.launch({ args: ["--no-sandbox"], acceptInsecureCerts: true, defaultViewport: { width: 1440, height: 900 } });
    tab = await browser.newPage();
    await until(async () => (await tab.goto(`${base}/${namespace}/signin`))?.status() === 200 && (await tab.$("#signin-password")) !== null, "the app starts");
    await pause(1200);
    await tab.type("input[type=email]", account.email);
    await tab.type("#signin-password", account.password);
    await tab.keyboard.press("Enter");
    await until(async () => !tab.url().includes("signin"), "the dashboard opens");
});

after(async function () {
    await browser?.close();
    app?.kill();
    ai?.close();
    await disconnect();
    setImmediate(() => process.exit());
});

describe("the translation of every term", function () {
    it("runs in the background, shown on every page", async function () {
        await open("/ai/seo");
        assert.equal(await isShown(), false);
        await evaluate(`document.querySelector("#ai-translate .ai-translate button").click()`);
        await until(isShown, "the header shows the background job");
        await until(async () => await getPercent() > 0, "it goes on");
        const before = await getPercent();
        await open("/page");
        await until(isShown, "another page shows the background job as well");
        await until(async () => await getPercent() > before, "it goes on while the page is left");
        // where the header leads to: a tab of the system information
        await open("/me/background-job");
        assert.match(tab.url(), /\/setting\/system\?tab=background$/);
        assert.equal(await isListShown(), true);
        assert.equal(await evaluate("document.querySelectorAll('.background-job-table tr[data-background-job-uuid]').length"), 1);
        await until(async () => parseInt(await evaluate<string>("document.querySelector('.background-job-table .background-job-count').textContent")) > 0, "the page of the background jobs shows the progress");
        if (process.env.TEST_SCREENSHOT) {
            await tab.screenshot({ path: path.join(process.env.TEST_SCREENSHOT, "background-job.png") });
        }
    });

    it("goes on after the app was killed, without doing anything twice or leaving anything out", async function () {
        app.kill("SIGKILL");
        await new Promise(resolve => app.once("exit", resolve));
        const translated = await getTranslated();
        assert.ok(translated > 0 && translated < termCount, `${translated} terms were translated when it was killed`);
        app = startApp();
        await until(async () => (await tab.goto(`${base}/${namespace}/page`))?.status() === 200, "the app starts again");
        await until(isShown, "the header shows the background job again");
        await until(async () => await getTranslated() === termCount, "every term is translated");
        await until(() => evaluate<boolean>(`document.querySelector("#overlay-status-success").matches(":popover-open")`), "a message tells that it is done");
        assert.match(await evaluate<string>(`document.querySelector("#overlay-status-success .title").textContent`), /^(Alles Fehlende übersetzen|Translate everything missing) \(.+\): (fertig|done)\.$/);
        assert.equal(await isShown(), false);
        const { rows: [backgroundJob] } = await connection.query<{ status: string; done: number; total: number; failed: number }>("SELECT status, done, total, failed FROM background_job");
        assert.deepEqual([backgroundJob!.status, backgroundJob!.done, backgroundJob!.failed], ["done", backgroundJob!.total, 0]);
    });
});

describe("a background job on the page of the background jobs", function () {
    it("is cancelled with its button, and the page follows", async function () {
        await connection.query("UPDATE locale SET de = NULL WHERE en LIKE 'Term %'");
        app.kill();
        await new Promise(resolve => app.once("exit", resolve));
        app = startApp();
        await until(async () => (await tab.goto(`${base}/${namespace}/ai/seo`))?.status() === 200, "the app starts again");
        await open("/ai/seo");
        await evaluate(`document.querySelector("#ai-translate .ai-translate button").click()`);
        await until(isShown, "the header shows the background job");
        await open("/me/background-job");
        await until(() => evaluate<boolean>("document.querySelector('.background-job-table .background-job-action button') !== null"), "the background job can be cancelled");
        await evaluate("document.querySelector('.background-job-table .background-job-action button').click()");
        await until(async () => !await isShown(), "the header shows no background job anymore");
        await until(() => evaluate<boolean>("document.querySelector('.background-job-table .background-job-action button') === null"), "the page shows it as cancelled");
        assert.equal(await isListShown(), true);
        const { rows: [backgroundJob] } = await connection.query<{ status: string }>("SELECT status FROM background_job ORDER BY created_at DESC LIMIT 1");
        assert.equal(backgroundJob!.status, "cancelled");
        const count = await getTranslated();
        await pause(1000);
        assert.equal(await getTranslated(), count);
    });
});

describe("an upload", function () {
    it("is taken in and shows in the folder", async function () {
        const name = `background-job-${crypto.randomUUID().slice(0, 6)}`;
        const file = path.join(os.tmpdir(), `${name}.txt`);
        await fs.writeFile(file, "text");
        try {
            await open("/file?path=/");
            const input = (await tab.$("#overlay-file-create input[type=file]"))! as ElementHandle<any>;
            await input.uploadFile(file);
            await evaluate(`document.querySelector("#overlay-file-create").requestSubmit()`);
            await until(() => evaluate<boolean>(`document.querySelector("main").textContent.includes(${JSON.stringify(name)})`), "the file is in the folder");
            const { rows: [backgroundJob] } = await connection.query<{ status: string; code: string }>("SELECT code, status FROM background_job ORDER BY created_at DESC LIMIT 1");
            assert.deepEqual({ ...backgroundJob }, { code: "upload", status: "done" });
            await until(() => evaluate<boolean>(`!document.querySelector("#overlay-loading").classList.contains("visible")`), "the page is done loading");
        } finally {
            await fs.rm(file, { force: true });
            await fs.rm(makePathAbsolute(`/${name}.txt`, "file"), { force: true });
        }
    });
});
