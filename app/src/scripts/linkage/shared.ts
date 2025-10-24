import type {
    HTTPMethod,
    LinkageClient,
    LinkageServer
} from "@src/types/index.js";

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
            Authorization: `Bearer ${type === "server" ? (serverItem as LinkageServer).token : (serverItem as LinkageClient).api.token.token}`,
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
