import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";

import { clearExtensionJob, clearJob, findJob, getJob, getJobKeyAll, getJobManual, registerCoreJob, registerExtensionJob } from "../scripts/core/job/registry.js";

const run = () => null;

describe("the jobs in the background", function () {
    afterEach(clearJob);

    it("keeps the jobs of an extension apart from those of hubsome", function () {
        registerCoreJob({ code: "sync", label: "Core", lane: "core", run });
        registerExtensionJob("shop", { code: "sync", label: "Shop", run });
        assert.equal(getJob(null, "sync").definition.label, "Core");
        assert.equal(getJob("shop", "sync").definition.label, "Shop");
        assert.deepEqual(getJobKeyAll().sort(), ["/sync", "shop/sync"]);
        clearExtensionJob();
        assert.equal(findJob("shop", "sync"), null);
        assert.ok(findJob(null, "sync"));
    });

    it("gives every extension lanes of its own, besides the one of the ai", function () {
        registerExtensionJob("shop", { code: "a", label: "A", run });
        registerExtensionJob("shop", { code: "b", label: "B", lane: "import", run });
        registerExtensionJob("shop", { code: "c", label: "C", lane: "ai", run });
        assert.deepEqual(["a", "b", "c"].map(code => getJob("shop", code).definition.lane), ["shop/", "shop/import", "ai"]);
    });

    it("refuses what is no job", function () {
        const register = (definition: object) => () => registerExtensionJob("shop", { code: "a", label: "A", run, ...definition });
        for (const definition of [{ code: "A b" }, { code: "" }, { label: " " }, { run: null }, { attempts: 0 }, { attempts: 1.5 }]) {
            assert.throws(register(definition));
        }
        assert.throws(() => getJob("shop", "a"), { reason: "not_found" });
    });

    it("lists the ones started by hand", function () {
        registerExtensionJob("shop", { code: "a", label: "A", run });
        registerExtensionJob("shop", { code: "b", label: "B", manual: true, run });
        assert.deepEqual(getJobManual().map(item => item.definition.code), ["b"]);
    });
});
