/** the scripts and styles of the files beside the views of the backend, in a browser on a running app - see run.ts */
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import crypto from "node:crypto";
import path from "node:path";
import puppeteer, { type Browser, type Page } from "puppeteer";

import type { Role } from "@src/types/index.js";
import { boot, connection, createArticle, createKey, disconnect, get, hook, restoreConsole } from "./support.js";

const base = process.env.APP_URL!;
const account = { email: "admin@example.com", password: crypto.randomUUID() };
let app: ChildProcess;
let browser: Browser;
let page: Page;
let namespace: string;
let article: string;
let key: string;
let policy: string;
/** what went wrong in the pages - an error of a script, or one the content security policy blocked */
const failed: string[] = [];

const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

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
    await page.goto(`${base}/${namespace}${address}`, { waitUntil: "load" });
    await pause(1000);
}

// the code of the page is text, as the tests are compiled without the types of a browser
const evaluate = <T>(code: string) => page.evaluate(code) as Promise<T>;
const count = (selector: string) => evaluate<number>(`document.querySelectorAll(${JSON.stringify(selector)}).length`);
const viewScript = 'body > script[type=module][data-core-type="view"]';

before(async function () {
    await boot();
    const role = get<Role>("role").find(item => item.administrator)!.uuid;
    await hook["user/create"]({ first_name: "Ada", last_name: "Admin", email: account.email, active: true, role_uuid: role, created_by: "setup" } as never);
    const { hash } = await import("../../scripts/shared/credential.js");
    await connection.query('UPDATE "user" SET password = $1 WHERE email = $2', [await hash(account.password), account.email]);
    await connection.query(`UPDATE setting SET data = data || '{"setup":{"complete":true,"link_confirmed":true,"language_confirmed":true}}' WHERE kind = 'core' AND type = 'status'`);
    article = (await createArticle({ price: 10 })).uuid;
    key = (await createKey()).uuid;
    await hook["policy/create"]({ name: "Test", code: "test", active: true, created_by: "setup" } as never);
    policy = get<{ uuid: string; code: string }>("policy").find(item => item.code === "test")!.uuid;
    const { default: core } = await import("../../scripts/core/index.js");
    namespace = core.cache.core.get("setting").core.link.backend.namespace;
    restoreConsole();
    app = spawn(process.execPath, [path.resolve(import.meta.dirname, "../../index.js")], { env: process.env, stdio: "ignore" });
    browser = await puppeteer.launch({ args: ["--no-sandbox"], acceptInsecureCerts: true });
    page = await browser.newPage();
    page.on("pageerror", error => failed.push(`${page.url()}: ${String(error)}`));
    page.on("console", message => {
        if (/Content Security Policy/i.test(message.text())) {
            failed.push(`${page.url()}: ${message.text()}`);
        }
    });
    await until(async () => {
        const response = await page.goto(`${base}/${namespace}/signin`);
        return response?.status() === 200 && (await page.$("#signin-password")) !== null;
    }, "the app starts");
    await pause(1200);
    await page.type("input[type=email]", account.email);
    await page.type("#signin-password", account.password);
    await page.keyboard.press("Enter");
    await until(async () => !page.url().includes("signin"), "the backend opens");
});

after(async function () {
    await browser?.close();
    app?.kill();
    await disconnect();
    setImmediate(() => process.exit());
});

describe("the files beside the views of the backend", function () {
    it("open the overlay to restore a backup", async function () {
        await open("/backup");
        assert.equal(await count(viewScript), 1);
        await evaluate('document.querySelector("#toggle-backup-restore").click()');
        assert.equal(await evaluate('document.querySelector("#overlay-backup-restore").matches(":popover-open")'), true);
    });

    it("let the variants of an article be chosen once it has some", async function () {
        await open(`/article/edit?uuid=${article}`);
        assert.equal(await count("#article-select-container.disabled"), 1);
        await evaluate('document.querySelector("#article-update input[type=checkbox][name=version]").click()');
        assert.equal(await count("#article-select-container.disabled"), 0);
    });

    it("switch a column of the permissions of an api key", async function () {
        await open(`/api/edit?uuid=${key}`);
        assert.equal(await count('head > style[data-core-type="view"]'), 1);
        await until(async () => await count("[data-permission-all=resource_permission_read_]:not([hidden])") > 0, "the toggles are there");
        const state = await evaluate<boolean[]>(`(() => {
            const toggle = document.querySelector("[data-permission-all=resource_permission_read_]:not([hidden])");
            toggle.click();
            const row = toggle.closest("tr").nextElementSibling;
            return [toggle.checked, row.querySelector("input[name^=resource_permission_read_]").checked];
        })()`);
        assert.equal(state[0], state[1]);
    });

    it("keep a resource of a policy from being chosen twice", async function () {
        await open(`/policy/edit?uuid=${policy}&tab=rule`);
        assert.equal(await count(viewScript), 1);
        assert.ok(await count(".policy-item.placeholder select[name=filter_placeholder]") === 1);
    });

    it("select all items of a list, with the script of a partial", async function () {
        await open("/article");
        assert.equal(await count("body > script[type=module][data-content]"), 1);
        await evaluate('document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "a", ctrlKey: true, bubbles: true }))');
        assert.equal(await count(".resource-list.select .item input[name=select]:checked"), await count(".resource-list .item input[name=select]"));
        assert.equal(await evaluate('document.querySelector("#export-amount").textContent'), "1");
        // a click on a row checks it instead of opening it
        await evaluate('document.querySelector(".resource-list .item-link").click()');
        assert.equal(await evaluate('document.querySelector("#export-amount").textContent'), "0");
        await pause(300);
        assert.match(page.url(), /\/article$/);
    });

    it("run without an error on every page that has one", async function () {
        const role = get<Role>("role")[0]!.uuid;
        for (const address of ["", "/member-access", "/navigation", `/role/edit?uuid=${role}`, "/setting/system"]) {
            await open(address);
        }
        assert.deepEqual(failed, []);
    });
});
