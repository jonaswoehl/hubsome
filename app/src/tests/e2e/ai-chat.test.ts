/**
 * the stored conversations with the assistant of the ai: what is kept, who reaches it, and the history in the backend -
 * with a model of the test and in a browser, on a running app (see run.ts)
 */
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import crypto from "node:crypto";
import http from "node:http";
import path from "node:path";
import puppeteer, { type Browser, type Page } from "puppeteer";

import type { AiMessage, Post } from "@src/types/index.js";
import { boot, connection, core, disconnect, get, hook, reason, restoreConsole } from "./support.js";

const assistant = await import("../../scripts/ai/assistant.js");
const { default: database } = await import("../../scripts/database/index.js");

const base = process.env.APP_URL!;
const account = { email: "chat@example.com", password: crypto.randomUUID() };
const silent = () => {};
/** what the model was sent last */
let received: AiMessage[] = [];
let ai: http.Server;
let app: ChildProcess;
let browser: Browser;
let tab: Page;
let namespace: string;
let user: string;
let other: string;
let instance: string;

const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function until(condition: () => Promise<boolean>, what: string): Promise<void> {
    for (let attempt = 0; attempt < 200; attempt++) {
        if (await condition().catch(() => false)) {
            return;
        }
        await pause(100);
    }
    assert.fail(`${what} - not within 20 seconds`);
}

// the code of the page is text, as the tests are compiled without the types of a browser
const evaluate = async <T>(script: string) => await tab.evaluate(script) as T;
const count = (selector: string) => evaluate<number>(`document.querySelectorAll(${JSON.stringify(selector)}).length`);
const click = (selector: string) => evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);

async function open(address: string): Promise<void> {
    await tab.goto(`${base}/${namespace}${address}`, { waitUntil: "load" });
    await until(() => evaluate<boolean>("window.socket.config.client_uuid !== null"), `the socket of ${address}`);
    await pause(300);
}

/**
 * the model: `create <slug>` asks for a post, `members` lists nothing but claims to, anything else is answered with the
 * count of the messages it was sent
 */
function answer(message: AiMessage[]) {
    const last = message.at(-1)!;
    const slug = last.role === "user" ? String(last.content).match(/^create (\S+)/)?.[1] : null;
    return slug
        ? { tool_calls: [{ index: 0, id: `call_${slug}`, type: "function", function: { name: "create_post", arguments: JSON.stringify({ slug, title: slug }) } }] }
        : { content: `**heard** ${message.filter(item => item.role === "user").length}` };
}

async function start(userUuid: string, text: string): Promise<string> {
    const uuid = await assistant.createAssistantChat(userUuid, text);
    await assistant.sendToAssistant(userUuid, uuid, text, silent);
    return uuid;
}

const read = async (uuid: string, userUuid = user) => (await assistant.getAssistantChat(userUuid, uuid))!;
const countPost = (slug: string) => get<Post>("post").filter(item => item.slug === slug).length;

before(async function () {
    await boot();
    const role = get<{ uuid: string; administrator: boolean }>("role").find(item => item.administrator)!;
    for (const email of [account.email, "other@example.com"]) {
        await hook["user/create"]({ first_name: "Cha", last_name: "Tty", email, active: true, role_uuid: role.uuid, created_by: "setup" } as never);
    }
    const find = (email: string) => get<{ uuid: string; email: string }>("user").find(item => item.email === email)!.uuid;
    user = find(account.email);
    other = find("other@example.com");
    const { hash } = await import("../../scripts/shared/credential.js");
    await connection.query('UPDATE "user" SET password = $1 WHERE uuid = $2', [await hash(account.password), user]);
    await connection.query(`UPDATE setting SET data = data || '{"setup":{"complete":true,"link_confirmed":true,"language_confirmed":true}}' WHERE kind = 'core' AND type = 'status'`);
    ai = http.createServer(async (req, res) => {
        const chunk: Buffer[] = [];
        for await (const item of req) {
            chunk.push(item as Buffer);
        }
        received = JSON.parse(Buffer.concat(chunk).toString()).messages;
        res.setHeader("content-type", "text/event-stream");
        res.end(`data: ${JSON.stringify({ choices: [{ delta: answer(received), finish_reason: "stop" }] })}\n\ndata: [DONE]\n\n`);
    }).listen(0, "127.0.0.1");
    await new Promise(resolve => ai.once("listening", resolve));
    const { port } = ai.address() as { port: number };
    await hook["ai_instance/create"]({ code: "test", name: "Test", type: "openai_compatible", base_url: `http://127.0.0.1:${port}/v1`, model: "test", active: true, capability: ["tools", "streaming"], created_by: "setup" } as never);
    instance = get<{ uuid: string }>("ai_instance")[0]!.uuid;
    namespace = core.cache.core.get("setting").core.link.backend.namespace;
    restoreConsole();
});

