/** the backend and the example shop in a browser, on a running app - see run.ts */
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import crypto from "node:crypto";
import path from "node:path";
import puppeteer, { type Browser, type Page } from "puppeteer";

import { boot, connection, createArticle, createPaymentMethod, disconnect, get, hook, restoreConsole } from "./support.js";

const base = process.env.APP_URL!;
const account = { email: "admin@example.com", password: crypto.randomUUID() };
let app: ChildProcess;
let browser: Browser;
let page: Page;
let namespace: string;
let pageUuid: string;
let recipe: { resource: string; uuid: string };
const blocked: string[] = [];

const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * waits until the page says so - the interface answers over a socket
 */
async function until(condition: () => Promise<boolean>, what: string): Promise<void> {
    for (let attempt = 0; attempt < 100; attempt++) {
        if (await condition().catch(() => false)) {
            return;
        }
        await pause(100);
    }
    assert.fail(`${what} - not within 10 seconds`);
}

/**
 * clicks an element by script - it may lie outside of the visible part. the code of the page is text, as the tests are compiled without the types of a browser
 */
const click = (selector: string) => page.evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
const text = async (selector: string) => String(await page.evaluate(`document.querySelector(${JSON.stringify(selector)})?.textContent ?? ""`));

/**
 * opens a page and waits for the runtime to have its listeners
 */
async function open(address: string): Promise<void> {
    await page.goto(base + address, { waitUntil: "load" });
    await pause(1200);
}

before(async function () {
    await boot();
    const role = get<{ uuid: string }>("role")[0]!;
    await hook["user/create"]({ first_name: "Ada", last_name: "Admin", email: account.email, active: true, role_uuid: role.uuid, created_by: "setup" } as never);
    const { hash } = await import("../../scripts/shared/credential.js");
    await connection.query('UPDATE "user" SET password = $1 WHERE email = $2', [await hash(account.password), account.email]);
    await connection.query(`UPDATE setting SET data = data || '{"setup":{"complete":true,"link_confirmed":true,"language_confirmed":true}}' WHERE kind = 'core' AND type = 'status'`);
    for (const slug of ["shop", "cart"]) {
        await hook["page/create"]({ slug, title: slug, published: true, content: [], created_by: "setup" } as never);
    }
    pageUuid = (await hook["page/create"]({ slug: "about", title: "About", published: true, content: [{ type: "html", data: "<p>One</p>" }], created_by: "setup" } as never)).uuid;
    await hook["resource/create"]({ code: "recipe", name: "Recipes", template: "shared", created_by: "setup", field: [{ resource: "recipe", code: "title", name: "Title", type: "text", created_by: "setup" }] } as never);
    recipe = {
        resource: get<{ uuid: string; code: string }>("resource").find(item => item.code === "recipe")!.uuid,
        uuid: (await hook["shared/create"]({ title: "Cake", created_by: "setup" } as never, "recipe")).uuid
    };
    await createArticle({ price: 10, stock: 5 });
    await createPaymentMethod("pre_payment");
    const { default: core } = await import("../../scripts/core/index.js");
    namespace = core.cache.core.get("setting").core.link.backend.namespace;
    restoreConsole();

    app = spawn(process.execPath, [path.resolve(import.meta.dirname, "../../index.js")], { env: process.env, stdio: "ignore" });
    browser = await puppeteer.launch({ args: ["--no-sandbox"], acceptInsecureCerts: true });
    page = await browser.newPage();
    page.on("console", message => {
        if (/Content Security Policy/i.test(message.text())) {
            blocked.push(message.text());
        }
    });
    await until(async () => {
        const response = await page.goto(`${base}/${namespace}/signin`);
        return response?.status() === 200 && (await page.$("#signin-password")) !== null;
    }, "the app starts");
});

after(async function () {
    await browser?.close();
    app?.kill();
    await disconnect();
    setImmediate(() => process.exit());
});

