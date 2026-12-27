/** the permissions of a role (read, create, update, delete) in the backend, on a running app - see run.ts */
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
let admin: Page;
let editor: Page;
let namespace: string;
let role: string;
let pageUuid: string;
let componentPage: string;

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
async function open(page: Page, address: string): Promise<void> {
    await page.goto(`${base}/${namespace}${address}`, { waitUntil: "load" });
    await pause(1200);
}

/**
 * signs a user in, in a browser context of their own
 */
async function signin(email: string): Promise<Page> {
    const page = await (await browser.createBrowserContext()).newPage();
    await until(async () => {
        const response = await page.goto(`${base}/${namespace}/signin`);
        return response?.status() === 200 && (await page.$("#signin-password")) !== null;
    }, "the app starts");
    await pause(1200);
    await page.type("input[type=email]", email);
    await page.type("#signin-password", password);
    await page.keyboard.press("Enter");
    await until(async () => !page.url().includes("signin"), "the backend opens");
    return page;
}

// the code of the page is text, as the tests are compiled without the types of a browser
const evaluate = <T>(page: Page, code: string) => page.evaluate(code) as Promise<T>;
const visible = (page: Page, selector: string) => evaluate<boolean>(page, `(() => { const e = document.querySelector(${JSON.stringify(selector)}); return !!e && e.checkVisibility(); })()`);

/**
 * what is stored with the link between the role and the component of the pages
 */
async function getStored(): Promise<unknown> {
    const result = await connection.query<{ config: unknown }>("SELECT config FROM resource_has_resource WHERE source_resource_uuid = $1 AND target_resource_uuid = $2", [role, componentPage]);
    return result.rows[0]?.config;
}

/**
 * sets the permission of the role on the pages in the form of the role, as an administrator does
 */
async function setPermission(action: { create: boolean; update: boolean; delete: boolean }): Promise<void> {
    await open(admin, `/role/edit?uuid=${role}`);
    for (const [name, checked] of Object.entries(action)) {
        await evaluate(admin, `document.querySelector('[name="permission:${componentPage}:${name}"]').checked = ${checked}`);
    }
    await evaluate(admin, 'document.querySelector(".toggle-resource-update").click()');
    const expected = Object.values(action).every(Boolean) ? null : { permission: { read: true, ...action } };
    await until(async () => JSON.stringify(sort(await getStored())) === JSON.stringify(sort(expected)), "the permission is stored");
    await pause(500);
}

function sort(value: unknown): unknown {
    const permission = (value as { permission?: Record<string, boolean> } | null)?.permission;
    return permission ? Object.entries(permission).sort(([a], [b]) => a.localeCompare(b)) : null;
}

const getTitle = async () => (await connection.query<{ title: string }>("SELECT title FROM page WHERE uuid = $1", [pageUuid])).rows[0]?.title;

before(async function () {
    await boot();
    const component = get<{ uuid: string; code: string }>("component");
    componentPage = component.find(item => item.code === "page")!.uuid;
    role = (await hook["role/create"]({ code: "editor", name: "Editor", created_by: "setup" })).uuid;
    await hook["role/update"]({ uuid: role, code: "editor", name: "Editor", component: [componentPage], updated_by: "setup" });
    const { hash } = await import("../../scripts/shared/credential.js");
    const roleAdmin = get<Role>("role").find(item => item.administrator)!.uuid;
    for (const [email, roleUuid] of [["admin@example.com", roleAdmin], ["editor@example.com", role]] as const) {
        await hook["user/create"]({ first_name: "Eda", last_name: email, email, active: true, role_uuid: roleUuid, created_by: "setup" } as never);
        await connection.query('UPDATE "user" SET password = $1 WHERE email = $2', [await hash(password), email]);
    }
    await connection.query(`UPDATE setting SET data = data || '{"setup":{"complete":true,"link_confirmed":true,"language_confirmed":true}}' WHERE kind = 'core' AND type = 'status'`);
    pageUuid = (await hook["page/create"]({ slug: "about", title: "About", published: true, content: [{ type: "html", data: "<p>One</p>" }], created_by: "setup" } as never)).uuid;
    const { default: core } = await import("../../scripts/core/index.js");
    namespace = core.cache.core.get("setting").core.link.backend.namespace;
    restoreConsole();
    app = spawn(process.execPath, [path.resolve(import.meta.dirname, "../../index.js")], { env: process.env, stdio: "ignore" });
    browser = await puppeteer.launch({ args: ["--no-sandbox"], acceptInsecureCerts: true });
    admin = await signin("admin@example.com");
    editor = await signin("editor@example.com");
});

after(async function () {
    await browser?.close();
    app?.kill();
    await disconnect();
    setImmediate(() => process.exit());
});

