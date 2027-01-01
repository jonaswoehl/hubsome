/** the backend and the example shop in a browser, on a running app - see run.ts */
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import crypto from "node:crypto";
import http from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import puppeteer, { type Browser, type Page } from "puppeteer";

import { boot, connection, createArticle, createKey, createPaymentMethod, disconnect, get, hook, restoreConsole } from "./support.js";

const base = process.env.APP_URL!;
const account = { email: "admin@example.com", password: crypto.randomUUID() };
let app: ChildProcess;
let browser: Browser;
let page: Page;
let namespace: string;
let pageUuid: string;
let tagUuid: string;
let token: string;
let draftUuid: string;
let markdownUuid: string;
let bannerUuid: string;
let sentUuid: string;
let slow: http.Server;
let project: { resource: string; uuid: string };
const blocked: string[] = [];
/** a text with what the editor of the text card does not keep when it is typed in it (numbers, an image, a table) */
const markdownSource = "## A __bold__ title\n\nA *text* with [a link](/about \"About\")\nand `code`\n\n1. One\n2. Two\n   - Nested\n\n![Image](/image.png) beside\n\nFor {{connection.request.site.title}}\n\n| a | b |\n|---|---|\n| c | d |\n\nLast";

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
 * closes the preview of the content - and waits for the config of the user to keep it closed, so the next page with an
 * editor opens without it
 */
