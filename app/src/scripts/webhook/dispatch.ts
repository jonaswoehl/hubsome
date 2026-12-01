import type { EventRaw, ResourceUUID, Webhook } from "@src/types/index.js";

import crypto from "crypto";

import database from "@src/scripts/database/index.js";
import shared from "@src/scripts/shared/index.js";
// the cache directly rather than through the core module - this is imported by the hook that records
// the events, which the core module itself loads
import { get } from "@src/scripts/core/cache/core.js";

import { getEventKey, isSubscribed } from "./catalog.js";
import { runEventHandler } from "./handler.js";

/**
 * sends the events hubsome records to the webhooks that subscribed to them.
 *
 * a delivery sends the event with the http method of the webhook (POST unless set otherwise) - as
 * json in the body, or for a GET, which has none, as the params of its query (the `data` json
 * encoded). it is signed with the secret of the webhook:
 *
 * - `X-Hubsome-Event`: the key of the event, e.g. `page.update`
 * - `X-Hubsome-Delivery`: the uuid of the delivery, the same for every attempt of it
 * - `X-Hubsome-Timestamp`: the unix time in seconds the attempt was signed at
 * - `X-Hubsome-Signature`: `sha256=` and the hex HMAC-SHA256 of `<timestamp>.<content>` with the
 *   secret - the content is the body, for a GET the query string without its leading `?`
 *
 * a response with a 2xx status is a success. a timeout, a network error, a 429 or a 5xx is tried again
 * after a while, up to `attemptDelay.length` times - in memory, so a restart drops the retries pending.
 * every delivery is logged with how it went (`webhook_delivery`). none of this ever fails or holds up
 * the write that recorded the event
 */

/** the wait before each attempt, in milliseconds */
const attemptDelay = [0, 5_000, 30_000];

/** how long an attempt may take */
const attemptTimeout = 10_000;

export interface WebhookPayload {
    /** the uuid of the delivery */
    id: ResourceUUID;
    /** the key of the event, e.g. `page.update` */
    event: string;
    /** the uuid of the event in the history of hubsome, null for a test */
    event_uuid: ResourceUUID | null;
    /** what happened, e.g. `update` or `media/create` */
    action: string;
    /** `core`, or the extension the event belongs to */
    source: string;
    resource: string;
    resource_uuid: ResourceUUID;
    /** whoever triggered the event, null if unknown */
    created_by: ResourceUUID | null;
    created_at: string;
    /** what hubsome recorded about the event, e.g. the fields an update changed - secrets are redacted */
    data: Record<string, unknown> | null;
}

export interface WebhookDeliveryResult {
    success: boolean;
    status: number | null;
    error: string | null;
    attempt: number;
    duration: number | null;
}

function sign(secret: string, timestamp: number, content: string): string {
    return crypto.createHmac("sha256", secret).update(`${timestamp}.${content}`).digest("hex");
}

/** what is sent, and what of it is signed */
interface WebhookRequest {
    url: string;
    body: string | null;
    content: string;
}

/**
 * the payload as the request of the method of the webhook - in the body, or for a GET in the query,
 * next to the params the url of the webhook may already have
 */
function toRequest(webhook: Webhook, payload: WebhookPayload): WebhookRequest {
    if (webhook.method !== "get") {
        const body = JSON.stringify(payload);
        return { url: webhook.url, body, content: body };
    }
    const url = new URL(webhook.url);
    for (const [key, value] of Object.entries(payload)) {
        url.searchParams.set(
            key,
            value === null ? "" : typeof value === "object" ? JSON.stringify(value) : String(value)
        );
    }
    return { url: url.toString(), body: null, content: url.searchParams.toString() };
}

function wait(milliseconds: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, milliseconds));
}

/** whether a failed attempt is worth another one - a client error stays one */
function isRetryable(status: number | null): boolean {
    return status === null || status === 429 || status >= 500;
}

async function attempt(webhook: Webhook, secret: string, payload: WebhookPayload, request: WebhookRequest): Promise<Omit<WebhookDeliveryResult, "attempt">> {
    const timestamp = Math.floor(Date.now() / 1000);
    const t0 = performance.now();
    try {
        const response = await fetch(request.url, {
            // in upper case - fetch only does so on its own for some methods, a `patch` would be sent as it is
            method: (webhook.method ?? "post").toUpperCase(),
            headers: {
                ...(request.body !== null ? { "Content-Type": "application/json" } : {}),
                "User-Agent": "hubsome-webhook",
                "X-Hubsome-Event": payload.event,
                "X-Hubsome-Delivery": payload.id,
                "X-Hubsome-Timestamp": String(timestamp),
                "X-Hubsome-Signature": `sha256=${sign(secret, timestamp, request.content)}`
            },
            body: request.body,
            // a redirect is reported rather than followed - the address of the webhook is to be fixed
            redirect: "manual",
            signal: AbortSignal.timeout(attemptTimeout)
        });
        // the body is read to free the connection, its content does not matter
        await response.arrayBuffer().catch(() => null);
        return {
            success: response.ok,
            status: response.status,
            error: response.ok ? null : `HTTP ${response.status}${response.statusText ? ` ${response.statusText}` : ""}`,
            duration: Math.round(performance.now() - t0)
        };
    } catch (error) {
        const name = (error as { name?: string })?.name;
        return {
            success: false,
            status: null,
            error: name === "TimeoutError"
                ? `no response within ${attemptTimeout / 1000} seconds`
                : String((error as { cause?: unknown })?.cause ?? (error as Error)?.message ?? error),
            duration: Math.round(performance.now() - t0)
        };
    }
}

