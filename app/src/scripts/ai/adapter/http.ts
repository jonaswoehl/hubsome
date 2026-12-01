import type { AiInstance } from "@src/types/index.js";

import shared from "@src/scripts/shared/index.js";

/** a failed call is tried again after these pauses, if the server is busy or briefly away */
const retryDelay = [1000, 3000];
const retryStatus = new Set([429, 502, 503, 504]);

/** the answer of an error is cut to this length - it may hold the whole request */
const errorTextLength = 500;

function wait(milliseconds: number, signal: AbortSignal): Promise<void> {
    return new Promise(function (resolve, reject) {
        const timer = setTimeout(resolve, milliseconds);
        signal.addEventListener("abort", function () {
            clearTimeout(timer);
            reject(signal.reason);
        }, { once: true });
    });
}

/**
 * sends a request to the provider of an instance and answers the response once it is ok - a busy server is tried
 * again, anything else is thrown as a status error with a stable reason (`ai_timeout`, `ai_unreachable`,
 * `ai_rate_limited`, `ai_provider_error`)
 */
export async function sendRequest(
    instance: AiInstance,
    url: string,
    init: { method: "GET" | "POST"; headers: Record<string, string>; body?: unknown },
    signal: AbortSignal
): Promise<Response> {
    for (let attempt = 0; ; attempt++) {
        let response: Response;
        try {
            response = await fetch(url, {
                method: init.method,
                headers: init.headers,
                ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
                signal
            });
        } catch (error) {
            if (signal.aborted) {
                throw new shared.status.StatusError(504, "ai_timeout", `the ai instance ${instance.code} did not answer in time`);
            }
            throw new shared.status.StatusError(
                502,
                "ai_unreachable",
                `the ai instance ${instance.code} can not be reached: ${error instanceof Error ? (error.cause instanceof Error ? error.cause.message : error.message) : String(error)}`
            );
        }
        if (response.ok) {
            return response;
        }
        const text = (await response.text().catch(() => "")).slice(0, errorTextLength);
        const delay = retryDelay.at(attempt);
        if (retryStatus.has(response.status) && delay !== undefined) {
            await wait(delay, signal);
            continue;
        }
        throw new shared.status.StatusError(
            response.status === 429 ? 429 : 502,
            response.status === 429 ? "ai_rate_limited" : "ai_provider_error",
            `the ai instance ${instance.code} answered ${response.status}${text ? `: ${text}` : ""}`
        );
    }
}