after(async function () {
    await browser?.close();
    app?.kill();
    ai?.close();
    await disconnect();
    setImmediate(() => process.exit());
});

describe("a conversation with the assistant", function () {
    it("is stored under its first instruction and goes on with all that was said", async function () {
        const uuid = await start(user, "  hello\n there  ");
        assert.equal((await read(uuid)).title, "hello there");
        await assistant.sendToAssistant(user, uuid, "again", silent);
        assert.deepEqual(received.slice(1).map(item => item.role), ["user", "assistant", "user"]);
        assert.deepEqual((await read(uuid)).entry.map(item => item.text), ["hello\n there", "**heard** 1", "again", "**heard** 2"]);
        assert.equal((await assistant.getAssistantHistory(user)).at(0)?.uuid, uuid);
        const row = (await database.ai_chat.data.getByIssuer(uuid, user))!;
        assert.deepEqual([row.created_by, row.created_by_resource, row.updated_by, row.updated_by_resource], [user, "user", user, "user"]);
    });

    it("is out of reach for every other user", async function () {
        const uuid = await start(user, "secret");
        const gone = "this conversation does not exist any more";
        assert.equal(await assistant.getAssistantChat(other, uuid), null);
        assert.equal((await assistant.getAssistantHistory(other)).length, 0);
        assert.equal(await reason(() => assistant.sendToAssistant(other, uuid, "x", silent)), gone);
        assert.equal(await reason(() => assistant.answerPlan(other, uuid, 1, true, silent)), gone);
        assert.equal(await reason(() => assistant.renameAssistantChat(other, uuid, "x")), gone);
        assert.equal(await reason(() => assistant.duplicateAssistantChat(other, uuid, title => title)), gone);
        await assistant.deleteAssistantChat(other, uuid);
        assert.equal((await read(uuid)).title, "secret");
    });

    it("keeps an open plan, which is carried out once - and only the one the user was shown", async function () {
        const uuid = await start(user, "create plan-a");
        const { pending, version } = await read(uuid);
        assert.equal(pending?.length, 1);
        assert.match(String(await reason(() => assistant.answerPlan(user, uuid, version - 1, true, silent))), /went on elsewhere/);
        assert.equal(countPost("plan-a"), 0);
        await assistant.answerPlan(user, uuid, version, true, silent);
        assert.equal(countPost("plan-a"), 1);
        assert.equal((await read(uuid)).pending, null);
        assert.match(String(await reason(() => assistant.answerPlan(user, uuid, version, true, silent))), /went on elsewhere/);
    });

    it("tells the model about a plan that was interrupted, and does not offer it again", async function () {
        const uuid = await start(user, "create plan-b");
        // as it is stored while the plan is carried out
        const row = (await database.ai_chat.data.getByIssuer(uuid, user))!;
        await database.ai_chat.data.saveState(uuid, row.version, user, { ...row.state, pending: null });
        await assistant.sendToAssistant(user, uuid, "and now?", silent);
        const result = received.find(item => item.role === "tool");
        assert.match(String(result?.content), /interrupted/);
        assert.equal(countPost("plan-b"), 0);
    });

    it("is copied without its open plan", async function () {
        const uuid = await start(user, "create plan-c");
        const copy = await assistant.duplicateAssistantChat(user, uuid, title => `${title} (Copy)`);
        assert.equal((await read(copy)).title, "create plan-c (Copy)");
        assert.equal((await read(copy)).pending, null);
        assert.equal((await read(uuid)).pending?.length, 1);
        await assistant.sendToAssistant(user, copy, "go on", silent);
        assert.deepEqual(received.slice(1).map(item => item.role), ["user", "assistant", "tool", "user"]);
        assert.equal((await read(uuid)).entry.length, 1);
    });

    it("goes on from an instruction that was written anew, without what followed", async function () {
        const uuid = await start(user, "create plan-d");
        await assistant.sendToAssistant(user, uuid, "second", silent);
        await assistant.sendToAssistant(user, uuid, "third", silent);
        const { entry, version } = await read(uuid);
        const { message } = entry.find(item => item.text === "second")!;
        assert.match(String(await reason(() => assistant.sendToAssistant(user, uuid, "x", silent, { version: version - 1, message: message! }))), /went on elsewhere/);
        assert.equal((await read(uuid)).entry.length, entry.length);
        await assistant.sendToAssistant(user, uuid, "other", silent, { version, message: message! });
        // the declined plan before it is still there, its calls with their results
        assert.deepEqual(received.slice(1).map(item => item.role), ["user", "assistant", "tool", "user"]);
        assert.deepEqual((await read(uuid)).entry.map(item => item.text), ["create plan-d", "other", "**heard** 2"]);
        // the first instruction, with an open plan after it
        await assistant.sendToAssistant(user, uuid, "create plan-e", silent);
        await assistant.sendToAssistant(user, uuid, "from the start", silent, { version: (await read(uuid)).version, message: 0 });
        assert.deepEqual(received.slice(1).map(item => item.content), ["from the start"]);
        assert.equal((await read(uuid)).pending, null);
    });

    it("is copied up to an answer", async function () {
        const uuid = await start(user, "first");
        await assistant.sendToAssistant(user, uuid, "create plan-f", silent);
        const { entry, version } = await read(uuid);
        const position = { version, message: entry.find(item => item.kind === "assistant")!.message! };
        assert.equal(await reason(() => assistant.duplicateAssistantChat(other, uuid, title => title, position)), "this conversation does not exist any more");
        assert.equal(await reason(() => assistant.duplicateAssistantChat(user, uuid, title => title, { version, message: 0 })), "this message does not exist any more");
        const copy = await assistant.duplicateAssistantChat(user, uuid, title => title, position);
        assert.deepEqual((await read(copy)).entry.map(item => item.text), ["first", "**heard** 1"]);
        await assistant.sendToAssistant(user, copy, "go on", silent);
        assert.deepEqual(received.slice(1).map(item => item.content), ["first", "**heard** 1", "go on"]);
        assert.equal((await read(uuid)).pending?.length, 1);
    });

    it("is not handed to an external instance once it holds personal data", async function () {
        const uuid = await start(user, "hello");
        const row = (await database.ai_chat.data.getByIssuer(uuid, user))!;
        await database.ai_chat.data.saveState(uuid, row.version, user, { ...row.state, personal_data: true });
        await connection.query("UPDATE ai_instance SET data_policy = 'external', personal_data_allowed = FALSE WHERE uuid = $1", [instance]);
        await core.cache.core.initializeResource("ai_instance");
        received = [];
        assert.match(String(await reason(() => assistant.sendToAssistant(user, uuid, "go on", silent))), /personal data/);
        assert.equal(received.length, 0);
        await connection.query("UPDATE ai_instance SET data_policy = 'internal' WHERE uuid = $1", [instance]);
        await core.cache.core.initializeResource("ai_instance");
    });

    it("is deleted when it did not go on for the retention, and along with its user", async function () {
        const old = await start(user, "old");
        const recent = await start(user, "recent");
        await connection.query("UPDATE ai_chat SET created_at = CURRENT_TIMESTAMP - interval '40 days', updated_at = CURRENT_TIMESTAMP - interval '32 days' WHERE uuid = $1", [old]);
        await connection.query("UPDATE ai_chat SET created_at = CURRENT_TIMESTAMP - interval '40 days' WHERE uuid = $1", [recent]);
        assert.equal(await database.ai_chat.data.removeOlderThan(31), 1);
        assert.equal(await assistant.getAssistantChat(user, old), null);
        assert.notEqual(await assistant.getAssistantChat(user, recent), null);
        const uuid = await start(other, "bye");
        await hook["user/delete"](other);
        assert.equal(await assistant.getAssistantChat(other, uuid), null);
    });
});