describe("the permissions of a role", function () {
    it("shows a row for each component of the role, everything granted at first", async function () {
        await open(admin, `/role/edit?uuid=${role}`);
        assert.equal(await evaluate(admin, 'document.querySelectorAll("#role-permission [data-component]:not([hidden])").length'), 1);
        assert.equal(await evaluate(admin, `[...document.querySelectorAll('[name^="permission:${componentPage}:"]')].every(item => item.checked)`), true);
        assert.equal(await getStored(), null);
    });

    it("switches a permission for all components at once", async function () {
        const component = get<{ uuid: string; code: string }>("component");
        const uuid = ["page", "post"].map(code => component.find(item => item.code === code)!.uuid);
        const all = (action: string) => evaluate<{ checked: boolean; indeterminate: boolean }>(admin, `(({ checked, indeterminate }) => ({ checked, indeterminate }))(document.querySelector("[data-permission-all=${action}]"))`);
        const click = (selector: string) => evaluate(admin, `document.querySelector(${JSON.stringify(selector)}).click()`);
        const column = (action: string) => evaluate<boolean[]>(admin, `${JSON.stringify(uuid)}.map(item => document.querySelector('[name="permission:' + item + ':${action}"]').checked)`);
        await open(admin, `/role/edit?uuid=${role}`);
        // a component just added is part of it
        await click(`.multi-select:has([name=component]) .options .item[data-uuid="${uuid[1]}"] .name`);
        await until(async () => await evaluate<number>(admin, 'document.querySelectorAll("#role-permission [data-component]:not([hidden])").length') === 2, "the row of the component is shown");
        assert.deepEqual(await all("delete"), { checked: true, indeterminate: false });
        await click("[data-permission-all=delete]");
        assert.deepEqual(await column("delete"), [false, false]);
        assert.deepEqual(await column("update"), [true, true]);
        await click(`[name="permission:${uuid[0]}:delete"]`);
        assert.deepEqual(await all("delete"), { checked: false, indeterminate: true });
        await click("[data-permission-all=delete]");
        assert.deepEqual(await column("delete"), [true, true]);
        assert.deepEqual(await all("delete"), { checked: true, indeterminate: false });
    });

    it("locks the permissions while the role is an administrator", async function () {
        const locked = () => evaluate<boolean>(admin, 'document.querySelector("#role-permission .table-scroll").inert');
        await open(admin, `/role/edit?uuid=${role}`);
        assert.equal(await locked(), false);
        assert.equal(await visible(admin, ".permission-administrator"), false);
        await evaluate(admin, 'document.querySelector("input[name=administrator]").click()');
        assert.equal(await locked(), true);
        assert.equal(await visible(admin, ".permission-administrator"), true);
        await evaluate(admin, 'document.querySelector("input[name=administrator]").click()');
        assert.equal(await locked(), false);
        // the role of the setup is one
        await open(admin, `/role/edit?uuid=${get<Role>("role").find(item => item.administrator)!.uuid}`);
        assert.equal(await locked(), true);
        assert.equal(await visible(admin, ".permission-administrator"), true);
    });

    it("lets who may do everything save a page", async function () {
        await open(editor, `/page/edit?uuid=${pageUuid}`);
        assert.equal(await visible(editor, ".toggle-resource-update"), true);
        assert.equal(await visible(editor, ".resource-read-only"), false);
        await evaluate(editor, 'document.querySelector("input[name=title]").value = "Changed"; document.querySelector(".toggle-resource-update").click()');
        await until(async () => await getTitle() === "Changed", "the page is saved");
    });

    it("refuses to save on the server, also from a page opened before the right was taken", async function () {
        await open(editor, `/page/edit?uuid=${pageUuid}`);
        await setPermission({ create: false, update: false, delete: false });
        await evaluate(editor, 'document.querySelector("input[name=title]").value = "Forbidden"; document.querySelector(".toggle-resource-update")?.click()');
        await pause(1500);
        assert.equal(await getTitle(), "Changed");
    });

    it("shows a page as read only", async function () {
        await open(editor, `/page/edit?uuid=${pageUuid}`);
        assert.match(editor.url(), /page\/edit/);
        assert.equal(await visible(editor, ".resource-read-only"), true);
        assert.equal(await visible(editor, ".toggle-resource-update"), false);
        assert.equal(await visible(editor, "[popovertarget=overlay-page-delete]"), false);
        assert.equal(await evaluate(editor, 'document.querySelector("input[name=title]").disabled'), true);
        assert.equal(await evaluate(editor, 'document.querySelector("input[name=title]").value'), "Changed");
    });

    it("hides what the role may not do in the list", async function () {
        await open(editor, "/page");
        assert.equal(await visible(editor, ".resource-list .item"), true);
        assert.equal(await visible(editor, ".toggle-resource-create"), false);
        assert.equal(await visible(editor, "[popovertarget=overlay-page-import]"), false);
        assert.equal(await visible(editor, "[popovertarget^=overlay-page-delete]"), false);
        assert.equal(await visible(editor, "[popovertarget=overlay-page-export]"), true);
    });

    it("keeps the permission when the role is updated without one", async function () {
        const { default: core } = await import("../../scripts/core/index.js");
        await core.cache.core.initializeResource("role");
        await hook["role/update"]({ uuid: role, code: "editor", name: "Editor", component: [componentPage], updated_by: "setup" });
        assert.deepEqual(sort(await getStored()), sort({ permission: { read: true, create: false, update: false, delete: false } }));
    });

    it("gives single actions", async function () {
        await setPermission({ create: false, update: true, delete: false });
        await open(editor, `/page/edit?uuid=${pageUuid}`);
        assert.equal(await visible(editor, ".toggle-resource-update"), true);
        assert.equal(await visible(editor, "[popovertarget=overlay-page-delete]"), false);
        await evaluate(editor, 'document.querySelector("input[name=title]").value = "Again"; document.querySelector(".toggle-resource-update").click()');
        await until(async () => await getTitle() === "Again", "the page is saved");
    });
});
