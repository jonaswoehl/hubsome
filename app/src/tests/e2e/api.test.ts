/** the resources of an api key in the backend, on a running app - see run.ts */
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import crypto from "node:crypto";
import path from "node:path";
import puppeteer, { type Browser, type Page } from "puppeteer";

import type { Role } from "@src/types/index.js";
import { boot, connection, disconnect, get, hook, restoreConsole } from "./support.js";

const base = process.env.APP_URL!;
const password = crypto.randomUUID();
let app: ChildProcess;
let browser: Browser;
let page: Page;
let namespace: string;
let uuid: string;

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

// the code of the page is text, as the tests are compiled without the types of a browser
const evaluate = <T>(code: string) => page.evaluate(code) as Promise<T>;
const click = (selector: string) => evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);

/**
 * the state of the toggle of a column in the head of the area a resource belongs to
 */
async function getAll(resource: string, column: string): Promise<"on" | "off" | "part" | "hidden"> {
    return await evaluate(`(() => {
        let row = document.querySelector('[name="active_${resource}"]').closest("tr");
        while (!row.matches(".group")) {
            row = row.previousElementSibling;
        }
        const toggle = row.querySelector('[data-permission-all="${column}"]');
        toggle.id = "all-${resource}-${column}";
        return toggle.hidden ? "hidden" : toggle.indeterminate ? "part" : toggle.checked ? "on" : "off";
    })()`);
}

type StoredResource = Record<string, { active: boolean; permission: Record<string, boolean> }>;
async function getStored(): Promise<StoredResource> {
    const result = await connection.query<{ config: { resource: StoredResource } }>("SELECT config FROM api WHERE uuid = $1", [uuid]);
    return result.rows[0]!.config.resource;
}

before(async function () {
    await boot();
    const { hash } = await import("../../scripts/shared/credential.js");
    const role = get<Role>("role").find(item => item.administrator)!.uuid;
    await hook["user/create"]({ first_name: "Ada", last_name: "Api", email: "api@example.com", active: true, role_uuid: role, created_by: "setup" } as never);
    await connection.query('UPDATE "user" SET password = $1 WHERE email = $2', [await hash(password), "api@example.com"]);
    await connection.query(`UPDATE setting SET data = data || '{"setup":{"complete":true,"link_confirmed":true,"language_confirmed":true}}' WHERE kind = 'core' AND type = 'status'`);
    uuid = (await hook["api/create"]({ name: "Key", created_by: "setup" } as never) as { uuid: string }).uuid;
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
    await page.type("input[type=email]", "api@example.com");
    await page.type("#signin-password", password);
    await page.keyboard.press("Enter");
    await until(async () => !page.url().includes("signin"), "the backend opens");
    await page.goto(`${base}/${namespace}/api/edit?uuid=${uuid}&tab=resource`, { waitUntil: "load" });
    await pause(1200);
});

after(async function () {
    await browser?.close();
    app?.kill();
    await disconnect();
    setImmediate(() => process.exit());
});

describe("the toggles of an area of the resources", function () {
    it("show whether all, some or none of their column is on", async function () {
        assert.equal(await getAll("page", "active_"), "part");
        await click('[name="active_page"]');
        await click('[name="active_post"]');
        assert.equal(await getAll("page", "active_"), "off");
    });

    it("switch their column for the resources of the area only, which is saved", async function () {
        const before = await getStored();
        await click("#all-page-active_");
        assert.equal(await getAll("page", "active_"), "on");
        assert.equal(await getAll("page", "resource_permission_delete_"), "part");
        await click("#all-page-resource_permission_delete_");
        await click("#all-page-resource_permission_delete_");
        assert.equal(await getAll("page", "resource_permission_delete_"), "off");
        await click(".toggle-resource-update");
        await until(async () => (await getStored()).tag?.active === true, "the resources are stored");
        const stored = await getStored();
        for (const code of ["page", "post", "collection", "tag", "navigation", "section", "locale", "file"]) {
            assert.equal(stored[code]?.active, true, code);
            assert.ok(!stored[code]?.permission.delete, code);
        }
        assert.equal(stored.article?.active, before.article?.active);
        assert.equal(stored.article?.permission.delete, before.article?.permission.delete);
        assert.equal(stored.member?.active, before.member?.active);
    });
});
