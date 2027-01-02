/**
 * an ai instance that answers chosen users only, and the model a user chooses for a conversation with the assistant - with
 * a model of the test and in a browser, on a running app (see run.ts)
 */
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import crypto from "node:crypto";
import http from "node:http";
import path from "node:path";
import puppeteer, { type Browser, type Page } from "puppeteer";

import type { AiInstance, AiMessage } from "@src/types/index.js";
import { boot, connection, core, disconnect, get, hook, reason, restoreConsole } from "./support.js";

const assistant = await import("../../scripts/ai/assistant.js");
const { runWithEventContext } = await import("../../scripts/hook/event/context.js");
const { getAssistantView } = await import("../../scripts/view/ai.js");
const { default: database } = await import("../../scripts/database/index.js");

const base = process.env.APP_URL!;
const password = crypto.randomUUID();
const silent = () => {};
/** what the model was asked last */
let received: { model: string; messages: AiMessage[] };
let ai: http.Server;
let app: ChildProcess;
let browser: Browser;
let tab: Page;
let namespace: string;
/** may use the paid instance */
let allowed: string;
/** an administrator who may not */
let other: string;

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

const getInstance = (code: string) => get<AiInstance>("ai_instance").find(item => item.code === code)!;

async function update(code: string, data: object): Promise<void> {
    const { uuid, type, name } = getInstance(code);
    await hook["ai_instance/update"]({ uuid, type, code, name, ...data, updated_by: "setup" } as never);
}

const ask = (created_by: string | null, options: object = {}) => hook["ai/chat"]([{ role: "user", content: "hello" }], { created_by, ...options });

