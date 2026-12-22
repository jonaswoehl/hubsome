import type { BackupStorage, BackupTargetS3 } from "@types";

import crypto from "node:crypto";

import { getErrorMessage, request, type StorageResponse } from "./request.js";

/**
 * a bucket of S3 or of a storage that speaks its language (MinIO, Cloudflare R2, Hetzner, Wasabi, Backblaze …) - signed with
 * AWS signature version 4, without the sdk
 */

const hash = (value: string) => crypto.createHash("sha256").update(value).digest("hex");
const hmac = (key: crypto.BinaryLike, value: string) => crypto.createHmac("sha256", key).update(value).digest();

/**
 * as the signature encodes: everything but the unreserved characters
 */
const encode = (value: string) => encodeURIComponent(value).replace(/[!'()*]/g, char => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);

export function sign(option: {
    method: string;
    url: URL;
    region: string;
    access_key: string;
    secret_key: string;
    date?: Date;
    /** the sha256 of the body, or `UNSIGNED-PAYLOAD` for a file that is sent as it is read */
    payload?: string;
}): Record<string, string> {
    const { method, url, region } = option;
    const time = (option.date ?? new Date()).toISOString().replace(/[-:]|\.\d{3}/g, "");
    const day = time.slice(0, 8);
    const payload = option.payload ?? hash("");
    const headers: Record<string, string> = { host: url.host, "x-amz-content-sha256": payload, "x-amz-date": time };
    const signed = Object.keys(headers).sort();
    const query = [...url.searchParams].map(([key, value]) => `${encode(key)}=${encode(value)}`).sort().join("&");
    const canonical = [
        method,
        url.pathname,
        query,
        ...signed.map(name => `${name}:${headers[name]}`),
        "",
        signed.join(";"),
        payload
    ].join("\n");
    const scope = `${day}/${region}/s3/aws4_request`;
    const key = hmac(hmac(hmac(hmac(`AWS4${option.secret_key}`, day), region), "s3"), "aws4_request");
    const signature = hmac(key, ["AWS4-HMAC-SHA256", time, scope, hash(canonical)].join("\n")).toString("hex");
    return { ...headers, authorization: `AWS4-HMAC-SHA256 Credential=${option.access_key}/${scope}, SignedHeaders=${signed.join(";")}, Signature=${signature}` };
}

export function createS3(config: BackupTargetS3["config"]): BackupStorage {
    const region = config.region || "us-east-1";
    const endpoint = new URL(config.endpoint || `https://s3.${region}.amazonaws.com`);
    const prefix = (config.prefix ?? "").replace(/^\/+|\/+$/g, "");
    const toKey = (name: string) => (prefix ? `${prefix}/${name}` : name);

    async function call(method: string, key: string, option: { query?: Record<string, string>; file?: { path: string; size: number } } = {}): Promise<StorageResponse> {
        const url = new URL(endpoint);
        const path = key.split("/").map(encode).join("/");
        if (config.path_style) {
            url.pathname = `/${encode(config.bucket)}/${path}`;
        } else {
            url.host = `${config.bucket}.${endpoint.host}`;
            url.pathname = `/${path}`;
        }
        for (const [name, value] of Object.entries(option.query ?? {})) {
            url.searchParams.set(name, value);
        }
        const headers = sign({
            method,
            url,
            region,
            access_key: config.access_key,
            secret_key: config.secret_key ?? "",
            ...(option.file ? { payload: "UNSIGNED-PAYLOAD" } : {})
        });
        // the query as it is signed - `URLSearchParams` writes a space as `+`
        const query = [...url.searchParams].map(([name, value]) => `${encode(name)}=${encode(value)}`).sort().join("&");
        const response = await request(`${url.origin}${url.pathname}${query ? `?${query}` : ""}`, { method, headers, ...(option.file ? { file: option.file } : {}) });
        if (response.status >= 300) {
            throw `S3 ${method} ${response.status === 301 ? "wrong region or endpoint" : getErrorMessage(response)}`;
        }
        return response;
    }

    return {
        async upload(file) {
            await call("PUT", toKey(file.name), { file });
        },
        async list() {
            const item: { id: string; name: string }[] = [];
            let token: string | null = null;
            do {
                const { body }: StorageResponse = await call("GET", "", {
                    query: { "list-type": "2", prefix: prefix ? `${prefix}/` : "", ...(token ? { "continuation-token": token } : {}) }
                });
                for (const [, key] of body.matchAll(/<Key>([^<]+)<\/Key>/g)) {
                    const id = key!.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&apos;/g, "'");
                    item.push({ id, name: id.split("/").at(-1) ?? id });
                }
                token = /<IsTruncated>true<\/IsTruncated>/.test(body) ? /<NextContinuationToken>([^<]+)</.exec(body)?.[1] ?? null : null;
            } while (token);
            return item;
        },
        async remove(id) {
            await call("DELETE", id);
        }
    };
}
