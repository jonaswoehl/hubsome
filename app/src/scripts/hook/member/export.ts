import type { File, MemberExport, Order, PaymentMethod, Resource, ResourceIdentifier, ResourceUUID, Setting } from "@src/types/index.js";

import format from "pg-format";

import * as config from "@src/config.js";
import { stripSecret } from "@src/scripts/api/guard.js";
import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import connection from "@src/scripts/database/setup/connection.js";
import hook from "@src/scripts/hook/index.js";
import { attemptValid } from "@src/scripts/shared/attempt-limit.js";
import { getMemberExportHandler } from "./export-handler.js";

/**
 * whether a member may export their data now - through the api and the website together, see `config.member.export`
 */
export function isMemberExportAllowed(memberUuid: ResourceUUID): boolean {
    const limit = config.member.export.attempt_limit;
    return attemptValid(`export:${memberUuid}`, limit.count, limit.window_ms);
}

/** the columns of a row that say nothing about the person, or sign them in */
const columnInternal = ["id", "password", "data"];

/**
 * a row without the internal columns - but those kept, e.g. the `data` of an event, which is what happened
 */
function toRow(row: Record<string, unknown>, keep: string[] = []): Record<string, unknown> {
    return stripSecret(Object.fromEntries(Object.entries(row).filter(([key]) => keep.includes(key) || !columnInternal.includes(key))));
}

async function select(table: string, condition: string, value: unknown[], keep: string[] = []): Promise<Record<string, unknown>[]> {
    const result = await connection.query<Record<string, unknown>>(`${format("SELECT * FROM %I", table)} WHERE ${condition} ORDER BY id`, value);
    return result.rows.map(row => toRow(row, keep));
}

/**
 * everything the instance keeps of a member as one object, readable by a machine (Art. 15 and 20 GDPR): the account with its
 * fields and images, the orders with their items, payments and invoices, subscriptions, redeemed vouchers, what the
 * member created in the custom resources, how they sign in (never the secrets) and the history of the account - and
 * what the extensions add with `utility.member.onExport`
 */
export default async function (
    uuid: ResourceUUID,
    /** in case the account is one of a custom resource based on the member template */
    resourceCode?: ResourceIdentifier | null
): Promise<MemberExport> {
    const resource = resourceCode || "member";
    const memberData = await database.member.data.get(uuid, resource === "member" ? undefined : resource);
    if (!memberData) {
        throw `member with uuid ${uuid} not found`;
    }
    const root = core.cache.core.get<Setting>("setting").core.link.root;
    const own = "resource = $1 AND resource_uuid = $2";
    const orders = (core.cache.core.get<Order>("order") ?? []).filter(item => item.resource === resource && item.resource_uuid === uuid);
    const orderRow = await select("order", own, [resource, uuid]);
    const created: Record<string, Record<string, unknown>[]> = {};
    for (const { code } of core.cache.core.get<Resource>("resource") ?? []) {
        const rows = await select(code, "created_by = $1 AND uuid <> $1", [uuid]);
        if (rows.length > 0) {
            created[code] = rows;
        }
    }
    const extension: Record<string, unknown> = {};
    for (const { extension_code: extensionCode, handler } of getMemberExportHandler()) {
        const data = await handler.export({ resource, uuid });
        if (data !== undefined && data !== null) {
            extension[extensionCode] = extensionCode in extension ? [extension[extensionCode], data].flat() : data;
        }
    }
    return {
        meta: { created_at: new Date(), name: root.name ?? null, url: root.url ?? null, resource, uuid },
        account: toRow(memberData),
        image: (core.cache.core.get<File>("file") ?? [])
            .filter(item => item.kind === "media" && item.path?.startsWith(`/${resource}/${uuid}/`) && (item.config as { original?: boolean } | null)?.original)
            .map(item => `${root.url ?? ""}/media${item.path}/${item.name}.${item.extension}`),
        order: orderRow.map(function (row) {
            const order = orders.find(item => item.uuid === row.uuid);
            return {
                ...row,
                article: order?.article?.map((item: { snapshot?: unknown }) => item.snapshot ?? null) ?? null,
                payment: order?.payment?.map(({ amount, created_at, payment_method }) => ({
                    amount,
                    created_at,
                    payment_method: (payment_method as PaymentMethod | null)?.name ?? null
                })) ?? null,
                invoice: order?.invoice?.map(({ reference_number, type, created_at }) => ({ reference_number, type, created_at })) ?? null
            };
        }),
        subscription: await select("subscription", own, [resource, uuid]),
        voucher_redemption: await select("voucher_redemption", own, [resource, uuid]),
        created,
        signin: {
            passkey: (await select("passkey", own, [resource, uuid])).map(({ name, device_type, created_at, last_used_at }) => ({ name, device_type, created_at, last_used_at })),
            two_factor: (await select("two_factor", own, [resource, uuid])).map(({ active, created_at, last_used_at }) => ({ active, created_at, last_used_at })),
            device: hook["token/access/get-by-resource"](uuid, resource).map(({ name, created_at, last_used_at }) => ({ name, created_at, last_used_at: last_used_at ?? null }))
        },
        event: (await select("event", own, [resource, uuid], ["data"])).map(({ event, created_at, data }) => ({ event, created_at, data })),
        extension
    };
}