describe("the history of the assistant in the backend", function () {
    before(async function () {
        await connection.query("DELETE FROM ai_chat");
        app = spawn(process.execPath, [path.resolve(import.meta.dirname, "../../index.js")], { env: process.env, stdio: "ignore" });
        browser = await puppeteer.launch({ args: ["--no-sandbox"], acceptInsecureCerts: true, defaultViewport: { width: 1440, height: 900 } });
        tab = await browser.newPage();
        await until(async () => (await tab.goto(`${base}/${namespace}/signin`))?.status() === 200 && (await tab.$("#signin-password")) !== null, "the app starts");
        await pause(1200);
        await tab.type("input[type=email]", account.email);
        await tab.type("#signin-password", account.password);
        await tab.keyboard.press("Enter");
        await until(async () => !tab.url().includes("signin"), "the dashboard opens");
    });

    async function send(text: string): Promise<void> {
        await tab.type("textarea[name=ai_instruction]", text);
        await tab.keyboard.press("Enter");
    }

    it("shows a new conversation, which goes on after the page was loaded again", async function () {
        await open("/ai");
        await send("hello");
        await until(async () => await count(".ai-entry.markdown") === 1, "the answer is shown");
        assert.match(tab.url(), /\/ai\?chat=[0-9a-f-]{36}$/);
        // the history is rendered after the conversation
        await until(async () => await count(".ai-history > li.open") === 1, "the conversation is listed");
        await tab.reload({ waitUntil: "load" });
        await until(() => evaluate<boolean>("window.socket.config.client_uuid !== null"), "the socket after the reload");
        await pause(1200);
        await send("again");
        await until(async () => await count(".ai-entry.markdown") === 2, "the conversation goes on");
        assert.equal(await count(".ai-history > li"), 1);
    });

    it("renames, duplicates and deletes", async function () {
        const original = tab.url();
        await click(".ai-history button[popovertarget*=rename]");
        await evaluate(`document.querySelector(".ai-history form:popover-open input").value = "Welche Beiträge haben noch keine Meta-Beschreibung?"`);
        await click(".ai-history form:popover-open button[type=submit]");
        await until(async () => await evaluate(`document.querySelector(".ai-head h3").textContent`) === "Welche Beiträge haben noch keine Meta-Beschreibung?", "the new title is shown");
        await click(".ai-history > li > button:nth-of-type(2)");
        await until(async () => await count(".ai-history > li") === 2, "the copy is listed");
        assert.match(await evaluate<string>(`document.querySelector(".ai-head h3").textContent`), /^Welche Beiträge .+ \(/);
        assert.notEqual(tab.url(), original);
        await send("create from-copy");
        await until(async () => await count(".ai-plan li") === 1, "the plan is shown");
        if (process.env.TEST_SCREENSHOT) {
            await tab.screenshot({ path: path.join(process.env.TEST_SCREENSHOT, "ai-chat.png") });
        }
        await click(".ai-plan button.primary");
        await until(async () => await count(".ai-plan") === 0 && await count(".ai-entry.markdown") === 3, "the plan is carried out");
        // the history is rendered after the conversation, which closes a dialog opened before
        await until(async () => {
            if (await count(".ai-history .overlay-confirm:popover-open") === 0) {
                await click(".ai-history > li.open button[popovertarget*=delete]");
            }
            await pause(500);
            return await count(".ai-history .overlay-confirm:popover-open") === 1;
        }, "the dialog to delete stays open");
        if (process.env.TEST_SCREENSHOT) {
            await pause(300);
            await tab.screenshot({ path: path.join(process.env.TEST_SCREENSHOT, "ai-chat-delete.png") });
        }
        await click(".ai-history .overlay-confirm:popover-open button.delete");
        await until(async () => await count(".ai-history > li") === 1 && await count(".ai-entry.markdown") === 0, "the copy is gone, a new conversation is open");
        assert.match(tab.url(), /\/ai$/);
        await tab.goto(original, { waitUntil: "load" });
        assert.equal(await count(".ai-entry.markdown"), 2);
    });

    it("goes on from an answer in a copy, and from an instruction that is edited", async function () {
        const original = tab.url();
        await tab.reload({ waitUntil: "load" });
        await until(() => evaluate<boolean>("window.socket.config.client_uuid !== null"), "the socket after the reload");
        await pause(1200);
        await click(".ai-entry-action:not(.user) button");
        await until(async () => await count(".ai-history > li") === 2 && await count(".ai-entry.markdown") === 1, "the copy ends with the first answer");
        assert.notEqual(tab.url(), original);
        await send("one more");
        await until(async () => await count(".ai-entry.markdown") === 2, "the copy goes on");
        await click(".ai-entry-action.user button");
        await pause(300);
        if (process.env.TEST_SCREENSHOT) {
            await tab.screenshot({ path: path.join(process.env.TEST_SCREENSHOT, "ai-chat-edit.png") });
        }
        assert.equal(await evaluate(`document.querySelector(".ai-entry-action form:popover-open textarea").value`), "hello");
        await evaluate(`document.querySelector(".ai-entry-action form:popover-open textarea").value = "hello again"`);
        await click(".ai-entry-action form:popover-open button[type=submit]");
        await until(async () => await count(".ai-entry.markdown") === 1 && await evaluate(`document.querySelector(".ai-entry.user").textContent`) === "hello again", "the edited instruction is answered");
        assert.equal(await count("form:popover-open"), 0);
        if (process.env.TEST_SCREENSHOT) {
            await pause(500);
            await tab.screenshot({ path: path.join(process.env.TEST_SCREENSHOT, "ai-chat-edited.png") });
        }
        await tab.goto(original, { waitUntil: "load" });
        assert.equal(await count(".ai-entry.markdown"), 2);
    });
});