/**
 * sends a payload to a webhook, with retries, and logs how it went
 */
export async function deliver(
    webhook: Webhook,
    payload: WebhookPayload,
    options?: { retry?: boolean }
): Promise<WebhookDeliveryResult> {
    const request = toRequest(webhook, payload);
    const secret = await database.webhook.data.getSecret(webhook.uuid);
    let result: WebhookDeliveryResult = {
        success: false,
        status: null,
        error: "the webhook has no secret",
        attempt: 0,
        duration: null
    };
    if (secret) {
        const attemptMax = options?.retry === false ? 1 : attemptDelay.length;
        for (let index = 0; index < attemptMax; index++) {
            if (attemptDelay[index]) {
                await wait(attemptDelay[index]!);
            }
            result = { ...(await attempt(webhook, secret, payload, request)), attempt: index + 1 };
            if (result.success || !isRetryable(result.status)) {
                break;
            }
        }
    }
    try {
        await database.webhook_delivery.data.create({
            uuid: payload.id,
            webhook_uuid: webhook.uuid,
            event_uuid: payload.event_uuid,
            event: payload.event,
            success: result.success,
            status: result.status,
            error: result.error,
            attempt: result.attempt,
            duration: result.duration
        });
    } catch (error) {
        console.error("[scripts/webhook/dispatch] unable to log the delivery", error);
    }
    if (!result.success) {
        console.warn(`[scripts/webhook/dispatch] delivery of ${payload.event} to webhook ${webhook.uuid} failed after ${result.attempt} attempt(s): ${result.error}`);
    }
    return result;
}

/**
 * the data of an event as a webhook is sent it - the call of an ai instance keeps its prompt and answer for debugging
 * in the event, but they may hold anything the backend handed the ai (content, data of members) and never leave the
 * instance
 */
function toPayloadData(event: EventRaw): EventRaw["data"] {
    if (!event.data || event.resource !== "ai_instance" || event.event !== "request") {
        return event.data ?? null;
    }
    const { prompt: _prompt, response: _response, ...data } = event.data;
    return data;
}

function toPayload(event: EventRaw): WebhookPayload {
    const createdAt = event.created_at instanceof Date ? event.created_at : new Date(event.created_at ?? Date.now());
    return {
        id: shared.uuid.create(),
        event: getEventKey(event),
        event_uuid: event.uuid,
        action: event.event,
        source: event.source ?? "core",
        resource: event.resource,
        resource_uuid: event.resource_uuid,
        created_by: event.created_by ?? null,
        created_at: createdAt.toISOString(),
        data: toPayloadData(event)
    };
}

/**
 * sends a recorded event to every active webhook that subscribed to it - in the background, the
 * caller does not wait for the deliveries and is never failed by them
 */
export function dispatchEvent(event: EventRaw): void {
    // the handlers of the extensions first - they do not depend on any webhook being set up
    runEventHandler(event);
    try {
        const webhookAll = get<Webhook>("webhook") ?? [];
        if (webhookAll.length === 0) {
            return;
        }
        const eventKey = getEventKey(event);
        for (const webhook of webhookAll) {
            if (!webhook.active || !isSubscribed(webhook.event ?? [], eventKey)) {
                continue;
            }
            // a payload of its own per webhook, as the uuid of the delivery is
            deliver(webhook, toPayload(event)).catch(function (error) {
                console.error(`[scripts/webhook/dispatch] delivery to webhook ${webhook.uuid} failed`, error);
            });
        }
    } catch (error) {
        // e.g. the cache is not built yet while hubsome boots
        console.error("[scripts/webhook/dispatch] unable to dispatch event", error);
    }
}

/**
 * sends a recorded event by its uuid to every active webhook that subscribed to it - in the background, the
 * caller does not wait for the deliveries and is never failed by them
 */
export async function dispatchEventByUuid(eventUuid: ResourceUUID): Promise<void> {
    try {
        const event = await database.event.data.get(eventUuid);
        if (!event) {
            throw `event with uuid ${eventUuid} not found`
        }
        dispatchEvent(event);
    } catch(error) {
        console.error("[scripts/webhook/dispatch] unable to dispatch event", error);
    }
}

/**
 * sends a test event (`webhook.test`) to a webhook, whatever it subscribed to and whether it is
 * active - once, without retries, and waits for the result
 */
export async function deliverTest(webhook: Webhook, createdBy: ResourceUUID | null): Promise<WebhookDeliveryResult> {
    return await deliver(webhook, {
        id: shared.uuid.create(),
        event: "webhook.test",
        event_uuid: null,
        action: "test",
        source: "core",
        resource: "webhook",
        resource_uuid: webhook.uuid,
        created_by: createdBy,
        created_at: new Date().toISOString(),
        data: null
    }, { retry: false });
}
