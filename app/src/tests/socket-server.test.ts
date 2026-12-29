/**
 * the socket server (scripts/core/server/websocket.ts) with real connections: an event of a client runs its own listeners
 * only, callbacks answer the client that asked, and a client that is gone or connects anew leaves nothing behind.
 * run with `npm test` after a build (`node --test` on the compiled files)
 */
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import http from "node:http";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { WebSocket } from "ws";

import type { SocketClient } from "@src/types/index.js";

import * as config from "../config.js";
import core from "../scripts/core/index.js";
import { getSessionSecret } from "../scripts/shared/secret.js";

const sessionKey = "session-test";
const serverHttp = http.createServer();
const connected: SocketClient[] = [];
const received: { client: string; value: unknown }[] = [];
let cookie = "";

type TestClient = { socket: WebSocket; uuid: string; packet: string[]; next: (prefix: string) => Promise<string> };

/**
 * connects and completes the handshake as static/runtime/socket.ts does
 */
async function connect(): Promise<TestClient> {
    const { port } = serverHttp.address() as AddressInfo;
    const socket = new WebSocket(`ws://127.0.0.1:${port}/`, { headers: { cookie } });
    const packet: string[] = [];
    socket.on("message", data => packet.push(data.toString()));
    async function next(prefix: string): Promise<string> {
        for (;;) {
            const index = packet.findIndex(item => item.startsWith(prefix));
            if (index >= 0) {
                return packet.splice(index, 1)[0]!;
            }
            await once(socket, "message", { signal: AbortSignal.timeout(3000) });
        }
    }
    await once(socket, "open");
    socket.send(`3${JSON.stringify([{ namespace: "/" }])}`);
    const uuid = JSON.parse((await next("3")).slice(1))[0].client_uuid;
    return { socket, uuid, packet, next };
}

describe("the socket server", () => {
    before(async () => {
        config.secret.active = "a".repeat(32);
        core.cache.core.set("setting", { core: { security: { session: { general: { key: sessionKey } } } } } as any);
        const signature = crypto.createHmac("sha256", getSessionSecret()[0]!).update("session").digest("base64").replace(/=+$/, "");
        cookie = `${sessionKey}=${encodeURIComponent(`s:session.${signature}`)}`;

        const server = new core.server.websocket.Server([serverHttp]);
        server.on("connection", async socket => {
            // the handshake has to wait for the routes of an async listener
            await new Promise(resolve => setTimeout(resolve, 20));
            connected.push(socket);
            const client = socket.handshake.client_uuid;
            socket.on("echo", (value, callback) => {
                received.push({ client, value });
                callback?.({ client, value });
            });
            // the same source again is one listener
            for (let index = 0; index < 2; index++) {
                socket.on("once-only", () => received.push({ client, value: "once-only" }));
            }
        });
        const namespace = server.of("/");
        namespace.on("connection", socket => {
            socket.on("namespaced", value => socket.emit("namespaced", value));
        });
        serverHttp.listen(0, "127.0.0.1");
        await once(serverHttp, "listening");
    });

    after(() => {
        serverHttp.close();
        serverHttp.closeAllConnections();
        setTimeout(() => process.exit(), 100).unref();
    });

    it("runs only the listeners of the client the event comes from, and answers its callback", async () => {
        received.length = 0;
        const [a, b] = await Promise.all([connect(), connect()]);
        assert.notEqual(a.uuid, b.uuid);
        a.socket.send(`4echo${JSON.stringify(["hello", "callback/1234"])}`);
        const answer = await a.next("5,1234,echo");
        assert.deepEqual(JSON.parse(answer.slice(answer.indexOf("["))), [{ client: a.uuid, value: "hello" }]);
        assert.deepEqual(received, [{ client: a.uuid, value: "hello" }]);
        assert.deepEqual(b.packet, []);
        a.socket.close();
        b.socket.close();
    });

    it("registers a listener with the same source once, and those of a namespace", async () => {
        received.length = 0;
        const client = await connect();
        client.socket.send("4once-only[1]");
        client.socket.send("4namespaced[5]");
        assert.equal(await client.next("4,namespaced"), "4,namespaced[5]");
        assert.equal(received.length, 1);
        client.socket.close();
    });

    it("keeps the listeners of the others when a client is gone", async () => {
        received.length = 0;
        const [a, b] = await Promise.all([connect(), connect()]);
        a.socket.close();
        await once(a.socket, "close");
        b.socket.send(`4echo${JSON.stringify(["still here", "callback/1"])}`);
        await b.next("5,1,echo");
        assert.deepEqual(received, [{ client: b.uuid, value: "still here" }]);
        const gone = connected.find(item => item.handshake.client_uuid === a.uuid)!;
        assert.throws(() => gone.emit("late", 1));
        assert.doesNotThrow(() => gone.on("late", () => {}));
        b.socket.close();
    });
});
