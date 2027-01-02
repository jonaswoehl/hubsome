/**
 * a new version of a theme arrives with its files - the boot takes its config.json over into the database, see
 * scripts/theme/active.ts. run with `npm run test:e2e` after a build
 */
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import https from "node:https";
import os from "node:os";
import path from "node:path";

import type { Extension, ExtensionRaw, Theme, ThemeRaw } from "@src/types/index.js";

// as an instance runs, which keeps the views - read when hubsome is loaded
process.env.NODE_ENV = "production";
const { connection, core, disconnect, get, hook, restoreConsole } = await import("./support.js");

const config = await import("../../config.js");
const { default: theme } = await import("../../scripts/theme/index.js");
const { default: database } = await import("../../scripts/database/index.js");

/**
 * a copy of the default theme with an extension, as the theme itself has none, and another theme named like its directory
 */
async function createThemeDirectory(): Promise<string> {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "hubsome-theme-"));
    const extension = path.join(root, "default-theme/extensions");
    await fs.cp(path.join(config.app.theme.path_absolute, "default-theme"), path.join(root, "default-theme"), { recursive: true });
    await fs.symlink(path.join(config.app.root, "../node_modules"), path.join(root, "node_modules"));
    await fs.writeFile(path.join(root, "package.json"), JSON.stringify({ type: "module" }));
    await fs.mkdir(path.join(extension, "probe-extension"));
    await fs.writeFile(path.join(extension, "index.js"), 'import * as probe from "./probe-extension/index.js";\nexport { probe };\n');
    await fs.writeFile(path.join(extension, "probe-extension/index.js"), "export {};\n");
    await fs.writeFile(path.join(extension, "probe-extension/config.json"), JSON.stringify({
        information: { name: "Probe", version: "1.2.0", description: "", author: "Somebody", license: "MIT" }
    }, null, 4));
    await fs.writeFile(path.join(root, "default-theme/assets/first.txt"), "first");
    await fs.cp(path.join(root, "default-theme"), path.join(root, "other"), { recursive: true });
    await fs.rm(path.join(root, "other/assets/first.txt"));
    await fs.writeFile(path.join(root, "other/assets/second.txt"), "second");
    await fs.appendFile(path.join(root, "other/views/layouts/default.hbs"), "<!-- layout of other -->");
    await fs.appendFile(path.join(root, "other/views/status.hbs"), "<!-- view of other -->");
    const information = { name: "other", version: "1.0.0", description: "", author: "Somebody", license: "MIT" };
    await fs.writeFile(path.join(root, "other/config.json"), JSON.stringify({ information }));
    return root;
}

/**
 * the status and the body of an address of the website
 */
async function request(address: string): Promise<{ status: number | undefined; body: string }> {
    return await new Promise(function (resolve, reject) {
        https.get(`${process.env.APP_URL}${address}`, { rejectUnauthorized: false }, function (res) {
            let body = "";
            res.on("data", chunk => body += chunk);
            res.on("end", () => resolve({ status: res.statusCode, body }));
        }).on("error", reject);
    });
}

/**
 * the body of a file below /assets - null when it is not served
 */
async function getAsset(file: string): Promise<string | null> {
    const { status, body } = await request(`/assets/${file}`);
    return status === 200 ? body : null;
}

let directory: string;

const getTheme = async () => (await connection.query<ThemeRaw>("SELECT * FROM theme WHERE active = true")).rows[0]!;
const getExtension = async () => (await connection.query<ExtensionRaw>("SELECT * FROM extension ORDER BY code")).rows;

/**
 * the rows as an older version of the files left them
 */
async function makeOld(): Promise<void> {
    await connection.query("UPDATE theme SET name = 'Old', version = '0.0.0', description = 'Old', author = 'Old', license = 'Old' WHERE active = true");
    await connection.query("UPDATE extension SET name = 'Old', version = '0.0.0', author = NULL");
}

function assertCurrent(themeData: ThemeRaw, extension: ExtensionRaw[]): void {
    const { name, version, description, author, license } = themeData;
    assert.deepEqual({ name, version, description, author, license }, themeData.config.information);
    assert.ok(extension.length > 0);
    for (const item of extension) {
        const { information } = item.config;
        assert.deepEqual([item.name, item.version, item.author], [information.name, information.version, information.author]);
    }
}

describe("config.json of the active theme", function () {
    before(async function () {
        directory = await createThemeDirectory();
        config.app.theme.path_absolute = directory;
        config.app.theme.path = path.relative(config.app.root, path.dirname(directory));
        config.app.theme.directory = path.basename(directory);
        // the whole app with its server, which the assets are asked from
        console.log = () => {};
        await import("../../index.js");
        while (core.boot.maintenanceMode) {
            await new Promise(resolve => setTimeout(resolve, 20));
        }
    });

    after(async function () {
        restoreConsole();
        await fs.rm(directory, { recursive: true, force: true });
        await disconnect();
        setTimeout(() => process.exit(), 500).unref();
    });

    it("is taken over with the name, the version and the rest of its information", async function () {
        assertCurrent(await getTheme(), await getExtension());
        await makeOld();
        await theme.active.initializeConfig();
        await theme.active.initializeExtensionConfig();
        assertCurrent(await getTheme(), await getExtension());
    });

    it("writes nothing while the files are the same", async function () {
        const before = [await getTheme(), await getExtension()];
        await theme.active.initializeConfig();
        await theme.active.initializeExtensionConfig();
        assert.deepEqual([await getTheme(), await getExtension()], before);
    });

    it("is in the cache as well once the theme is activated", async function () {
        await makeOld();
        await hook["theme/set-active"]((await getTheme()).uuid);
        assertCurrent(get<Theme>("theme").find(item => item.active)!, get<Extension>("extension"));
    });

    it("gives the pages and /assets to the theme that is activated - only its assets, and none of the theme before", async function () {
        assert.equal(await getAsset("first.txt"), "first");
        // an address without a page, which every theme renders with its status view
        assert.doesNotMatch((await request("/en/no-such-page")).body, /of other -->/);
        const { information } = JSON.parse(await fs.readFile(path.join(directory, "other/config.json"), "utf8"));
        const [uuid, fileUuid] = [crypto.randomUUID(), crypto.randomUUID()];
        await database.file.data.create({ uuid: fileUuid, name: "other", kind: "theme", type: "directory", path: "/", size: 0, created_by: "setup" });
        await database.theme.data.create({ uuid, file_uuid: fileUuid, ...information, config: { information }, active: false, created_by: "setup" });
        await hook["theme/set-active"](uuid);
        const { body } = await request("/en/no-such-page");
        assert.match(body, /<!-- layout of other -->/);
        assert.match(body, /<!-- view of other -->/);
        assert.equal(await getAsset("second.txt"), "second");
        assert.equal(await getAsset("first.txt"), null);
        for (const file of ["config.json", "views/default.hbs", "assets/second.txt"]) {
            assert.equal(await getAsset(file), null, file);
        }
    });

    it("adds a new extension whose author is longer than the column", async function () {
        const extension = path.join(directory, "other/extensions");
        await fs.mkdir(path.join(extension, "long-extension"));
        await fs.appendFile(path.join(extension, "index.js"), 'import * as long from "./long-extension/index.js";\n');
        await fs.writeFile(path.join(extension, "long-extension/config.json"), JSON.stringify({
            information: { name: "Long", version: "1.0.0", description: "", author: "a".repeat(60), license: "MIT" }
        }));
        await theme.active.initializeExtensionToDatabase();
        assert.equal((await getExtension()).find(item => item.code === "long")?.author, "a".repeat(50));
    });
});
