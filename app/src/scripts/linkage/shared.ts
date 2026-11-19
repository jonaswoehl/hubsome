import type {
    HTTPMethod,
    LinkageClient,
    LinkageServer
} from "@src/types/index.js";

import { decrypt } from "@src/scripts/shared/password.js";

/**
 * the token a request to the other instance is authenticated with - for a client it is the token of
 * its own, stored encrypted at the client entry, as the api tokens themselves are only kept hashed
 */
function getToken(serverItem: LinkageServer | LinkageClient, type: "client" | "server"): string {
    if (type === "server") {
        return decrypt((serverItem as LinkageServer).token);
    }
    const { token, domain } = serverItem as LinkageClient;
    if (!token) {
        throw `the linkage client ${domain} has no token - save the linkage settings once to create one`;
    }
    return decrypt(token);
}

type LinkageFetchOptions = {
    method: HTTPMethod;
    headers: {
        Authorization: string;
        Cookie: string;
        ["Content-Type"]: string;
    };
    body?: string;
};

export function getFetchOptions(
    serverItem: LinkageClient,
    type: "client",
    method: HTTPMethod,
    body?: Record<string, any> | null,
    cookie?: string | null
): LinkageFetchOptions;
export function getFetchOptions(
    serverItem: LinkageServer,
    type: "server",
    method: HTTPMethod,
    body?: Record<string, any> | null,
    cookie?: string | null
): LinkageFetchOptions;
export function getFetchOptions(
    serverItem: LinkageServer | LinkageClient,
    type: "client" | "server",
    method: HTTPMethod,
    body?: Record<string, any> | null,
    cookie?: string | null
): LinkageFetchOptions {
    const options: LinkageFetchOptions = {
        method,
        headers: {
            Authorization: `Bearer ${getToken(serverItem, type)}`,
            Cookie: cookie ?? "",
            ["Content-Type"]: ""
        }
    };
    if (body) {
        options.headers["Content-Type"] = "application/json";
        options.body = JSON.stringify(body);
    }
    return options;
}
