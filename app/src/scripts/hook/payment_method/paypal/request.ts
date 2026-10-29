import type { ResourceUUID } from "@src/types/index.js";

import getAccessToken, { getApiURL } from "./get-access-token.js";

/**
 * a call of the paypal rest api with the access token of the payment method - throws the error paypal
 * answers with, so a caller sees why (e.g. `INVALID_RESOURCE_ID`)
 */
export async function paypalRequest<T = Record<string, any>>(
    path: string,
    options: { method?: "GET" | "POST" | "PATCH"; body?: unknown; payment_method_uuid?: ResourceUUID | undefined } = {}
): Promise<T> {
    const response = await fetch(`${getApiURL(options.payment_method_uuid)}${path}`, {
        method: options.method ?? "GET",
        headers: {
            Authorization: `Bearer ${await getAccessToken(options.payment_method_uuid)}`,
            "Content-Type": "application/json",
            Accept: "application/json",
            Prefer: "return=representation"
        },
        ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {})
    });
    if (response.status === 204) {
        return {} as T;
    }
    const data = await response.json().catch(() => ({})) as Record<string, any>;
    if (!response.ok) {
        const detail = Array.isArray(data.details) ? data.details.map((item: Record<string, any>) => item.issue ?? item.description).join(", ") : "";
        throw `paypal ${options.method ?? "GET"} ${path} failed with ${response.status}: ${data.name ?? ""} ${data.message ?? ""} ${detail}`.trim();
    }
    return data as T;
}
