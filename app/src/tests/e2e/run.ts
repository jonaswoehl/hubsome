/**
 * the tests that need a database, a running app and a browser: `npm run test:e2e` after a build. they run on a database of
 * their own, which is dropped and created anew each time - `TEST_DATABASE_NAME` (`hubsome_test` by default, the name has to
 * hold `test`) on the server of `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_USER` and `DATABASE_PASSWORD`. the chromium is
 * the one of puppeteer, which renders the PDFs as well
 */
import { spawnSync } from "node:child_process";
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
await server.end();

const env = {
    ...process.env,
    DATABASE_NAME: name,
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
const run = (args: string[]) => spawnSync(process.execPath, args, { env, stdio: "inherit" }).status ?? 1;

const prepared = run([path.join(root, "scripts/database/setup/prepare.js")]);
process.exit(prepared || run(["--test", "--test-concurrency=1", path.join(root, "tests/e2e/*.test.js")]));
