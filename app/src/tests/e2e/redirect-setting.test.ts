/** the redirects saved in the backend on an instance from before the automatic ones - see run.ts */
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";

import type { Context, ListenerTarget, Setting, SettingCoreRouter } from "@src/types/index.js";
import { boot, connection, core, disconnect, hook, restoreConsole } from "./support.js";

const { default: updateRouter } = await import("../../scripts/listener/setting/core/update-router.js");

const route = { url_source: "/old", url_target: "/new", http_status: 301, active: true };
const getRouter = (): SettingCoreRouter => core.cache.core.get<Setting>("setting").core.router;

/** the redirects without the date they get when they are saved */
const withoutDate = (routes: SettingCoreRouter["routes"]) => routes?.map(({ created_at: _date, ...item }) => item);

/** the form sent as the backend does */
async function submit(section: string, value: Record<string, unknown>): Promise<void> {
    const target = Object.entries(value).map(([name, item]) => ({ attributes: { name }, value: item })) as unknown as ListenerTarget[];
    await updateRouter(target, { section }, {
        client: { execute: () => {}, refresh: async () => {} },
        session: { getIssuer: () => ({ uuid: "setup" }) },
        locale: { translate: (term: string) => term },
        hook
    } as unknown as Context);
}

/** the setting as it was stored before the automatic redirects */
async function storeOld(): Promise<void> {
    await connection.query("UPDATE setting SET data = $1 WHERE kind = 'core' AND type = 'router'", [{ routes: [route], active: false }]);
    await core.cache.core.initializeResource("setting");
}

before(boot);

after(async function () {
    restoreConsole();
    await disconnect();
    setImmediate(() => process.exit());
});

describe("the redirects of an instance from before the automatic ones", function () {
    it("are read with the defaults of what is not stored, and keep what is", async function () {
        await storeOld();
        assert.deepEqual(getRouter(), { routes: [route], active: false, automatic: { active: true, http_status: 301 } });
    });

    it("have their switches saved", async function () {
        await storeOld();
        await submit("setting", { router_active: true, router_automatic_active: false, router_automatic_status: "308" });
        const { routes, ...rest } = getRouter();
        assert.deepEqual(rest, { active: true, automatic: { active: false, http_status: 308 } });
        assert.deepEqual(withoutDate(routes), [route]);
    });

    it("have their list saved", async function () {
        await storeOld();
        await submit("list", { redirect_source: "/a", redirect_target: "/b", redirect_status: "302", redirect_active: true });
        assert.deepEqual(withoutDate(getRouter().routes), [{ url_source: "/a", url_target: "/b", http_status: 302, active: true }]);
    });
});
