import http from "http";
import https from "https";
import { promises as fs } from "fs";
import path from "path";
import * as config from "../../../config.js";

/**
 *
 * @param {import("express").Application} app the express app object
 * @returns
 */
async function create(app) {
    try {
        const serverHttp = http.createServer(function (req, res) {
            if (!req.headers.host || req.url) {
                return;
            }
            res.writeHead(301, {
                Location: `https://${req.headers.host + req.url}`
            });
            res.end();
        });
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
        const runHttpServer = /** @type {Promise<void>} */ (
            new Promise(function (resolve, reject) {
                serverHttp.listen(config.app.port.http, function () {
                    console.log(
                        `http server listening on port ${config.app.port.http}`
                    );
                    resolve();
                });
            })
        );
        const runHttpsServer = /** @type {Promise<void>} */ (
            new Promise(function (resolve, reject) {
                serverHttps.listen(config.app.port.https, function () {
                    console.log(
                        `https server listening on port ${config.app.port.https}`
                    );
                    resolve();
                });
            })
        );
        await Promise.all([runHttpServer, runHttpsServer]);
        return serverHttps;
    } catch (error) {
        throw error;
    }
}

export { create };
