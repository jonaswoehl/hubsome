/**
 * typing markdown in the editor - the card of markdown (its source) and the card of text (as it is shown), in a browser,
 * on a running app (see run.ts)
 */
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import crypto from "node:crypto";
import path from "node:path";
import puppeteer, { type Browser, type KeyInput, type Page } from "puppeteer";

import { boot, connection, disconnect, get, hook, restoreConsole } from "./support.js";

const base = process.env.APP_URL!;
const account = { email: "writer@example.com", password: crypto.randomUUID() };
let app: ChildProcess;
let browser: Browser;
let page: Page;
let address: string;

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
 * types into an empty card - a text in angle brackets is a key, e.g. `<Enter>`. gives the markdown of the card
 */
async function type(card: "markdown" | "markdown-wysiwyg", text: string): Promise<string> {
    const content = `.editor-card[data-type="${card}"] > .content`;
    // emptied without the focus - the browser would go on with the formatting of the text before
    await page.evaluate(`(() => {
        document.activeElement?.blur();
        const content = document.querySelector(${JSON.stringify(content)});
        content.isContentEditable ? content.replaceChildren() : content.value = "";
        content.dispatchEvent(new Event("input", { bubbles: true }));
    })()`);
    await page.focus(content);
    for (const part of text.split(/(<\w+>)/)) {
        if (/^<\w+>$/.test(part)) {
            await page.keyboard.press(part.slice(1, -1) as KeyInput);
        } else {
            await page.keyboard.type(part);
        }
    }
    // the line of a new entry is reset after the browser made it
    await pause(20);
    return String(await page.evaluate(`document.querySelector('.editor-card[data-type="${card}"] > input.data-card').value`));
}

before(async function () {
    await boot();
    const role = get<{ uuid: string }>("role")[0]!;
    await hook["user/create"]({ first_name: "Wanda", last_name: "Writer", email: account.email, active: true, role_uuid: role.uuid, created_by: "setup" } as never);
    const { hash } = await import("../../scripts/shared/credential.js");
    await connection.query('UPDATE "user" SET password = $1 WHERE email = $2', [await hash(account.password), account.email]);
    await connection.query(`UPDATE setting SET data = data || '{"setup":{"complete":true,"link_confirmed":true,"language_confirmed":true}}' WHERE kind = 'core' AND type = 'status'`);
    const { uuid } = await hook["page/create"]({ slug: "typing", title: "Typing", published: true, content: [
        { id: "source01", type: "markdown", data: "Text" },
        { id: "text01", type: "markdown-wysiwyg", data: "Text" }
    ], created_by: "setup" } as never);
    const { default: core } = await import("../../scripts/core/index.js");
    const namespace = core.cache.core.get("setting").core.link.backend.namespace;
    address = `/${namespace}/page/edit?uuid=${uuid}`;
    restoreConsole();

    app = spawn(process.execPath, [path.resolve(import.meta.dirname, "../../index.js")], { env: process.env, stdio: "ignore" });
    browser = await puppeteer.launch({ args: ["--no-sandbox"], acceptInsecureCerts: true });
    page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 900 });
    await until(async () => {
        const response = await page.goto(`${base}/${namespace}/signin`);
        return response?.status() === 200 && (await page.$("#signin-password")) !== null;
    }, "the app starts");
    await pause(1200);
    await page.type("input[type=email]", account.email);
    await page.type("#signin-password", account.password);
    await page.keyboard.press("Enter");
    await until(async () => !page.url().includes("signin"), "the dashboard opens");
    await page.goto(base + address, { waitUntil: "load" });
    await pause(1200);
});

after(async function () {
    await browser?.close();
    app?.kill();
    await disconnect();
    setImmediate(() => process.exit());
});