before(async function () {
    await boot();
    const role = get<{ uuid: string; administrator: boolean }>("role").find(item => item.administrator)!;
    const { hash } = await import("../../scripts/shared/credential.js");
    for (const first_name of ["Allowed", "Other"]) {
        await hook["user/create"]({ first_name, last_name: "User", email: `${first_name.toLowerCase()}@example.com`, active: true, role_uuid: role.uuid, created_by: "setup" } as never);
    }
    await connection.query('UPDATE "user" SET password = $1', [await hash(password)]);
    const find = (email: string) => get<{ uuid: string; email: string }>("user").find(item => item.email === email)!.uuid;
    allowed = find("allowed@example.com");
    other = find("other@example.com");
    await connection.query(`UPDATE setting SET data = data || '{"setup":{"complete":true,"link_confirmed":true,"language_confirmed":true}}' WHERE kind = 'core' AND type = 'status'`);
    ai = http.createServer(async (req, res) => {
        const chunk: Buffer[] = [];
        for await (const item of req) {
            chunk.push(item as Buffer);
        }
        const body = JSON.parse(Buffer.concat(chunk).toString());
        received = body;
        const usage = { prompt_tokens: 20, completion_tokens: 5, total_tokens: 25 };
        if (!body.stream) {
            res.setHeader("content-type", "application/json");
            res.end(JSON.stringify({ choices: [{ message: { role: "assistant", content: "hi" }, finish_reason: "stop" }], usage }));
            return;
        }
        res.setHeader("content-type", "text/event-stream");
        res.end(`data: ${JSON.stringify({ choices: [{ delta: { content: `by ${body.model}` }, finish_reason: "stop" }], usage })}\n\ndata: [DONE]\n\n`);
    }).listen(0, "127.0.0.1");
    await new Promise(resolve => ai.once("listening", resolve));
    const { port } = ai.address() as { port: number };
    const shared = { type: "openai_compatible", base_url: `http://127.0.0.1:${port}/v1`, active: true, capability: ["tools", "streaming"], created_by: "setup" };
    await hook["ai_instance/create"]({ ...shared, code: "local", name: "Local", model: "small", purpose: ["assistant"], default: true } as never);
    await hook["ai_instance/create"]({ ...shared, code: "paid", name: "Paid", model: "large", data_policy: "external", user_allowed: [allowed] } as never);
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

describe("an instance restricted to users", function () {
    it("answers them, and nobody else - no administrator, and no call without a user", async function () {
        assert.equal((await ask(allowed, { instance: "paid" })).instance, "paid");
        assert.equal(await reason(() => ask(other, { instance: "paid" })), "ai_instance_restricted");
        assert.equal(await reason(() => ask(null, { instance: "paid" })), "ai_instance_restricted");
        // the user of the listener or request a call runs in
        assert.equal((await runWithEventContext({ created_by: allowed }, () => hook["ai/chat"]([{ role: "user", content: "hello" }], { instance: "paid" }))).instance, "paid");
        assert.deepEqual((await hook["ai/instance/list"]()).map(item => [item.code, item.restricted, item.allowed]), [["local", false, true], ["paid", true, false]]);
        assert.equal((await runWithEventContext({ created_by: allowed }, () => hook["ai/instance/get"]("paid")))?.allowed, true);
    });

    it("is passed over for everyone else, also with the purpose or as the default", async function () {
        await update("local", { purpose: [], default: false });
        await update("paid", { purpose: ["assistant"], default: true });
        for (const options of [{ purpose: "assistant" }, {}]) {
            assert.equal((await ask(allowed, options)).instance, "paid");
            assert.equal((await ask(other, options)).instance, "local");
        }
        await update("local", { active: false });
        assert.equal(await reason(() => ask(other)), "ai_instance_restricted");
        assert.equal(assistant.getAssistantInstance(other), null);
        await update("local", { active: true, purpose: ["assistant"], default: true });
        await update("paid", { purpose: [] });
    });

    it("answers calls without a user once they are allowed, and still no other user", async function () {
        await update("paid", { system_allowed: true });
        // nobody, an extension or a member - and an extension that asks for itself
        for (const issuer of [null, "my_extension", crypto.randomUUID()]) {
            assert.equal((await ask(issuer, { instance: "paid" })).instance, "paid");
        }
        assert.equal((await hook["ai/instance/get"]("paid"))?.allowed, true);
        assert.equal(await reason(() => ask(other, { instance: "paid" })), "ai_instance_restricted");
        // for these calls only
        await update("paid", { user_allowed: [] });
        assert.equal(await reason(() => ask(allowed, { instance: "paid" })), "ai_instance_restricted");
        assert.match(String(await reason(() => update("paid", { system_allowed: false }))), /at least one user/);
        await update("paid", { user_allowed: [allowed], system_allowed: false });
    });

    it("stays restricted when a part of it is updated, and needs a user", async function () {
        await update("paid", { description: "changed" });
        assert.deepEqual(getInstance("paid").user_allowed, [allowed]);
        assert.match(String(await reason(() => update("paid", { user_allowed: [] }))), /at least one user/);
        await update("paid", { user_allowed: null });
        assert.equal((await ask(other, { instance: "paid" })).instance, "paid");
        await update("paid", { user_allowed: [allowed] });
    });
});

describe("the model of a conversation", function () {
    it("is the standard until one is chosen, which the conversation keeps", async function () {
        const paid = getInstance("paid").uuid;
        const uuid = await assistant.createAssistantChat(allowed, "hello");
        await assistant.sendToAssistant(allowed, uuid, "hello", silent);
        assert.equal(received.model, "small");
        await assistant.sendToAssistant(allowed, uuid, "think", silent, null, paid);
        assert.equal(received.model, "large");
        await assistant.sendToAssistant(allowed, uuid, "more", silent);
        assert.equal(received.model, "large");
        const copy = await assistant.duplicateAssistantChat(allowed, uuid, title => title);
        assert.equal((await assistant.getAssistantChat(allowed, copy))?.instance, paid);
        await assistant.sendToAssistant(allowed, uuid, "easy", silent, null, null);
        assert.equal(received.model, "small");
    });

    it("is refused to who may not use it, and not replaced unnoticed once it is gone", async function () {
        const paid = getInstance("paid").uuid;
        const foreign = await assistant.createAssistantChat(other, "hello");
        assert.match(String(await reason(() => assistant.sendToAssistant(other, foreign, "hello", silent, null, paid))), /not available to you/);
        const uuid = await assistant.createAssistantChat(allowed, "hello");
        await assistant.sendToAssistant(allowed, uuid, "hello", silent, null, paid);
        await update("paid", { active: false });
        assert.match(String(await reason(() => assistant.sendToAssistant(allowed, uuid, "more", silent))), /not available to you/);
        await assistant.sendToAssistant(allowed, uuid, "more", silent, null, null);
        assert.equal(received.model, "small");
        await update("paid", { active: true });
    });

    it("does not get what the provider of another one added to its answers", async function () {
        const uuid = await assistant.createAssistantChat(allowed, "hello");
        await assistant.sendToAssistant(allowed, uuid, "hello", silent);
        const row = (await database.ai_chat.data.getByIssuer(uuid, allowed))!;
        const message = row.state.message.map(item => item.role === "assistant" ? { ...item, provider_content: { type: "anthropic" as const, content: [] } } : item);
        // as it was stored before a model could be chosen
        const { instance: _instance, ...state } = row.state;
        await database.ai_chat.data.saveState(uuid, row.version, allowed, { ...state, message } as never);
        const getKept = async () => (await database.ai_chat.data.getByIssuer(uuid, allowed))!.state.message.filter(item => item.provider_content?.type === "anthropic").length;
        await assistant.sendToAssistant(allowed, uuid, "same", silent, null, null);
        assert.equal(await getKept(), 1);
        await assistant.sendToAssistant(allowed, uuid, "other", silent, null, getInstance("paid").uuid);
        assert.equal(await getKept(), 0);
    });

    it("is offered with what the user has to know of it", async function () {
        const used = await database.ai_instance.data.getUsageMonthly(getInstance("paid").uuid, allowed);
        await update("paid", { budget_user: { [allowed]: used * 4 } });
        const { choice } = await getAssistantView(allowed, null);
        assert.deepEqual(choice?.option.map(item => [item.name, item.value, item.selected, item.external, item.restricted]), [
            ["Local", null, true, false, false],
            ["Paid", getInstance("paid").uuid, false, true, true]
        ]);
        assert.equal(choice?.option[0]?.budget, null);
        assert.equal(choice?.option[1]?.budget?.percent, 25);
        assert.equal((await getAssistantView(other, null)).choice, null);
    });

    it("has to be chosen where no instance is the standard", async function () {
        const { type, base_url, model } = getInstance("local");
        await hook["ai_instance/create"]({ type, base_url, model, code: "second", name: "Second", active: true, capability: ["tools"], created_by: "setup" } as never);
        await update("local", { purpose: [], default: false });
        const { available, instance, choice } = await getAssistantView(other, null);
        assert.deepEqual([available, instance, choice?.required, choice?.option.map(item => [item.name, item.selected])], [true, null, true, [["Local", false], ["Second", false]]]);
        await hook["ai_instance/delete"](getInstance("second").uuid);
        await update("local", { purpose: ["assistant"], default: true });
    });
});

describe("the restriction and the choice in the backend", function () {
    const evaluate = async <T>(script: string) => await tab.evaluate(script) as T;
    const open = async function (address: string) {
        await tab.goto(`${base}/${namespace}${address}`, { waitUntil: "load" });
        await until(() => evaluate<boolean>("window.socket.config.client_uuid !== null"), `the socket of ${address}`);
        await pause(500);
    };
    const shoot = async function (name: string) {
        if (process.env.TEST_SCREENSHOT) {
            await tab.screenshot({ path: path.join(process.env.TEST_SCREENSHOT, `${name}.png`) });
        }
    };

    before(async function () {
        await connection.query("DELETE FROM event WHERE resource = 'ai_instance'");
        await update("paid", { budget_user: { [allowed]: 1000 } });
        app = spawn(process.execPath, [path.resolve(import.meta.dirname, "../../index.js")], { env: process.env, stdio: "ignore" });
        browser = await puppeteer.launch({ args: ["--no-sandbox"], acceptInsecureCerts: true, defaultViewport: { width: 1440, height: 1000 } });
        tab = await browser.newPage();
        await until(async () => (await tab.goto(`${base}/${namespace}/signin`))?.status() === 200 && (await tab.$("#signin-password")) !== null, "the app starts");
        await pause(1200);
        await tab.type("input[type=email]", "allowed@example.com");
        await tab.type("#signin-password", password);
        await tab.keyboard.press("Enter");
        await until(async () => !tab.url().includes("signin"), "the dashboard opens");
    });

    it("sends an instruction to the model that is chosen", async function () {
        await open("/ai");
        const isShown = (name: string) => evaluate<boolean>(`getComputedStyle(document.querySelector('.ai-choice [data-for="${name}"]')).display !== "none"`);
        assert.deepEqual([await isShown("restricted"), await isShown("external")], [false, false]);
        await tab.select("#ai-instance", getInstance("paid").uuid);
        assert.deepEqual([await isShown("restricted"), await isShown("external")], [true, true]);
        await tab.type("textarea[name=ai_instruction]", "hello");
        await tab.keyboard.press("Enter");
        await until(async () => (await evaluate<string>(`document.querySelector(".ai-entry.markdown").textContent`)).includes("by large"), "the chosen model answers");
        assert.equal(await evaluate(`document.querySelector("#ai-instance").value`), getInstance("paid").uuid);
        assert.match(await evaluate<string>(`document.querySelector("#ai-instance").selectedOptions[0].textContent`), /3 %/);
        await shoot("ai-choice");
    });

    it("goes on with the standard once the chosen model is gone and there is no other to choose", async function () {
        // the page as it is rendered without a choice
        await evaluate(`document.querySelector(".ai-choice").remove()`);
        await tab.type("textarea[name=ai_instruction]", "again");
        await tab.keyboard.press("Enter");
        await until(async () => (await evaluate<string>(`[...document.querySelectorAll(".ai-entry.markdown")].at(-1).textContent`)).includes("by small"), "the standard answers");
    });

    it("saves who may use an instance and their budget", async function () {
        const uuid = getInstance("paid").uuid;
        const read = async () => (await database.ai_instance.data.get(uuid))!;
        const scroll = () => evaluate(`document.querySelector(".ai-user").scrollIntoView()`);
        const save = async function (what: string, condition: () => Promise<boolean>) {
            await evaluate(`document.querySelector("form:has(.ai-user)").requestSubmit()`);
            await until(condition, what);
            await pause(800);
        };
        await open(`/ai_instance/edit?uuid=${uuid}`);
        await scroll();
        await shoot("ai-instance-restricted");
        // the toggle above the purposes
        const getAll = () => evaluate<[boolean, boolean]>(`(({ checked, indeterminate }) => [checked, indeterminate])(document.querySelector("#ai-purpose-all"))`);
        const countPurpose = () => evaluate<number>(`document.querySelectorAll("#ai-purpose input[name]:checked").length`);
        assert.deepEqual([await getAll(), await countPurpose()], [[false, false], 0]);
        await evaluate(`document.querySelector("#ai-purpose-all").click()`);
        assert.deepEqual([await getAll(), await countPurpose()], [[true, false], 5]);
        await evaluate(`document.querySelector("[name=purpose_seo]").click()`);
        assert.deepEqual([await getAll(), await countPurpose()], [[false, true], 4]);
        await evaluate(`document.querySelector("#ai-purpose").closest(".tile").scrollIntoView()`);
        await shoot("ai-instance-purpose");
        // the one above the capabilities only switches its own list
        const getCapability = () => evaluate<[boolean, boolean, number, number]>(`(({ checked, indeterminate }) => [checked, indeterminate,
            document.querySelectorAll("#ai-capability input[name]:checked").length, document.querySelectorAll("#ai-capability input[name]").length])(document.querySelector("#ai-capability-all"))`);
        const count = (await getCapability())[3];
        if (!(await getCapability())[0]) {
            await evaluate(`document.querySelector("#ai-capability-all").click()`);
        }
        assert.deepEqual(await getCapability(), [true, false, count, count]);
        assert.deepEqual([await getAll(), await countPurpose()], [[false, true], 4]);
        await evaluate(`document.querySelector("[name=capability_vision]").click()`);
        assert.deepEqual(await getCapability(), [false, true, count - 1, count]);
        await evaluate(`document.querySelector("#ai-capability").closest(".tile").scrollIntoView()`);
        // the switches are animated
        await pause(500);
        await shoot("ai-instance-capability");
        await evaluate(`document.querySelector('[name="system_allowed"]').click()`);
        await evaluate(`document.querySelector('[name="user_allowed_${other}"]').click()`);
        await evaluate(`document.querySelector('[name="budget_user_${other}"]').value = "500"`);
        await save("both users are saved", async () => (await read()).user_allowed?.length === 2);
        assert.deepEqual([(await read()).system_allowed, (await read()).purpose], [true, ["content", "translate", "media", "assistant"]]);
        // rendered anew after it was saved
        assert.deepEqual(await getAll(), [false, true]);
        assert.deepEqual([(await read()).capability?.length, (await read()).capability?.includes("vision")], [count - 1, false]);
        assert.deepEqual(await getCapability(), [false, true, count - 1, count]);
        await scroll();
        await shoot("ai-instance-restricted");
        await evaluate(`document.querySelector("#ai-purpose-all").click()`);
        await evaluate(`document.querySelector("#ai-purpose-all").click()`);
        assert.equal(await countPurpose(), 0);
        assert.deepEqual((await read()).budget_user, { [allowed]: 1000, [other]: 500 });
        await evaluate(`document.querySelector('[name="user_restrict"]').click()`);
        await save("the instance is open to everyone", async () => (await read()).user_allowed === null);
        await scroll();
        await shoot("ai-instance-open");
        await tab.setViewport({ width: 390, height: 1100 });
        await scroll();
        await shoot("ai-instance-mobile");
    });
});
