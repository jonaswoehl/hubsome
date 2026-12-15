/**
 * the names and paths of files and media - see file/utility.ts. what leaves the directory of its group must never be
 * written, moved or deleted. run with `npm test` after a build (`node --test` on the compiled files)
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";

import {
    assertFileName,
    createMediaName,
    createMediaPathRelative,
    createMediaUrlPath,
    getMediaSizeName,
    makePathAbsolute,
    parseMediaName,
    parseMediaPath
} from "../scripts/file/utility.js";
import { setting } from "./support/cache.js";

const sizeAll = ["s", "m", "l"];

describe("assertFileName", function () {
    it("takes a name and an extension of letters and digits", function () {
        assert.doesNotThrow(() => assertFileName("dashboard-light", "webp"));
        assert.doesNotThrow(() => assertFileName("Team Photo (1)", "JPG"));
        assert.doesNotThrow(() => assertFileName("a"));
    });

    it("refuses what could leave the folder or end the string", function () {
        for (const name of ["", " ", ".", "..", "a/b", "../a", "a\\b", "a\0b"]) {
            assert.throws(() => assertFileName(name, "webp"), /invalid file name/, JSON.stringify(name));
        }
        assert.throws(() => assertFileName(42 as unknown as string), /invalid file name/);
    });

    it("refuses an extension that is no plain word", function () {
        for (const extension of ["", "we.bp", "../x", "a b", "x".repeat(17), 5]) {
            assert.throws(() => assertFileName("a", extension), /invalid file extension/, JSON.stringify(extension));
        }
        assert.doesNotThrow(() => assertFileName("a", null));
    });
});

describe("makePathAbsolute", function () {
    it("resolves a path within the directory of its group", function () {
        const base = path.dirname(makePathAbsolute("/x", "media"));
        assert.equal(makePathAbsolute("/page/u/custom/a.webp", "media"), path.join(base, "page/u/custom/a.webp"));
        assert.equal(makePathAbsolute("page/u/a.webp", "media"), path.join(base, "page/u/a.webp"));
    });

    it("refuses a path that leaves it, in every group", function () {
        for (const group of ["asset", "file", "media", "theme", "backup"] as const) {
            for (const pathRelative of ["../x", "/../x", "a/../../x", "/page/../../x"]) {
                assert.throws(() => makePathAbsolute(pathRelative, group), /leaves the directory/, `${group} ${pathRelative}`);
            }
        }
    });

    it("keeps a path that only seems to leave it", function () {
        assert.doesNotThrow(() => makePathAbsolute("a/../b", "media"));
        assert.doesNotThrow(() => makePathAbsolute("..a/b", "media"));
    });
});

describe("media paths", function () {
    it("builds and parses the folder of a media", function () {
        assert.equal(createMediaPathRelative("page", "u-1", "custom"), "/page/u-1/custom");
        assert.deepEqual(parseMediaPath("/page/u-1/custom"), { resource: "page", uuid: "u-1", media_type: "custom", path: null });
        assert.deepEqual(parseMediaPath("/page/u-1/custom/a/b"), { resource: "page", uuid: "u-1", media_type: "custom", path: "a/b" });
    });

    it("parses nothing that is no media folder", function () {
        assert.equal(parseMediaPath("page/u-1/custom"), null);
        assert.equal(parseMediaPath("/page/u-1"), null);
        assert.equal(parseMediaPath(""), null);
    });

    it("writes the url of a media file", function () {
        assert.equal(createMediaUrlPath({ path: "/member/u/avatar", name: "avatar_m", extension: "webp" }), "/media/member/u/avatar/avatar_m.webp");
    });
});

describe("media names", function () {
    it("appends the size after an underscore", function () {
        assert.equal(createMediaName("avatar", "m"), "avatar_m");
        assert.equal(createMediaName("avatar"), "avatar");
        assert.equal(createMediaName("avatar", null), "avatar");
    });

    it("parses the name and the size of a version", function () {
        assert.deepEqual(parseMediaName("avatar_m", sizeAll), { name: "avatar", size: "m" });
        assert.deepEqual(parseMediaName("avatar", sizeAll), { name: "avatar", size: null });
    });

    it("keeps the underscores of a name of its own", function () {
        assert.deepEqual(parseMediaName("team_photo", sizeAll), { name: "team_photo", size: null });
        assert.deepEqual(parseMediaName("team_photo_m", sizeAll), { name: "team_photo", size: "m" });
        assert.deepEqual(parseMediaName("a_b_c_l", sizeAll), { name: "a_b_c", size: "l" });
    });

    it("takes the part after the last underscore as the size without the sizes", function () {
        assert.deepEqual(parseMediaName("team_photo_m"), { name: "team_photo", size: "m" });
        assert.deepEqual(parseMediaName("avatar"), { name: "avatar", size: null });
    });

    it("takes no size from a leading or trailing underscore", function () {
        assert.deepEqual(parseMediaName("_m", sizeAll), { name: "_m", size: null });
        assert.deepEqual(parseMediaName("avatar_", sizeAll), { name: "avatar_", size: null });
    });

    it("round-trips every size of the settings", function () {
        for (const size of getMediaSizeName(setting())) {
            assert.deepEqual(parseMediaName(createMediaName("my_image", size), sizeAll), { name: "my_image", size });
        }
    });

    it("reads the names of the sizes from the settings", function () {
        assert.deepEqual(getMediaSizeName(setting()), ["s", "m", "l"]);
        assert.deepEqual(getMediaSizeName(null), []);
        assert.deepEqual(getMediaSizeName({ core: {} }), []);
    });
});