describe("typing markdown in the editor", function () {
    it("shows the source of the card of markdown where its caret is", async function () {
        // also with a line that is broken, which ends at the same place
        await type("markdown", "Text that is long enough to be broken ".repeat(6));
        const [content, preview] = await page.evaluate(`[".content", ".preview"].map(selector => {
            const rect = document.querySelector(".editor-card[data-type=markdown] > " + selector).getBoundingClientRect();
            return [rect.top, rect.left, rect.right, rect.height].map(Math.round);
        })`) as number[][];
        assert.deepEqual(content, preview);
    });

    // what is typed, and its source in both cards - of the card of text alone where it differs
    const typed: [string, string, string?][] = [
        ["- a<Enter>b<Enter><Enter>Text", "- a\n- b\n\nText"],
        ["* a<Enter>b", "* a\n* b", "- a\n- b"],
        ["1. a<Enter>b<Enter><Enter>Text", "1. a\n2. b\n\nText"],
        ["- a<Enter><Tab>b<Enter>c", "- a\n    - b\n    - c"],
        ["2 * 3 * 4", "2 * 3 * 4"],
        ["Text<Enter>- a", "Text\n- a"],
        ["Text<Enter><Enter># H<Enter>- a", "Text\n\n# H\n- a"],
        ["- **a**<Enter>b", "- **a**\n- b"],
        ["> q<Enter>r<Enter><Enter>Text", "> q\n> r\n\nText"],
        ["# H<Enter>Text", "# H\nText"],
        ["**fett** normal", "**fett** normal"],
        ["*k* n `c` n", "*k* n `c` n"],
        ["**fett<Enter>Text", "**fett**\nText"],
        ["geht's (so) \"gut\"", "geht's (so) \"gut\""],
        ["snake_case_name", "snake_case_name"],
        ["[a](/b) c", "[a](/b) c"]
    ];
    for (const card of ["markdown", "markdown-wysiwyg"] as const) {
        it(`goes on with a list or formatting and ends it again (${card})`, async function () {
            for (const [text, source, shown] of typed) {
                assert.equal(await type(card, text), card === "markdown" ? source : shown ?? source, text);
            }
        });
    }

    it("closes the gap in the numbers of a list after an entry was deleted", async function () {
        const field = `document.querySelector(".editor-card[data-type=markdown] > .content")`;
        for (const [text, start, end, result] of [
            // the line with the break before it, the one after it, and one of a longer list with lines within an entry
            ["1. a\n2. \n3. b\n\nText", 4, 8, "1. a\n2. b\n\nText"],
            ["1. a\n2. b\n3. c\n4. d", 5, 10, "1. a\n2. c\n3. d"],
            ["8. a\n9. b\n10. c\n    - x\n11. d", 4, 9, "8. a\n9. c\n    - x\n10. d"],
            // one that had a gap before keeps it
            ["1. a\n\n5. b", 4, 5, "1. a\n5. b"]
        ] as const) {
            await type("markdown", "");
            await page.evaluate(`(() => {
                const field = ${field};
                field.value = ${JSON.stringify(text)};
                field.dispatchEvent(new Event("input", { bubbles: true }));
                field.focus();
                field.setSelectionRange(${start}, ${end});
            })()`);
            await page.keyboard.press("Backspace");
            assert.equal(await page.evaluate(`${field}.parentElement.querySelector("input.data-card").value`), result);
        }
    });

    it("leaves a formatting of the card of text with the arrow", async function () {
        assert.equal(await type("markdown-wysiwyg", "**fett<ArrowRight> n"), "**fett** n");
    });

    it("keeps lists of a source in the card of text, also when something is typed in it", async function () {
        for (const source of ["1. a\n2. b\n    - c\n    - d\n3. e\n\nText", "3. a\n4. b", "- a\n\n- b", "1. a\n\n2. b", "- a\n    1. b\n    2. c\n- d", "Text\n- a\n\n> q\n\nText", "- a\n1. b", "a_b_c 2 * 3 * 4", "Text\n\n- a\n\n# H\n\nText\n\n---\n\n> q\n\n- b"]) {
            await page.evaluate(`(() => {
                const card = document.querySelector(".editor-card[data-type=markdown-wysiwyg]");
                document.activeElement?.blur();
                card.querySelector(":scope > input.data-card").dispatchEvent(new CustomEvent("markdown-write", { detail: ${JSON.stringify(source)} }));
                card.querySelector(".content").dispatchEvent(new Event("input", { bubbles: true }));
            })()`);
            assert.equal(await page.evaluate(`document.querySelector(".editor-card[data-type=markdown-wysiwyg] > input.data-card").value`), source);
        }
    });
});