describe("the backend", function () {
    it("does not open without a signin, and lets a user in with the password", async function () {
        await page.goto(`${base}/${namespace}/page`);
        assert.match(page.url(), /signin/);
        await pause(1200);
        await page.type("input[type=email]", account.email);
        await page.type("#signin-password", account.password);
        await page.keyboard.press("Enter");
        await until(async () => !page.url().includes("signin"), "the dashboard opens");
    });

    it("saves a page, keeps the version before and brings it back", async function () {
        await open(`/${namespace}/page/edit?uuid=${pageUuid}`);
        await page.evaluate(`document.querySelector("input[name=title]").value = ""`);
        await page.type("input[name=title]", "About us");
        await page.click(".toggle-resource-update");
        const title = async () => (await connection.query<{ title: string }>("SELECT title FROM page WHERE uuid = $1", [pageUuid])).rows[0]!.title;
        await until(async () => (await title()) === "About us", "the page is saved");
        await open(`/${namespace}/page/edit?uuid=${pageUuid}&tab=revision`);
        await until(async () => (await page.$$("#revision section")).length === 2, "both versions are listed");
        await click("#revision section:last-of-type button.secondary");
        await until(async () => (await title()) === "About", "the first version is back");
    });

    it("keeps the versions of a custom resource once it is switched on", async function () {
        const value = async (column: string, table: string, uuid: string) => (await connection.query(`SELECT ${column} AS value FROM ${table} WHERE uuid = $1`, [uuid])).rows[0]!.value;
        const { resource, uuid } = recipe;
        await open(`/${namespace}/recipe/edit?uuid=${uuid}`);
        assert.equal((await page.$$(".content-slider")).length, 0);

        await open(`/${namespace}/resource/edit?uuid=${resource}`);
        assert.deepEqual(await page.evaluate(`[...document.querySelectorAll("select[name=template] option")].map(option => option.value)`), ["member", "shared"]);
        await click("#revision");
        await page.click(".toggle-resource-update");
        await until(async () => (await value("revision", "resource", resource)) === true, "the resource keeps versions");

        await open(`/${namespace}/recipe/edit?uuid=${uuid}`);
        await page.evaluate(`document.querySelector("input[name=title]").value = ""`);
        await page.type("input[name=title]", "Bread");
        await page.click(".toggle-resource-update");
        await until(async () => (await value("title", "recipe", uuid)) === "Bread", "the item is saved");
        await open(`/${namespace}/recipe/edit?uuid=${uuid}&tab=revision`);
        await until(async () => (await page.$$("#revision section")).length === 2, "both versions are listed");
        await click("#revision section:last-of-type button.outlined");
        await until(async () => (await text(".revision-diff")).includes("Cake"), "the difference is shown");
        await click("#revision section:last-of-type button.secondary");
        await until(async () => (await value("title", "recipe", uuid)) === "Cake", "the first version is back");
    });

    it("adds a date field, takes the time of the browser, and changes the id of the field with its values", async function () {
        await page.emulateTimezone("America/New_York");
        await open(`/${namespace}/field`);
        await page.evaluate(`(() => { const form = document.querySelector("#overlay-field-create"); form.querySelector("[name=resource]").value = "recipe"; form.querySelector("[name=type]").value = "date"; form.querySelector("[name=name]").value = "Served"; form.querySelector("[name=code]").value = "served"; form.requestSubmit(); })()`);
        const column = async (name: string) => (await connection.query("SELECT data_type FROM information_schema.columns WHERE table_name = 'recipe' AND column_name = $1", [name])).rows[0]?.data_type as string | undefined;
        await until(async () => (await column("served")) === "timestamp without time zone", "the field is created");

        await open(`/${namespace}/recipe/edit?uuid=${recipe.uuid}`);
        await open(`/${namespace}/recipe/edit?uuid=${recipe.uuid}`);
        assert.equal(await page.evaluate(`document.querySelector("input[name=served]").value`), "");
        await page.evaluate(`document.querySelector("input[name=served]").value = "2026-07-01T18:00"`);
        await page.click(".toggle-resource-update");
        const served = async (name: string) => (await connection.query(`SELECT "${name}" AS value FROM recipe WHERE uuid = $1`, [recipe.uuid])).rows[0]!.value?.toISOString();
        await until(async () => (await served("served")) === "2026-07-01T22:00:00.000Z", "the date is saved");
        await open(`/${namespace}/recipe/edit?uuid=${recipe.uuid}`);
        assert.equal(await page.evaluate(`document.querySelector("input[name=served]").value`), "2026-07-01T18:00");

        const { uuid } = (await connection.query("SELECT uuid FROM field WHERE resource = 'recipe' AND code = 'served'")).rows[0]!;
        await open(`/${namespace}/field/edit?uuid=${uuid}`);
        await page.evaluate(`document.querySelector("input[name=code]").value = "served_at"`);
        await page.click(".toggle-resource-update");
        await until(async () => (await column("served_at")) !== undefined, "the column is renamed");
        assert.equal(await served("served_at"), "2026-07-01T22:00:00.000Z");
        await open(`/${namespace}/recipe/edit?uuid=${recipe.uuid}`);
        assert.equal(await page.evaluate(`document.querySelector("input[name=served_at]").value`), "2026-07-01T18:00");
        await page.emulateTimezone("Europe/Berlin");
    });

    it("runs no script that was injected, and blocks none of its own", async function () {
        for (const address of ["", "/page", "/order", "/setting/core", "/setting/system", "/backup/plan", "/template"]) {
            await open(`/${namespace}${address}`);
        }
        assert.deepEqual(blocked, []);
        const ran = await page.evaluate(`(async () => {
            const element = document.createElement("div");
            element.innerHTML = '<img src=x onerror="window.injected = true">';
            document.body.append(element);
            await new Promise(resolve => setTimeout(resolve, 500));
            return "injected" in window;
        })()`);
        assert.equal(ran, false);
    });
});

