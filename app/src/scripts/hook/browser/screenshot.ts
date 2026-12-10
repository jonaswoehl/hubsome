import http from "node:http";
import net from "node:net";
import type { AddressInfo } from "node:net";
import type { Duplex } from "node:stream";
import * as puppeteer from "puppeteer";

import type { BrowserScreenshotOptions } from "@src/types/index.js";
import { assertPublicHost, isPublicAddress, parsePublicUrl, publicLookup, getHostname } from "@src/scripts/shared/network.js";

/** the most a page may load in all - what lies beyond is cut off */
const BYTE_LIMIT = 30 * 1024 * 1024;
/** the most screenshots waiting for their turn - one browser runs at a time */
const QUEUE_LIMIT = 10;

let queue: Promise<unknown> = Promise.resolve();
let waiting = 0;

function clamp(value: number | undefined, min: number, max: number, fallback: number): number {
    return typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : fallback;
}

/** `host:port` of a CONNECT, with the brackets of an ipv6 address */
function parseAuthority(value: string | undefined): { host: string; port: number } | null {
    const match = value?.match(/^\[?([^\[\]]+?)\]?:(\d{1,5})$/);
    const port = Number(match?.[2]);
    const host = match?.[1];
    if (!host || !port || port > 65535) {
        return null;
    }
    return { host, port };
}

/**
 * the proxy every connection of the browser goes through, on a free port of loopback for this screenshot only. it
 * resolves every hostname itself with `publicLookup` and connects to public addresses only - so a page can not make
 * the browser reach the instance or its network, whatever it loads and wherever it redirects. https and websockets
 * come as CONNECT, plain http as a request with the whole url. what it lets through counts against BYTE_LIMIT
 */
export async function startProxy(): Promise<{ port: number; close: () => Promise<void> }> {
    const sockets = new Set<Duplex>();
    let bytes = 0;
    const track = function (socket: Duplex) {
        sockets.add(socket);
        socket.on("close", () => sockets.delete(socket));
        socket.on("data", function (chunk: Buffer) {
            bytes += chunk.length;
            if (bytes > BYTE_LIMIT) {
                for (const item of sockets) {
                    item.destroy();
                }
            }
        });
    };
    const allowed = (host: string) => !net.isIP(host) || isPublicAddress(host);
    const server = http.createServer(function (request, response) {
        let target: URL;
        try {
            target = new URL(request.url ?? "");
        } catch {
            response.writeHead(400).end();
            return;
        }
        const host = getHostname(target);
        if (target.protocol !== "http:" || !allowed(host)) {
            response.writeHead(403).end();
            return;
        }
        const headers = { ...request.headers };
        delete headers["proxy-connection"];
        delete headers["proxy-authorization"];
        const upstream = http.request(
            {
                host,
                port: Number(target.port) || 80,
                method: request.method,
                path: `${target.pathname}${target.search}`,
                headers,
                // a connection of its own per request, none kept for the next
                agent: false,
                lookup: publicLookup
            },
            function (answer) {
                track(answer.socket);
                response.writeHead(answer.statusCode ?? 502, answer.headers);
                answer.pipe(response);
            }
        );
        upstream.on("error", function () {
            if (!response.headersSent) {
                response.writeHead(502);
            }
            response.end();
        });
        request.pipe(upstream);
    });
    server.on("connect", function (request: http.IncomingMessage, socket: Duplex, head: Buffer) {
        sockets.add(socket);
        socket.on("close", () => sockets.delete(socket));
        socket.on("error", () => socket.destroy());
        const authority = parseAuthority(request.url);
        if (!authority || !allowed(authority.host)) {
            socket.end("HTTP/1.1 403 Forbidden\r\n\r\n");
            return;
        }
        const upstream = net.connect({ host: authority.host, port: authority.port, lookup: publicLookup }, function () {
            socket.write("HTTP/1.1 200 Connection Established\r\n\r\n");
            if (head.length) {
                upstream.write(head);
            }
            upstream.pipe(socket);
            socket.pipe(upstream);
        });
        track(upstream);
        upstream.on("error", function () {
            socket.end("HTTP/1.1 502 Bad Gateway\r\n\r\n");
        });
        socket.on("close", () => upstream.destroy());
    });
    // nothing but the browser on the same machine reaches it, and only while the screenshot is taken
    await new Promise<void>((resolve, reject) => {
        server.once("error", reject);
        server.listen(0, "127.0.0.1", () => resolve());
    });
    return {
        port: (server.address() as AddressInfo).port,
        close: () =>
            new Promise<void>(function (resolve) {
                for (const item of sockets) {
                    item.destroy();
                }
                server.close(() => resolve());
                server.closeAllConnections();
            })
    };
}