async function closePreview(): Promise<void> {
    await click("[data-action=content-preview]");
    await until(async () => (await connection.query(`SELECT config->'layout'->'editor'->'preview'->>'mode' AS mode FROM "user" WHERE email = $1`, [account.email])).rows[0]?.mode === "off", "the config of the user keeps the preview closed");
}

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
    // english is the default - german is offered as well, told by the session instead of the address
    const german = get<{ uuid: string; locale: string }>("country").find(item => item.locale === "de")!.uuid;
    await connection.query(`UPDATE setting SET data = jsonb_set(data, '{available}', data->'available' || to_jsonb($1::text)) || '{"method":"session"}' WHERE kind = 'core' AND type = 'language'`, [german]);
    for (const slug of ["shop", "cart"]) {
        await hook["page/create"]({ slug, title: slug, published: true, content: [], created_by: "setup" } as never);
    }
    pageUuid = (await hook["page/create"]({ slug: "about", title: "About", published: true, content: [{ type: "html", data: "<p>One</p>" }], created_by: "setup" } as never)).uuid;
    draftUuid = (await hook["page/create"]({ slug: "draft", title: "Draft", published: false, content: [{ id: "savedcard01", type: "html", data: "<p>Saved text</p>" }, { id: "secondcard01", type: "markdown", data: "Second card" }, { id: "faqcard01", type: "faq", data: JSON.stringify({ item: [{ question: "First question", answer: [{ type: "markdown", data: "First answer" }] }, { question: "Second question", answer: [{ type: "markdown", data: "Second answer" }] }] }) }], created_by: "setup" } as never)).uuid;
    const createPartial = async (code: string, data: string) => (await hook["template/create"]({ type: "partial", kind: "site", code, name: code, content: [{ id: `${code}01`, type: "html", data }], created_by: "setup" } as never), get<{ uuid: string; code: string }>("template").find(item => item.code === code)!.uuid);
    bannerUuid = await createPartial("test_banner", '<p id="banner">Saved banner</p>');
    sentUuid = await createPartial("test_sent", '<p id="sent">Saved answer</p>');
    await hook["page/create"]({ slug: "banner", title: "Banner", published: true, content: [{ type: "html", data: '<p style="height: 3000px">{{connection.request.site.title}}</p>{{> test_banner}}' }], created_by: "setup" } as never);
    markdownUuid = (await hook["page/create"]({ slug: "markdown", title: "Markdown", published: true, content: [
        { id: "markdowncard1", type: "markdown-wysiwyg", data: markdownSource },
        { id: "markdowncard2", type: "quote", data: JSON.stringify({ quote: "A *quoted* text" }) },
        { id: "markdowncard3", type: "markdown", data: "First\n\n## Plain" }
    ], created_by: "setup" } as never)).uuid;
    // what an async block waits for - long enough for the page to be sent before
    slow = http.createServer((_request, response) => setTimeout(() => response.end("{}"), 500));
    await new Promise<void>(resolve => slow.listen(0, "127.0.0.1", resolve));
    for (const [code, color] of [["test_red", "rgb(200, 0, 0)"], ["test_green", "rgb(0, 100, 0)"], ["test_blue", "rgb(0, 0, 200)"]] as const) {
        await hook["template/create"]({ type: "partial", kind: "site", code, name: code, content: [{ id: `${code}01`, type: "html", data: `<p class="${code}">Text</p>` }, { id: `${code}02`, type: "css", data: `.${code} { color: ${color}; }` }], created_by: "setup" } as never);
    }
    await hook["page/create"]({ slug: "styled", title: "Styled", published: true, content: [{ type: "html", data: `{{> test_red}}{{> test_red}}
        <div id="area">{{#if show}}{{> test_green}}{{/if}}</div><div id="other">{{#unless show}}{{> test_red}}{{/unless}}</div>
        <button id="show" {{on "click" "@hubsome/set" option-key="show" option-value="1" option-query_selector="#area"}}>Show</button>
        {{#fetch "http://127.0.0.1:${(slow.address() as AddressInfo).port}"}}{{#unless @loading}}{{> test_blue}}{{/unless}}{{/fetch}}` }], created_by: "setup" } as never);
    // one whose css would apply to everything, with an async block as an outermost element
    await hook["template/create"]({ type: "partial", kind: "site", code: "test_scope", name: "test_scope", content: [{ id: "scope01", type: "html", data: `<p id="scope-first">Text</p>{{#fetch "http://127.0.0.1:${(slow.address() as AddressInfo).port}"}}{{#unless @loading}}<p id="scope-later"><b>Text</b></p>{{/unless}}{{/fetch}}` }, { id: "scope02", type: "css", data: "* { color: rgb(9, 8, 7); }" }], created_by: "setup" } as never);
    await hook["page/create"]({ slug: "scope", title: "Scope", published: true, content: [{ type: "html", data: `<p id="scope-before">Text</p>{{> test_scope}}<p id="scope-after">Text</p>` }], created_by: "setup" } as never);
    for (const [code, card] of [["test_tabs", { type: "tabs", data: JSON.stringify({ item: [{ title: "One", content: [{ type: "markdown", data: "First" }] }, { title: "Two", content: [{ type: "markdown", data: "Second" }] }] }) }], ["test_quote", { type: "quote", data: JSON.stringify({ quote: "Quote" }) }]] as const) {
        await hook["template/create"]({ type: "partial", kind: "site", code, name: code, content: [{ id: `${code}01`, ...card }], created_by: "setup" } as never);
    }
    await hook["page/create"]({ slug: "cards", title: "Cards", published: true, content: [{ type: "callout", data: JSON.stringify({ body: [{ type: "markdown", data: "Note" }] }) }, { type: "html", data: `
        <div id="area">{{#if show_cards}}{{> test_tabs}}{{/if}}</div>
        <button id="show" {{on "click" "@hubsome/set" option-key="show_cards" option-value="1" option-query_selector="#area"}}>Show</button>
        <div id="later">{{#fetch "http://127.0.0.1:${(slow.address() as AddressInfo).port}"}}{{#unless @loading}}{{> test_quote}}{{> test_tabs}}{{/unless}}{{/fetch}}</div>` }], created_by: "setup" } as never);
    await hook["resource/create"]({ code: "project", name: "Projects", template: "shared", created_by: "setup", field: [{ resource: "project", code: "title", name: "Title", type: "text", created_by: "setup" }] } as never);
    project = {
        resource: get<{ uuid: string; code: string }>("resource").find(item => item.code === "project")!.uuid,
        uuid: (await hook["shared/create"]({ title: "Garden", created_by: "setup" } as never, "project")).uuid
    };
    tagUuid = (await hook["tag/create"]({ name: "Tabs", slug: "tabs", published: true, description: [{ type: "tabs", data: JSON.stringify({ item: [{ title: "One", content: [{ type: "markdown", data: "First" }] }] }) }], created_by: "setup" } as never)).uuid;
    // the config of a key is changed in the cache - the app reads it from the database
    const key = await createKey();
    for (const resource of ["page", "tag"]) {
        key.config.resource[resource] = { ...key.config.resource[resource]!, active: true, permission: key.config.access.permission };
    }
    key.config.access.admin = true;
    await connection.query("UPDATE api SET config = $1 WHERE uuid = $2", [JSON.stringify(key.config), key.uuid]);
    token = (await hook["token/access/create"]({ api_uuid: key.uuid })).token;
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
    slow?.close();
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
        // the title is a field of the tab visibility - a field of a hidden tab takes no keys
        await open(`/${namespace}/page/edit?uuid=${pageUuid}&tab=visibility`);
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

    it("shows the content of the editor in its preview, without saving it and to its user only", async function () {
        const frame = "iframe[data-content-preview-frame]";
        const frameText = async () => String(await page.evaluate(`document.querySelector(${JSON.stringify(frame)})?.contentDocument?.body?.innerText ?? ""`));
        await open(`/${namespace}/page/edit?uuid=${draftUuid}`);
        await click("[data-action=content-preview]");
        await until(async () => (await frameText()).includes("Saved text"), "the preview shows the page, although it is not published");
        await page.evaluate(`{
            const field = document.querySelector(".editor-card[data-type=html] textarea.content");
            field.focus();
            field.setSelectionRange(field.value.length, field.value.length);
        }`);
        await page.keyboard.type(" Draft text");
        await until(async () => (await frameText()).includes("Draft text"), "the preview shows the change");
        const stored = (await connection.query("SELECT content FROM page WHERE uuid = $1", [draftUuid])).rows[0]!.content;
        assert.doesNotMatch(JSON.stringify(stored), /Draft text/);
        // another browser gets neither the draft nor the page, at the same address
        const address = String(await page.evaluate(`document.querySelector(${JSON.stringify(frame)}).contentWindow.location.href`));
        assert.match(decodeURIComponent(address), /@hubsome-content-preview/);
        const visitor = await browser.createBrowserContext();
        const other = await visitor.newPage();
        await other.goto(address);
        assert.doesNotMatch(await other.content(), /Draft text|Saved text/);
        await visitor.close();
        // closed again, as the config of the user keeps it open for the next item
        await closePreview();
        assert.equal(await page.evaluate(`document.querySelector("#slide-content").dataset.preview`), "off");
    });

    it("links a card of the preview with its card in the editor", async function (t) {
        const frame = "iframe[data-content-preview-frame]";
        // the outlines of the preview, drawn in a shadow root of the page it shows
        const overlay = `document.querySelector(${JSON.stringify(frame)})?.contentDocument?.querySelector("[data-hubsome-preview-card]")?.shadowRoot`;
        const outline = async () => await page.evaluate(`(() => {
            const [selected, , , label] = ${overlay}?.children ?? [];
            return { selected: selected?.style.display === "block" ? parseFloat(selected.style.top) : null, label: label?.style.display === "block" ? label.textContent : null };
        })()`) as { selected: number | null; label: string | null };
        // room for the editor and the preview beside it
        await page.setViewport({ width: 1440, height: 900 });
        t.after(async () => await page.setViewport({ width: 800, height: 600 }));
        await open(`/${namespace}/page/edit?uuid=${draftUuid}`);
        await click("[data-action=content-preview]");
        await until(async () => !!(await page.evaluate(`!!${overlay}`)), "the preview marks its cards");
        // where a text of the preview is on the screen - the iframe is scaled down, which the pointer of puppeteer
        // does not take into account within it
        const point = async (text: string) => await page.evaluate(`(() => {
            const frame = document.querySelector(${JSON.stringify(frame)});
            const rect = frame.getBoundingClientRect();
            const scale = rect.width / frame.offsetWidth;
            const element = [...frame.contentDocument.querySelectorAll("main *")].find(element => element.textContent.trim() === ${JSON.stringify(text)});
            const box = element.getBoundingClientRect();
            return { x: rect.left + (frame.clientLeft + box.left + box.width / 2) * scale, y: rect.top + (frame.clientTop + box.top + box.height / 2) * scale };
        })()`) as { x: number; y: number };
        const title = await page.evaluate(`document.querySelector('.editor-card[data-id="secondcard01"]').closest(".editor-card-container").querySelector(".editor-card-header .title").textContent.trim()`);
        // moved again each time, as the preview may load once more after it opened
        let second = { x: 0, y: 0 };
        await until(async () => {
            second = await point("Second card");
            await page.mouse.move(second.x, second.y - 2);
            await page.mouse.move(second.x, second.y);
            return (await outline()).label === title;
        }, "the card under the pointer shows its title");
        await page.mouse.click(second.x, second.y);
        await until(async () => !!(await page.evaluate(`document.querySelector('.editor-card[data-id="secondcard01"]').closest(".editor-card-container").classList.contains("content-preview-picked")`)), "the card is shown in the editor");
        const below = (await outline()).selected;
        assert.notEqual(below, null);
        // the card the user works on in the editor is outlined in the preview
        await page.focus('.editor-card[data-id="savedcard01"] textarea.content');
        await until(async () => { const { selected } = await outline(); return selected !== null && selected < below!; }, "the preview outlines the card of the editor");
        await closePreview();
    });

    it("edits a text of a card in the preview, written into its field", async function (t) {
        const frame = "iframe[data-content-preview-frame]";
        const overlay = `document.querySelector(${JSON.stringify(frame)})?.contentDocument?.querySelector("[data-hubsome-preview-card]")?.shadowRoot`;
        const inFrame = async (script: string) => await page.evaluate(`(() => { const document = window.document.querySelector(${JSON.stringify(frame)}).contentDocument; return ${script}; })()`);
        await page.setViewport({ width: 1440, height: 900 });
        t.after(async () => await page.setViewport({ width: 800, height: 600 }));
        await open(`/${namespace}/page/edit?uuid=${draftUuid}`);
        await click("[data-action=content-preview]");
        await until(async () => !!(await page.evaluate(`!!${overlay}`)), "the preview marks its cards");
        // the marks of the texts are taken out of the page
        assert.equal(await inFrame(`document.documentElement.outerHTML.includes("\\u{E0001}")`), false);
        const point = async () => await inFrame(`(() => {
            const frame = window.document.querySelector(${JSON.stringify(frame)});
            const rect = frame.getBoundingClientRect();
            const scale = rect.width / frame.offsetWidth;
            const element = [...document.querySelectorAll("summary")].find(element => element.textContent.startsWith("Second question"));
            element.scrollIntoView({ block: "center" });
            const box = element.getBoundingClientRect();
            return { x: rect.left + (frame.clientLeft + box.left + 4) * scale, y: rect.top + (frame.clientTop + box.top + box.height / 2) * scale };
        })()`) as { x: number; y: number };
        // the label names the field, with the entry of the list
        let target = { x: 0, y: 0 };
        await until(async () => {
            target = await point();
            await page.mouse.move(target.x, target.y - 2);
            await page.mouse.move(target.x, target.y);
            return / › .* 2 › /.test(String(await page.evaluate(`${overlay}.children[3].textContent`)));
        }, "the text under the pointer shows its field");
        await page.mouse.click(target.x, target.y);
        await until(async () => (await inFrame(`document.activeElement?.getAttribute("contenteditable")`)) === "plaintext-only", "the text is edited in the preview");
        // the question opens on a click on it on the website - not while its text is edited
        assert.equal(await inFrame(`document.querySelectorAll("details[open]").length`), 0);
        await page.keyboard.press("End");
        await page.keyboard.type(" edited");
        const field = `document.querySelector(${JSON.stringify(`.editor-card[data-id="faqcard01"] [data-field-path='["item",1,"question"]'] input`)})`;
        await until(async () => (await page.evaluate(`${field}.value`)) === "Second question edited", "the field of the editor gets the text");
        await page.keyboard.press("Enter");
        await until(async () => (await inFrame(`!document.querySelector("[contenteditable]") && [...document.querySelectorAll("summary")].some(element => element.textContent === "Second question edited")`)) === true, "the preview shows the text once it is left");
        assert.match(String(await page.evaluate(`document.querySelector('.editor-card[data-id="faqcard01"] > input.data-card').value`)), /Second question edited/);
        const stored = (await connection.query("SELECT content FROM page WHERE uuid = $1", [draftUuid])).rows[0]!.content;
        assert.doesNotMatch(JSON.stringify(stored), /edited/);
        await closePreview();
    });

    it("edits a text in markdown in the preview, block by block - the rest of its source stays as it is", async function (t) {
        const frame = "iframe[data-content-preview-frame]";
        const inFrame = async (script: string) => await page.evaluate(`(() => { const window = globalThis.document.querySelector(${JSON.stringify(frame)}).contentWindow; const document = window.document; return ${script}; })()`);
        const find = (text: string) => `[...document.querySelectorAll("main :is(h2, p, li, li span)")].filter(element => element.textContent.trim().startsWith(${JSON.stringify(text)})).at(-1)`;
        const value = async (id: string) => String(await page.evaluate(`document.querySelector('.editor-card[data-id="${id}"] > input.data-card').value`));
        const editing = async () => await inFrame(`document.activeElement?.getAttribute("contenteditable") === "plaintext-only"`);
        // a click on the text, the caret at its end
        const edit = async (text: string) => {
            await until(async () => {
                await inFrame(`${find(text)}.click()`);
                return await editing() === true;
            }, `${text} is edited`);
            await inFrame(`window.getSelection().selectAllChildren(document.activeElement) ?? window.getSelection().collapseToEnd()`);
        };
        const leave = async () => {
            await inFrame(`document.activeElement.blur()`);
            await until(async () => await editing() === false, "the text is left");
        };
        await page.setViewport({ width: 1440, height: 900 });
        t.after(async () => await page.setViewport({ width: 800, height: 600 }));
        await open(`/${namespace}/page/edit?uuid=${markdownUuid}`);
        await click("[data-action=content-preview]");
        await until(async () => (await inFrame(`!!document.querySelector("[data-hubsome-preview-card]")`)) === true, "the preview marks its cards");
        assert.equal(await inFrame(`document.documentElement.outerHTML.includes("\\u{E0001}")`), false);

        // the lines marked in the editor - null without
        const marked = async () => await page.evaluate(`[...(CSS.highlights.get("content-preview-block") ?? [])][0]?.toString() ?? null`);
        // the formatting stays, what is typed is no formatting
        let source = markdownSource;
        await edit("A bold title");
        assert.equal(await marked(), "A bold title");
        await page.keyboard.type(" #1 2 * 3 * ");
        await until(async () => String(await marked()).startsWith("A bold title #1"), "the mark keeps up with the text");
        await leave();
        source = source.replace("title", "title #1 2 * 3 *");
        assert.equal(await value("markdowncard1"), source);
        // the next one at once - its source moved
        await edit("A text with a link");
        await page.keyboard.type(" end");
        await leave();
        source = source.replace("`code`", "`code end`");
        assert.equal(await value("markdowncard1"), source);
        // entries of a list, one with a list within it
        await edit("Two");
        await page.keyboard.type("!");
        await leave();
        source = source.replace("Two", "Two!");
        await edit("Nested");
        await page.keyboard.type("?");
        await leave();
        source = source.replace("Nested", "Nested?");
        assert.equal(await value("markdowncard1"), source);
        await until(async () => String(await inFrame(`document.querySelector("main h2").innerHTML`)) === "A <strong>bold</strong> title #1 2 * 3 *", "the preview is loaded again");
        // enter adds an entry to a list, with what is after the caret - and the numbers after it go on
        await edit("One");
        await page.keyboard.press("Enter");
        await page.keyboard.type("Between");
        await page.keyboard.press("Enter");
        await page.keyboard.type("Half");
        for (const _ of "lf") {
            await page.keyboard.press("ArrowLeft");
        }
        await page.keyboard.press("Enter");
        source = source.replace("1. One\n2. Two!", "1. One\n2. Between\n3. Ha\n4. lf\n5. Two!");
        assert.equal(await value("markdowncard1"), source);
        // the list within an entry goes along
        await edit("Two!");
        await page.keyboard.press("Enter");
        await page.keyboard.type("Six");
        source = source.replace("5. Two!", "5. Two!\n6. Six");
        assert.equal(await value("markdowncard1"), source);
        // an empty one is taken out: by enter, and by backspace, which goes on in the one before
        await edit("Nested?");
        await page.keyboard.press("Enter");
        assert.equal(await value("markdowncard1"), source.replace("- Nested?", "- Nested?\n   - "));
        await page.keyboard.press("Enter");
        await until(async () => await editing() === false, "the list is left");
        assert.equal(await value("markdowncard1"), source);
        await edit("Between");
        await page.keyboard.press("Enter");
        await page.keyboard.press("Backspace");
        await page.keyboard.type("!");
        await leave();
        source = source.replace("Between", "Between!");
        assert.equal(await value("markdowncard1"), source);
        await until(async () => await inFrame(`[...document.querySelectorAll("main ol > li")].map(element => element.innerText.split("\\n")[0].trim()).join()`) === "One,Between!,Ha,lf,Two!,Six", "the preview shows the entries");
        // markdown that is typed becomes its formatting, with the closing characters added
        await edit("Six");
        await page.keyboard.type(" **b** *i* `c` [l](/about) n");
        assert.equal(await inFrame(`document.activeElement.innerHTML.replace(/\\u200b|<br>/g, "")`), 'Six <strong>b</strong> <em>i</em> <code>c</code> <a href="/about">l</a> n');
        await page.keyboard.press("Enter");
        // it is shown from its first letter on - and left by its closing characters, the arrow or the shortcut
        const shown = async () => String(await inFrame(`document.activeElement.innerHTML.replace(/\\u200b|<br>/g, "").replaceAll("&nbsp;", " ")`));
        await page.keyboard.type("**li");
        assert.equal(await shown(), "<strong>li</strong>");
        await page.keyboard.type("ve** a *b");
        await page.keyboard.press("ArrowRight");
        await page.keyboard.type(" c ");
        const shortcut = async (key: "b" | "i") => {
            await page.keyboard.down("Control");
            await page.keyboard.press(key);
            await page.keyboard.up("Control");
        };
        await shortcut("b");
        await page.keyboard.type("d");
        await shortcut("b");
        await page.keyboard.type(" e");
        assert.equal(await shown(), "<strong>live</strong> a <em>b</em> c <strong>d</strong> e");
        assert.ok((await value("markdowncard1")).includes("7. **live** a *b* c **d** e\n"));
        // all of it at once, and taken away again
        await page.keyboard.down("Shift");
        await page.keyboard.press("ArrowLeft");
        await page.keyboard.up("Shift");
        await shortcut("i");
        assert.ok((await value("markdowncard1")).includes("c **d** *e*\n"));
        await shortcut("i");
        assert.ok((await value("markdowncard1")).includes("c **d** e\n"));
        await inFrame(`document.activeElement.replaceChildren()`);
        await page.keyboard.type("**open");
        await page.keyboard.press("Enter");
        await page.keyboard.type("it's");
        await leave();
        source = source.replace("6. Six", "6. Six **b** *i* `c` [l](/about) n\n7. **open**\n8. it's");
        assert.equal(await value("markdowncard1"), source);
        // an empty entry of the card can be written in the preview, or taken out
        const write = async (text: string) => await page.evaluate(`document.querySelector('.editor-card[data-id="markdowncard3"]').dispatchEvent(new CustomEvent("editor-card-text", { detail: { path: [], text: ${JSON.stringify(text)}, done: true } }))`);
        const plain = await value("markdowncard3");
        await page.evaluate(`document.querySelector('.editor[data-name="content"]').dispatchEvent(new Event("pointerdown", { bubbles: true }))`);
        await write("1. x1\n2. \n3. \n4. x4");
        const empty = `[...document.querySelectorAll("main li")].find(element => !element.textContent.trim() && element.querySelector("br"))`;
        for (const [key, result] of [["y", "1. x1\n2. y\n3. \n4. x4"], ["Backspace", "1. x1\n2. y\n3. x4"]] as const) {
            await until(async () => {
                await inFrame(`${empty}.click()`);
                return await editing() === true;
            }, "the empty entry is edited");
            await page.keyboard.press(key);
            await leave();
            assert.equal(await value("markdowncard3"), result);
        }
        await write(plain);
        await until(async () => await inFrame(`!${find("x4")}`) === true, "the preview shows the text again");
        // enter takes any other text, escape keeps the one it had
        await edit("Last");
        await page.keyboard.press("Enter");
        await until(async () => await editing() === false, "the text is left");
        await edit("Last");
        await page.keyboard.type(" gone");
        await until(async () => (await value("markdowncard1")).endsWith("Last gone"), "the editor gets each change");
        await page.keyboard.press("Escape");
        await until(async () => await editing() === false, "the text is left");
        assert.equal(await value("markdowncard1"), source);

        // one with an image or an expression shows the card in the editor instead
        for (const [text, line] of [["beside", "Image beside"], ["For ", "For {{connection.request.site.title}}"]] as const) {
            await page.evaluate(`document.querySelector(".content-preview-picked")?.classList.remove("content-preview-picked")`);
            await inFrame(`${find(text)}.click()`);
            await until(async () => !!(await page.$(".editor-card-container.content-preview-picked")), "the card is shown in the editor");
            assert.equal(await editing(), false);
            assert.equal(String(await marked()).replace("!", ""), line);
            // the line is in view, and marked for a moment
            await until(async () => await page.evaluate(`(() => {
                const rect = [...CSS.highlights.get("content-preview-block")][0].getBoundingClientRect();
                const column = document.querySelector("#slide-content").firstElementChild.getBoundingClientRect();
                return rect.top >= column.top && rect.bottom <= column.bottom;
            })()`) === true, "the line is in view");
        }
        await until(async () => await marked() === null, "the mark is gone");
        // a field of a card with fields, and the card of markdown as it is typed
        await edit("A quoted text");
        await page.keyboard.type(".");
        await leave();
        assert.equal(JSON.parse(await value("markdowncard2")).quote, "A *quoted* text.");
        assert.match(String(await page.evaluate(`document.querySelector('.editor-card[data-id="markdowncard2"] .editor-form-wysiwyg .content').innerHTML`)), /A <i>quoted<\/i> text\./);
        assert.equal(await marked(), "A quoted text.");
        await edit("Plain");
        await page.keyboard.type(" text");
        // the card of markdown marks the whole line of its source
        assert.equal(await marked(), "## Plain text");
        await leave();
        assert.equal(await value("markdowncard3"), "First\n\n## Plain text");
        assert.equal(await page.evaluate(`document.querySelector('.editor-card[data-id="markdowncard3"] textarea').value`), "First\n\n## Plain text");
        assert.equal(JSON.parse(String(await page.evaluate(`document.querySelector('input[type=hidden][name="content"]').value`)))[0].data, source);
        await closePreview();
    });

    it("stays at the preview on a small screen, until the title of a card is clicked", async function (t) {
        const frame = "iframe[data-content-preview-frame]";
        const inFrame = async (script: string) => await page.evaluate(`(() => { const window = globalThis.document.querySelector(${JSON.stringify(frame)}).contentWindow; const document = window.document; return ${script}; })()`);
        const top = async () => Number(await page.evaluate(`document.querySelector(${JSON.stringify(frame)}).getBoundingClientRect().top`));
        await page.setViewport({ width: 390, height: 800 });
        t.after(async () => await page.setViewport({ width: 800, height: 600 }));
        await open(`/${namespace}/page/edit?uuid=${markdownUuid}`);
        await click("[data-action=content-preview]");
        await until(async () => (await inFrame(`!!document.querySelector("[data-hubsome-preview-card]")`)) === true, "the preview marks its cards");
        await page.evaluate(`document.querySelector(".content-preview").scrollIntoView({ behavior: "instant" })`);
        await pause(800);
        const before = await top();
        // a text is edited, a card is outlined only
        await inFrame(`document.querySelector("main h2").click()`);
        await until(async () => (await inFrame(`document.activeElement.getAttribute("contenteditable")`)) === "plaintext-only", "the text is edited in the preview");
        await page.keyboard.type("x");
        await page.keyboard.press("Enter");
        await inFrame(`document.querySelector("main table").click()`);
        await pause(1000);
        assert.ok(Math.abs(await top() - before) < 5);
        assert.equal(await page.$(".content-preview-picked"), null);
        await until(async () => {
            await inFrame(`document.querySelector("main table").dispatchEvent(new window.MouseEvent("mouseover", { bubbles: true }))`);
            await inFrame(`document.querySelector("[data-hubsome-preview-card]").shadowRoot.querySelector("button").click()`);
            return !!(await page.$(".editor-card-container.content-preview-picked"));
        }, "the title shows the card in the editor");
        await until(async () => await top() > before + 50, "the editor is in view");
        await closePreview();
    });

    it("shows the preview in the default language, the website stays in the one it is read in", async function () {
        const frame = "iframe[data-content-preview-frame]";
        const language = async () => String(await page.evaluate(`document.documentElement.lang`));
        const inFrame = async (script: string) => await page.evaluate(`(() => { const document = window.document.querySelector(${JSON.stringify(frame)})?.contentDocument; return ${script}; })()`);
        await open("/about?locale=de");
        assert.equal(await language(), "de");
        await open(`/${namespace}/page/edit?uuid=${draftUuid}`);
        await click("[data-action=content-preview]");
        await until(async () => (await inFrame(`!!document.querySelector("[data-hubsome-preview-card]")`)) === true, "the preview marks its cards");
        assert.equal(await inFrame(`document.documentElement.lang`), "en");
        await closePreview();
        await open("/about");
        assert.equal(await language(), "de");
        await open("/about?locale=en");
    });

    it("shows a partial on the page that includes it, linked with the editor", async function () {
        const frame = "iframe[data-content-preview-frame]";
        const inFrame = async (script: string) => await page.evaluate(`(() => { const window = globalThis.document.querySelector(${JSON.stringify(frame)}).contentWindow; const document = window.document; return ${script}; })()`);
        const write = async (html: string) => await page.evaluate(`(() => {
            const id = JSON.parse(document.querySelector('input[type=hidden][name="content"]').value)[0].id;
            document.querySelector('input[type=hidden][name="content"]').value = JSON.stringify([{ id, type: "html", data: ${JSON.stringify(html)} }]);
            document.querySelector("[data-content-preview-trigger]").dispatchEvent(new Event("input"));
        })()`);
        await open(`/${namespace}/template/edit?uuid=${bannerUuid}`);
        await click("[data-action=content-preview]");
        await until(async () => (await inFrame(`document.querySelector("#banner")?.textContent`)) === "Saved banner", "the preview shows the partial");
        assert.equal(await inFrame(`window.location.pathname`), "/banner");
        assert.equal(Number(await inFrame(`document.querySelectorAll("link[rel=stylesheet]").length`)) > 0, true);
        // it is far down on the page - and picks its card in the editor
        await until(async () => Number(await inFrame(`window.scrollY`)) > 500, "the preview scrolls to the partial");
        // (by its title, as a click on the card leaves the preview in view on a small screen)
        await inFrame(`document.querySelector("#banner").dispatchEvent(new window.MouseEvent("mouseover", { bubbles: true }))`);
        await inFrame(`document.querySelector("[data-hubsome-preview-card]").shadowRoot.querySelector("button").click()`);
        await until(async () => !!(await page.$(".editor-card-container.content-preview-picked")), "the card is shown in the editor");
        await write('<p id="banner">Draft on {{connection.request.site.title}}</p>');
        await until(async () => (await inFrame(`document.querySelector("#banner")?.textContent`)) === "Draft on Banner", "the preview shows the draft with the data of the page");
        // with a css card of the draft
        await page.evaluate(`(() => {
            const input = document.querySelector('input[type=hidden][name="content"]');
            input.value = JSON.stringify([...JSON.parse(input.value), { id: "bannercss01", type: "css", data: "#banner { color: rgb(1, 2, 3); }" }]);
            document.querySelector("[data-content-preview-trigger]").dispatchEvent(new Event("input"));
        })()`);
        await until(async () => (await inFrame(`window.getComputedStyle(document.querySelector("#banner")).color`)) === "rgb(1, 2, 3)", "the preview shows the css of the draft");
        // the website keeps the saved one, also for the session of the user
        const visited = String(await page.evaluate(`fetch("/banner").then(response => response.text())`));
        assert.match(visited, /Saved banner/);
        // a partial that can not be rendered shows why
        await write("{{#if}");
        await until(async () => /Parse error/.test(String(await inFrame(`document.body.textContent`))), "the preview shows the error");
        // one no page shows is on its own in the layout of the theme
        await open(`/${namespace}/template/edit?uuid=${sentUuid}`);
        await until(async () => (await inFrame(`document.querySelector("#sent")?.textContent`)) === "Saved answer", "the preview shows the partial on its own");
        assert.equal(Number(await inFrame(`document.querySelectorAll("link[rel=stylesheet]").length`)) > 0, true);
        await closePreview();
    });

    it("gives a page the css of the partials it shows, also of those that come later", async function () {
        const style = async () => await page.evaluate(`[...document.querySelectorAll("style[data-partial]")].map(style => (style.parentElement === document.head ? "" : "body:") + style.dataset.partial).sort()`);
        const color = async (selector: string) => await page.evaluate(`(() => { const element = document.querySelector(${JSON.stringify(selector)}); return element ? getComputedStyle(element).color : null; })()`);
        assert.doesNotMatch(String(await page.evaluate(`fetch("/about").then(response => response.text())`)), /data-partial/);
        const source = String(await page.evaluate(`fetch("/styled").then(response => response.text())`));
        assert.equal(source.split('data-partial="test_red"').length, 2);
        assert.doesNotMatch(source, /test_green|data-partial="test_blue"/);
        await open("/styled");
        assert.equal(await color(".test_red"), "rgb(200, 0, 0)");
        // one an async block shows
        await until(async () => (await color(".test_blue")) === "rgb(0, 0, 200)", "the async block has its css");
        assert.deepEqual(await style(), ["test_blue", "test_red"]);
        // one a refresh of a part shows - the css of the others stays
        await click("#show");
        await until(async () => (await color("#area .test_green")) === "rgb(0, 100, 0)", "the refreshed part has its css");
        assert.deepEqual(await style(), ["test_blue", "test_green", "test_red"]);
        assert.equal(await color("#other .test_red"), "rgb(200, 0, 0)");
        assert.equal(await color(".test_blue"), "rgb(0, 0, 200)");
    });

    it("applies the css of a partial to the partial only, also in an async block", async function () {
        const color = async (selector: string) => await page.evaluate(`(() => { const element = document.querySelector(${JSON.stringify(selector)}); return element ? getComputedStyle(element).color : null; })()`);
        await open("/scope");
        assert.equal(await color("#scope-first"), "rgb(9, 8, 7)");
        await until(async () => (await color("#scope-later b")) === "rgb(9, 8, 7)", "the async block is within the scope");
        for (const selector of ["body", "#scope-before", "#scope-after"]) {
            assert.notEqual(await color(selector), "rgb(9, 8, 7)");
        }
    });

    it("gives a page the styles and scripts of the cards it shows, also of those that come later", async function () {
        const names = async (tag: string) => await page.evaluate(`[...document.querySelectorAll("${tag}[data-card]")].map(item => (item.closest("main") ? "main:" : "") + item.dataset.card).sort()`);
        assert.doesNotMatch(String(await page.evaluate(`fetch("/about").then(response => response.text())`)), /data-card|hubsome[-:]editor-card-asset/);
        const source = String(await page.evaluate(`fetch("/cards").then(response => response.text())`));
        assert.deepEqual(Array.from(source.matchAll(/ data-card="([^"]+)"/g), match => match[1]), ["callout"]);
        assert.doesNotMatch(source, /hubsome[-:]editor-card-asset/);
        await open("/cards");
        assert.equal(await page.evaluate(`getComputedStyle(document.querySelector(".hs-callout")).borderLeftWidth`), "4px");
        // the ones an async block shows - its script runs
        await until(async () => (await page.$("#later .hs-tabs-ready")) !== null, "the tabs of the async block work");
        assert.deepEqual(await names("style"), ["callout", "quote", "tabs"]);
        assert.deepEqual(await names("script"), ["tabs"]);
        // the ones a refresh shows - with the script that is there already
        await click("#show");
        await until(async () => (await page.$("#area .hs-tabs-ready")) !== null, "the tabs of the refreshed part work");
        assert.deepEqual(await names("script"), ["tabs"]);
        assert.deepEqual(await names("style"), ["callout", "quote", "tabs"]);
        // how hubsome finds the cards is nothing the browser gets to see
        assert.doesNotMatch(await page.content(), /hubsome[-:]editor-card-asset/);
    });

    it("keeps the versions of a custom resource once it is switched on", async function () {
        const value = async (column: string, table: string, uuid: string) => (await connection.query(`SELECT ${column} AS value FROM ${table} WHERE uuid = $1`, [uuid])).rows[0]!.value;
        const { resource, uuid } = project;
        await open(`/${namespace}/project/edit?uuid=${uuid}`);
        assert.equal((await page.$$(".content-slider")).length, 0);

        await open(`/${namespace}/resource/edit?uuid=${resource}`);
        assert.deepEqual(await page.evaluate(`[...document.querySelectorAll("select[name=template] option")].map(option => option.value)`), ["member", "shared"]);
        await click("#revision");
        await page.click(".toggle-resource-update");
        await until(async () => (await value("revision", "resource", resource)) === true, "the resource keeps versions");

        await open(`/${namespace}/project/edit?uuid=${uuid}`);
        await page.evaluate(`document.querySelector("input[name=title]").value = ""`);
        await page.type("input[name=title]", "House");
        await page.click(".toggle-resource-update");
        await until(async () => (await value("title", "project", uuid)) === "House", "the item is saved");
        await open(`/${namespace}/project/edit?uuid=${uuid}&tab=revision`);
        await until(async () => (await page.$$("#revision section")).length === 2, "both versions are listed");
        await click("#revision section:last-of-type button.outlined");
        await until(async () => (await text(".revision-diff")).includes("Garden"), "the difference is shown");
        await click("#revision section:last-of-type button.secondary");
        await until(async () => (await value("title", "project", uuid)) === "Garden", "the first version is back");
    });

    it("adds a date field, takes the time of the browser, and changes the id of the field with its values", async function () {
        await page.emulateTimezone("America/New_York");
        await open(`/${namespace}/field`);
        await page.evaluate(`(() => { const form = document.querySelector("#overlay-field-create"); form.querySelector("[name=resource]").value = "project"; form.querySelector("[name=type]").value = "date"; form.querySelector("[name=name]").value = "Served"; form.querySelector("[name=code]").value = "served"; form.requestSubmit(); })()`);
        const column = async (name: string) => (await connection.query("SELECT data_type FROM information_schema.columns WHERE table_name = 'project' AND column_name = $1", [name])).rows[0]?.data_type as string | undefined;
        await until(async () => (await column("served")) === "timestamp without time zone", "the field is created");

        await open(`/${namespace}/project/edit?uuid=${project.uuid}`);
        await open(`/${namespace}/project/edit?uuid=${project.uuid}`);
        assert.equal(await page.evaluate(`document.querySelector("input[name=served]").value`), "");
        await page.evaluate(`document.querySelector("input[name=served]").value = "2026-07-01T18:00"`);
        await page.click(".toggle-resource-update");
        const served = async (name: string) => (await connection.query(`SELECT "${name}" AS value FROM project WHERE uuid = $1`, [project.uuid])).rows[0]!.value?.toISOString();
        await until(async () => (await served("served")) === "2026-07-01T22:00:00.000Z", "the date is saved");
        await open(`/${namespace}/project/edit?uuid=${project.uuid}`);
        assert.equal(await page.evaluate(`document.querySelector("input[name=served]").value`), "2026-07-01T18:00");

        const { uuid } = (await connection.query("SELECT uuid FROM field WHERE resource = 'project' AND code = 'served'")).rows[0]!;
        await open(`/${namespace}/field/edit?uuid=${uuid}`);
        await page.evaluate(`document.querySelector("input[name=code]").value = "served_at"`);
        await page.click(".toggle-resource-update");
        await until(async () => (await column("served_at")) !== undefined, "the column is renamed");
        assert.equal(await served("served_at"), "2026-07-01T22:00:00.000Z");
        await open(`/${namespace}/project/edit?uuid=${project.uuid}`);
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
        await open("/shop?locale=en");
        for (let count = 1; count <= 2; count++) {
            await click(".shop-item button");
            await until(async () => (await text(".shop-summary")).includes(`${count} items`), `the cart holds ${count}`);
        }
        await open("/cart?locale=en");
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
    const request = (address: string, headers: Record<string, string> = {}) => page.evaluate(async (url, headers) => {
        const response = await fetch(url, { headers });
        return { status: response.status, text: await response.text() };
    }, address, headers);

    it("serve the feed of the posts", async function () {
        assert.match((await request("/feed.xml")).text, /<feed xmlns/);
    });

    it("answer an api request without a key with its code", async function () {
        const { status, text } = await request("/api/order");
        assert.equal(status, 401);
        assert.equal(JSON.parse(text).code, "authorization_missing");
    });

    it("answer with content that is complete - with the styles and scripts of its cards, without their marks", async function () {
        const read = async (address: string) => {
            const { status, text } = await request(address, { Authorization: `Bearer ${token}` });
            assert.equal(status, 200, text);
            assert.doesNotMatch(text, /hubsome[-:]editor-card-asset|"_inject"/);
            return JSON.parse(text).data;
        };
        const cards = get<{ uuid: string; slug: string }>("page").find(item => item.slug === "cards")!;
        const { html, css, js } = await read(`/api/page/${cards.uuid}`);
        assert.match(html, /^<aside class="hs-callout/);
        assert.match(css, /hs-callout/);
        assert.equal(js, null);
        const tag = await read(`/api/tag/${tagUuid}`);
        assert.match(tag.description_html, /^<div class="hs-tabs">[\s\S]*<\/div>$/);
        assert.match(tag.description_css, /hs-tabs/);
        assert.match(tag.description_js, /hs-tabs/);
        // the hooks give the same
        const item = get<Record<string, unknown>>("tag").find(entry => entry.uuid === tagUuid)!;
        assert.deepEqual([tag.description_css, tag.description_js], [item.description_css, item.description_js]);
        assert.equal((await read(`/api/page/${cards.uuid}?@filter=css`)).css, css);
    });
});
