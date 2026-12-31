/**
 * the paths of a request and of a view - see shared/path.ts.
 * run with `npm test` after a build (`node --test` on the compiled files)
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";

import * as config from "../config.js";
import { getWildcardPath, makeAbsolute } from "../scripts/shared/path.js";

describe("getWildcardPath", function () {
    it("joins the segments express 5 hands over", function () {
        assert.equal(getWildcardPath({ params: { path: ["de", "project", "1"] } } as any), "de/project/1");
        assert.equal(getWildcardPath({ params: { path: ["index"] } } as any), "index");
        assert.equal(getWildcardPath({ params: { path: [] } } as any), "");
    });

    it("takes a path given as string", function () {
        assert.equal(getWildcardPath({ params: { path: "de/project" } } as any), "de/project");
    });

    it("is empty without a wildcard", function () {
        assert.equal(getWildcardPath({ params: {} } as any), "");
        assert.equal(getWildcardPath({ params: { path: 5 } } as any), "");
        assert.equal(getWildcardPath({} as any), "");
    });
});

describe("makeAbsolute", function () {
    it("puts a view below the views of the app, with its extension", function () {
        assert.equal(makeAbsolute("page/index", "view"), path.join(config.app.root, "views", "page/index.hbs"));
        assert.ok(path.isAbsolute(makeAbsolute("error", "view")));
        assert.ok(makeAbsolute("error", "view").endsWith(`${path.sep}views${path.sep}error.hbs`));
    });
});