async function capture(url: URL, options: BrowserScreenshotOptions): Promise<Buffer> {
    const width = clamp(options.width, 320, 3840, 1440);
    const height = clamp(options.height, 320, 2160, 900);
    const scale = clamp(options.scale, 1, 3, 1);
    const timeout = clamp(options.timeout, 5000, 60000, 20000);
    const wait = clamp(options.wait, 0, 5000, 500);
    const format = options.format === "jpeg" || options.format === "webp" ? options.format : "png";
    const deadline = Date.now() + timeout;
    const remaining = () => Math.max(1000, deadline - Date.now());

    const proxy = await startProxy();
    let browser: puppeteer.Browser | null = null;
    // a page that hangs the browser itself is ended by closing it
    const timer = setTimeout(() => void browser?.close().catch(() => null), timeout + 5000);
    try {
        browser = await puppeteer.launch({
            args: [
                "--font-render-hinting=none",
                // no sandbox of chromium's own - the container has none to offer it
                "--no-sandbox",
                // every connection through the proxy, loopback included (chromium would go there directly otherwise)
                `--proxy-server=http://127.0.0.1:${proxy.port}`,
                "--proxy-bypass-list=<-loopback>",
                // quic and webrtc would leave the proxy behind
                "--disable-quic",
                "--force-webrtc-ip-handling-policy=disable_non_proxied_udp",
                "--disable-background-networking",
                "--disable-extensions",
                "--mute-audio",
                "--no-first-run"
            ]
        });
        const session = await browser.target().createCDPSession().catch(() => null);
        await session?.send("Browser.setDownloadBehavior", { behavior: "deny" }).catch(() => null);
        const page = await browser.newPage();
        page.on("dialog", (dialog) => void dialog.dismiss().catch(() => null));
        page.on("popup", (popup) => void popup?.close().catch(() => null));
        page.setDefaultTimeout(remaining());
        await page.setViewport({ width, height, deviceScaleFactor: scale });
        if (options.color_scheme === "light" || options.color_scheme === "dark") {
            await page.emulateMediaFeatures([{ name: "prefers-color-scheme", value: options.color_scheme }]);
        }
        let response: puppeteer.HTTPResponse | null;
        try {
            response = await page.goto(url.toString(), { waitUntil: "load", timeout: remaining() });
        } catch (error) {
            if ((error as Error)?.name === "TimeoutError") {
                throw `the page ${url.origin} did not load within ${timeout / 1000} seconds`;
            }
            throw `the page ${url.origin} could not be loaded`;
        }
        if (!response) {
            throw `the page ${url.origin} could not be loaded`;
        }
        if (response.status() >= 400) {
            throw `the page ${url.origin} answered with HTTP ${response.status()}`;
        }
        // a page that keeps a connection open never comes to rest - it is taken as it is then
        await page.waitForNetworkIdle({ idleTime: 500, timeout: Math.min(remaining(), 8000) }).catch(() => null);
        await page.evaluate("document.fonts.ready").catch(() => null);
        if (wait) {
            await new Promise((resolve) => setTimeout(resolve, Math.min(wait, remaining())));
        }
        const image = await page.screenshot({
            type: format,
            ...(format === "png" ? {} : { quality: clamp(options.quality, 1, 100, 80) }),
            captureBeyondViewport: false
        });
        return Buffer.from(image);
    } finally {
        clearTimeout(timer);
        await browser?.close().catch(() => null);
        await proxy.close();
    }
}

/**
 * takes a screenshot of the page at `url` as a public visitor sees it: in a fresh chromium without cookies, of the
 * viewport only. every connection of the browser goes through a proxy that reaches public addresses only, so the url
 * - and whatever its page loads or redirects to - can not reach the instance or its network. one browser runs at a
 * time, the others wait for their turn
 */
export default async function (url: string, options: BrowserScreenshotOptions = {}): Promise<Buffer> {
    const parsed = parsePublicUrl(url);
    await assertPublicHost(getHostname(parsed));
    if (waiting >= QUEUE_LIMIT) {
        throw "too many screenshots are waiting - try again later";
    }
    waiting++;
    const run = queue.then(
        () => capture(parsed, options),
        () => capture(parsed, options)
    );
    queue = run.catch(() => null).finally(() => waiting--);
    return await run;
}
