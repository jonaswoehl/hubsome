import fs from "node:fs";
import http from "node:http";
import https from "node:https";
import { pipeline } from "node:stream/promises";

import * as config from "@src/config.js";

export interface StorageResponse {
    status: number;
    headers: http.IncomingHttpHeaders;
    body: string;
}

/**
 * a request to a storage, with a text or a file as its body - a file is sent as it is read, with its length, which the
 * storages ask for. never throws for a status, only when the storage can not be reached
 */
export async function request(url: string, option: {
    method: string;
    headers?: Record<string, string>;
    body?: string;
    file?: { path: string; size: number };
}): Promise<StorageResponse> {
    return await new Promise(function (resolve, reject) {
        const client = url.startsWith("http:") ? http : https;
        const length = option.file?.size ?? (option.body !== undefined ? Buffer.byteLength(option.body) : 0);
        const req = client.request(url, {
            method: option.method,
            headers: { ...option.headers, ...(option.method === "GET" ? {} : { "content-length": String(length) }) },
            timeout: config.app.backup.storage_timeout
        }, function (res) {
            const chunks: Buffer[] = [];
            let size = 0;
            res.on("data", (chunk: Buffer) => {
                size += chunk.length;
                if (size <= config.app.backup.storage_body_limit) {
                    chunks.push(chunk);
                }
            });
            res.on("end", () => resolve({ status: res.statusCode ?? 0, headers: res.headers, body: Buffer.concat(chunks).toString("utf-8") }));
            res.on("error", reject);
        });
        req.on("timeout", () => req.destroy(new Error(`${new URL(url).host} did not answer in time`)));
        req.on("error", reject);
        if (option.file) {
            pipeline(fs.createReadStream(option.file.path), req).catch(reject);
        } else {
            req.end(option.body);
        }
    });
}

/** 
 * the message of an answer that is an error - from the json or xml of the storages, else its beginning 
 */
export function getErrorMessage({ status, body }: StorageResponse): string {
    const message = /<Message>([^<]*)<\/Message>/.exec(body)?.[1]
        ?? /"(?:error_description|message)"\s*:\s*"((?:[^"\\]|\\.)*)"/.exec(body)?.[1]
        ?? body.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 200);
    return `${status}${message ? ` ${message}` : ""}`;
}
