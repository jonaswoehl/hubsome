import type { Application } from "express";

import http from "http";
import https from "https";
import fs from "fs/promises";
import path from "path";

import * as config from "@src/config.js";

export async function create(app: Application) {
    // serve the app directly over http, no redirect to https, so the
    // instance is reachable via both http and https
    const serverHttp = http.createServer(app);
    const serverHttps = https.createServer(
        {
            key: await fs.readFile(
                path.join(
                    config.app.root,
                    config.app.certificate.path,
                    config.app.certificate.directory,
                    "key.pem"
                )
            ),
            cert: await fs.readFile(
                path.join(
                    config.app.root,
                    config.app.certificate.path,
                    config.app.certificate.directory,
                    "cert.pem"
                )
            )
        },
        app
    );
    const runHttpServer: Promise<void> = new Promise(function (
        resolve,
        reject
    ) {
        serverHttp.listen(config.app.port.http, function () {
            console.log(
                `http server listening on port ${config.app.port.http}`
            );
            resolve();
        });
    });
    const runHttpsServer: Promise<void> = new Promise(function (
        resolve,
        reject
    ) {
        serverHttps.listen(config.app.port.https, function () {
            console.log(
                `https server listening on port ${config.app.port.https}`
            );
            resolve();
        });
    });
    await Promise.all([runHttpServer, runHttpsServer]);
    return { http: serverHttp, https: serverHttps };
}
