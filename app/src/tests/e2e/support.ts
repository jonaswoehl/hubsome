/**
 * boots hubsome in the process of a test, without its servers, on the database of the run - see run.ts
 */
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import type { API, Article, Order, PaymentMethod } from "@src/types/index.js";

if (!/test/.test(process.env.DATABASE_NAME ?? "")) {
    throw "these tests write into the database - start them with `npm run test:e2e`, which gives them one of their own";
}

// the media the tests create go to a directory of their own, removed when the process ends - not into content/media,
// whose database is gone after the run. set before hubsome is loaded, which reads it when a file is written
const config = await import("../../config.js");
const mediaRoot = fs.mkdtempSync(path.join(os.tmpdir(), "hubsome-e2e-"));
config.app.media.path = mediaRoot;
config.app.media.path_absolute = path.join(mediaRoot, config.app.media.directory);
fs.mkdirSync(config.app.media.path_absolute);
process.on("exit", () => fs.rmSync(mediaRoot, { recursive: true, force: true }));

const { default: core } = await import("../../scripts/core/index.js");
const { default: hook } = await import("../../scripts/hook/index.js");
const { default: connection, disconnect } = await import("../../scripts/database/setup/connection.js");
export { core, hook, connection, disconnect };

const log = console.log;

/**
 * what hubsome writes to the console would hide the results of the tests - errors stay
 */
export async function boot(): Promise<void> {
    console.log = () => {};
    await core.boot.execute();
    while (core.boot.maintenanceMode) {
        await new Promise(resolve => setTimeout(resolve, 20));
    }
}

export function restoreConsole(): void {
    console.log = log;
}

export const get = <T>(resource: string): T[] => core.cache.core.get<T>(resource) ?? [];

/**
 * the reason of the error a call ends with - null when it does not
 */
export async function reason(call: () => Promise<unknown>): Promise<string | null> {
    try {
        await call();
        return null;
    } catch (error) {
        return (error as { reason?: string }).reason ?? String((error as { message?: string })?.message ?? error);
    }
}

export async function createArticle(data: { price: number; rate?: number; stock?: number }): Promise<Article> {
    const rate = data.rate ?? 19;
    const find = () => get<{ uuid: string; rate: number }>("tax_rate").find(item => Number(item.rate) === rate);
    if (!find()) {
        await hook["tax_rate/create"]({ name: `VAT ${rate}`, rate, created_by: "setup" } as never);
    }
    const uuid = crypto.randomUUID();
    await hook["article/create"]({
        uuid,
        name: `Article ${uuid.slice(0, 6)}`,
        price_sales: data.price,
        price_cost: 0,
        tax_rate_uuid: find()!.uuid,
        currency_uuid: get<{ uuid: string; iso_code: string }>("currency").find(item => item.iso_code?.toLowerCase() === "eur")?.uuid,
        published: true,
        stock_managed: data.stock !== undefined,
        stock: data.stock ?? null,
        created_by: "setup"
    } as never);
    return getArticle(uuid);
}

export const getArticle = (uuid: string): Article => get<Article>("article").find(item => item.uuid === uuid)!;
export const getOrder = (uuid: string): Order => get<Order>("order").find(item => item.uuid === uuid)!;

export async function createPaymentMethod(type: PaymentMethod["type"]): Promise<PaymentMethod> {
    const code = `${type.replace(/_/g, "-")}-${crypto.randomUUID().slice(0, 6)}`;
    await hook["payment_method/create"]({ type, code, name: code, active: true, created_by: "setup" } as never);
    return get<PaymentMethod>("payment_method").find(item => item.code === code)!;
}

/**
 * an api key that may do everything with orders - the owner of the carts of the tests
 */
export async function createKey(): Promise<API> {
    const { uuid } = await hook["api/create"]({ name: "test", active: true, created_by: "setup" } as never);
    const key = get<API>("api").find(item => item.uuid === uuid)!;
    const all = { create: true, read: true, update: true, delete: true };
    key.config.access.permission = all;
    key.config.resource.order = { ...key.config.resource.order!, active: true, permission: all };
    return key;
}

export async function createCart(owner: API, line: { uuid: string; amount: number }[]): Promise<string> {
    const { uuid } = await hook["cart/create"]({ resource: "api", resource_uuid: owner.uuid, identifier: crypto.randomUUID() } as never);
    await hook["cart/set-article"](uuid, line);
    return uuid;
}
