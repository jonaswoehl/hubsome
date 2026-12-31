/** the types of media hubsome keeps for itself - see file/media-type.ts. run with `npm test` after a build */
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { assertMediaField, isMediaTypeCore, isMediaTypeReserved } from "../scripts/file/media-type.js";

describe("the types of media", function () {
    it("belong to the website or to an item", function () {
        assert.deepEqual(["avatar", "cover", "custom", "favicon", "banner", "photo", null].filter(isMediaTypeCore), ["favicon", "banner"]);
        assert.deepEqual(["avatar", "cover", "custom", "favicon", "banner", "photo", null].filter(isMediaTypeReserved), ["custom", "favicon", "banner"]);
    });

    it("are no id of a field of files, but of any other", function () {
        for (const type of ["media", "multi_media", "file"] as const) {
            for (const code of ["favicon", "banner", "custom"]) {
                assert.throws(() => assertMediaField({ type, code }), /it is reserved/);
            }
            assert.doesNotThrow(() => assertMediaField({ type, code: "photo" }));
        }
        assert.doesNotThrow(() => assertMediaField({ type: "text", code: "banner" }));
    });
});