describe("the example shop", function () {
    it("takes an order from the first click to the confirmation", async function () {
        const visitor = await browser.createBrowserContext();
        page = await visitor.newPage();
        await open("/en/shop");
        for (let count = 1; count <= 2; count++) {
            await click(".shop-item button");
            await until(async () => (await text(".shop-summary")).includes(`${count} items`), `the cart holds ${count}`);
        }
        await open("/en/cart");
        for (const [name, value] of Object.entries({ email: "buyer@example.com", invoice_name: "Kim", invoice_street: "Weg", invoice_street_number: "1", invoice_postal_code: "1", invoice_city: "Bonn" })) {
            await page.type(`[name=${name}]`, value);
        }
        await page.evaluate(`{
            const select = document.querySelector("[name=invoice_country]");
            select.value = [...select.options].find(option => option.value).value;
        }`);
        if (await page.$("[name=terms]")) {
            await click("[name=terms]");
        }
        await page.evaluate(`document.querySelector("form:has([name=invoice_name])").requestSubmit()`);
        await until(async () => (await page.$(".notice-success")) !== null, "the order is confirmed");
        const { rows } = await connection.query<{ email: string }>('SELECT email FROM "order" ORDER BY id DESC LIMIT 1');
        assert.equal(rows[0]?.email, "buyer@example.com");
    });
});

describe("the routes for machines", function () {
    const request = (address: string) => page.evaluate(async url => {
        const response = await fetch(url);
        return { status: response.status, text: await response.text() };
    }, address);

    it("serve the feed of the posts", async function () {
        assert.match((await request("/feed.xml")).text, /<feed xmlns/);
    });

    it("answer an api request without a key with its code", async function () {
        const { status, text } = await request("/api/order");
        assert.equal(status, 401);
        assert.equal(JSON.parse(text).code, "authorization_missing");
    });
});
