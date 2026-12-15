import { test, describe, after, before } from "node:test";
import initialize from "../../scripts/database/setup/initialize.js";
import { connect, disconnect } from "../../scripts/database/setup/connection.js";
import { exec } from "child_process";
import fs from "fs/promises";
import * as config from "../../config.js";
import path from "path";
import net from "net";
import email from "../../scripts/email/index.js";
import database from "../../scripts/database/index.js";
import hook from "../../scripts/hook/index.js";
import { initializeResource } from "../../scripts/core/cache/core.js";

before(async function () {
    await connect();
});

after(async function () {
    await disconnect();
});

describe("database", function () {
    test("integrity", async function (t) {
        await initialize(null, {
            simulate: true,
            internal: true,
            throw: true
        });
    });
});

describe("dependencies", function () {
    test("up to date", async function () {
        function isNodeModulesUpToDate() {
            return new Promise(function (resolve, reject) {
                exec("npm ci --dry-run", function (error, stdout, stderr) {
                    if (
                        error ||
                        stderr.includes("added") ||
                        stderr.includes("removed") ||
                        stderr.includes("changed")
                    ) {
                        reject("node_modules is outdated");
                    } else {
                        resolve();
                    }
                });
            });
        }

        await isNodeModulesUpToDate();
    });
});

describe("file system access", function () {
    for (const item of [
        "asset",
        "runtime",
        "file",
        "media",
        "theme",
        "backup",
        "certificate"
    ]) {
        test(item, async function () {
            await fs.access(
                path.join(
                    config.app.root,
                    config.app[item].path,
                    config.app[item].directory
                ),
                fs.constants.R_OK
            );
            await fs.access(
                path.join(
                    config.app.root,
                    config.app[item].path,
                    config.app[item].directory
                ),
                fs.constants.W_OK
            );
        });
    }
});

describe("email", async function () {
    for (const item of [465, 587]) {
        test(`port ${item}`, async function () {
            await checkPortAvailability(item);
        });
    }
    const mailboxDefault = await database.mailbox.data.getDefault();
    test("default mailbox defined", function () {
        if (!mailboxDefault) {
            throw `no default mailbox found`;
        }
    });
    test("default mailbox credentials valid", async function () {
        database.mailbox.shared.extend(mailboxDefault);
        await email.connection.verify(mailboxDefault);
    });
    test("token in signin template", async function () {
        await initializeResource("setting");
        const templateEmailSignin =
            (await database.template.all.get()).find(function (item) {
                return (
                    item.type === "view" &&
                    item.kind === "email" &&
                    item.code === "signin"
                );
            }) ?? null;
        if (!templateEmailSignin) {
            throw `no default email signin template found in database`;
        }
        await database.template.shared.extend(templateEmailSignin);
        await hook["template/validate"](templateEmailSignin);
    });
});

describe("sites", function () {
    for (const item of database.page.setup.insert) {
        test(`default page ${item.slug}`, async function () {
            const pageData = await database.page.data.getBySlug(item.slug);
            if (!pageData) {
                throw `default page ${item.slug} not found in database`;
            }
        });
    }

    test("default post collection", async function() {
        const collections = await database.collection.all.get();
        if(!collections.some(function(item) {
            return item.default && item.type === "post"
        })) {
            throw "no default post collection found"
        }
    })
});

describe("network", function () {
    for (const item of ["http", "https"]) {
        test(item, async function () {
            await checkPortAvailability(config.app.port[item]);
        });
    }
});

/**
 *
 * @param {number} port
 * @returns {Promise<void>}
 */
function checkPortAvailability(port) {
    return new Promise(function (resolve, reject) {
        const server = net.createServer();
        server.once("error", function (error) {
            switch (error.code) {
                case "EADDRINUSE":
                    return reject(`port ${port} is already in use.`);
                default:
                    return reject(error);
            }
        });
        server.once("listening", function () {
            server.close(function () {
                resolve();
            });
        });
        server.listen(port);
    });
}
