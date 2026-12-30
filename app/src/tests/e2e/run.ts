/**
 * the tests that need a database, a running app and a browser: `npm run test:e2e` after a build. they run on a database of
 * their own, which is dropped and created anew each time - `TEST_DATABASE_NAME` (`hubsome_test` by default, the name has to
 * hold `test`) on the server of `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_USER` and `DATABASE_PASSWORD`. every file of
 * tests gets a fresh copy of it (`<name>_run`), so what one creates (a resource, a user) is never in the way of another.
 * the chromium is the one of puppeteer, which renders the PDFs as well.
 * names run these files only: `npm run test:e2e -- background-job order`. several runs at once need a `TEST_DATABASE_NAME`,
 * `TEST_PORT_HTTP` and `TEST_PORT_HTTPS` each
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

import * as config from "../../config.js";

const name = process.env.TEST_DATABASE_NAME || "hubsome_test";
if (!/^[a-z0-9_]*test[a-z0-9_]*$/.test(name)) {
    console.error(`the database ${name} is not used for tests, as it is dropped first - its name has to hold "test"`);
    process.exit(1);
}
const { host, port, user, password, ssl } = config.database.connection;
const server = new pg.Client({ host, port, user, password, ssl, database: "postgres" });
await server.connect();
await server.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
await server.query(`CREATE DATABASE "${name}"`);

const env = {
    ...process.env,
    APP_PORT_HTTP: process.env.TEST_PORT_HTTP ?? "4311",
    APP_PORT_HTTPS: process.env.TEST_PORT_HTTPS ?? "4310",
    APP_URL: `https://localhost:${process.env.TEST_PORT_HTTPS ?? "4310"}`,
    APP_THEME: "default-theme",
    APP_TIMEZONE: "Europe/Berlin",
    APP_CLUSTER: "false",
    APP_HOT_RELOAD: "false",
    TELEMETRY: "false"
};
const root = path.resolve(import.meta.dirname, "../..");
const run = (args: string[], database: string) =>
    spawnSync(process.execPath, args, { env: { ...env, DATABASE_NAME: database }, stdio: "inherit" }).status ?? 1;

if (run([path.join(root, "scripts/database/setup/prepare.js")], name) !== 0) {
    process.exit(1);
}
const copy = `${name}_run`;
const only = process.argv.slice(2);
const files = fs.readdirSync(import.meta.dirname)
    .filter(file => file.endsWith(".test.js") && (only.length === 0 || only.includes(file.replace(".test.js", ""))))
    .sort();
const failed: string[] = [];
for (const file of files) {
    await server.query(`DROP DATABASE IF EXISTS "${copy}" WITH (FORCE)`);
    await server.query(`CREATE DATABASE "${copy}" TEMPLATE "${name}"`);
    console.log(`\n${file}`);
    if (run(["--test", path.join(import.meta.dirname, file)], copy) !== 0) {
        failed.push(file);
    }
}
await server.query(`DROP DATABASE IF EXISTS "${copy}" WITH (FORCE)`);
await server.end();
console.log(failed.length > 0 ? `\nfailed: ${failed.join(", ")}` : `\nall ${files.length} files passed`);
process.exit(failed.length > 0 || files.length === 0 ? 1 : 0);
