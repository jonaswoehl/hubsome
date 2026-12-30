import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";

import { clearExtensionBackgroundJob, clearBackgroundJob, findBackgroundJobEntry, getBackgroundJobEntry, getBackgroundJobKeyAll, getBackgroundJobManual, registerCoreBackgroundJob, registerExtensionBackgroundJob } from "../scripts/core/background_job/registry.js";

const run = () => null;

describe("the background jobs", function () {
    afterEach(clearBackgroundJob);

    it("keeps the background jobs of an extension apart from those of hubsome", function () {
        registerCoreBackgroundJob({ code: "sync", label: "Core", lane: "core", run });
        registerExtensionBackgroundJob("shop", { code: "sync", label: "Shop", run });
        assert.equal(getBackgroundJobEntry(null, "sync").definition.label, "Core");
        assert.equal(getBackgroundJobEntry("shop", "sync").definition.label, "Shop");
        assert.deepEqual(getBackgroundJobKeyAll().sort(), ["/sync", "shop/sync"]);
        clearExtensionBackgroundJob();
        assert.equal(findBackgroundJobEntry("shop", "sync"), null);
        assert.ok(findBackgroundJobEntry(null, "sync"));
    });

    it("gives every extension lanes of its own, besides the one of the ai", function () {
        registerExtensionBackgroundJob("shop", { code: "a", label: "A", run });
        registerExtensionBackgroundJob("shop", { code: "b", label: "B", lane: "import", run });
        registerExtensionBackgroundJob("shop", { code: "c", label: "C", lane: "ai", run });
        assert.deepEqual(["a", "b", "c"].map(code => getBackgroundJobEntry("shop", code).definition.lane), ["shop/", "shop/import", "ai"]);
    });

    it("refuses what is no background job", function () {
        const register = (definition: object) => () => registerExtensionBackgroundJob("shop", { code: "a", label: "A", run, ...definition });
        for (const definition of [{ code: "A b" }, { code: "" }, { label: " " }, { run: null }, { attempts: 0 }, { attempts: 1.5 }]) {
            assert.throws(register(definition));
        }
        assert.throws(() => getBackgroundJobEntry("shop", "a"), { reason: "not_found" });
    });

    it("lists the ones started by hand", function () {
        registerExtensionBackgroundJob("shop", { code: "a", label: "A", run });
        registerExtensionBackgroundJob("shop", { code: "b", label: "B", manual: true, run });
        assert.deepEqual(getBackgroundJobManual().map(item => item.definition.code), ["b"]);
    });
});
