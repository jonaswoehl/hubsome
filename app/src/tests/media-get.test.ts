/**
 * the media of an item as the helper `media` finds them - see hook/file/media/get.ts (called with the options only,
 * as the helper does) and file/utility.ts. the media come from the cache of the media, seeded per test.
 * run with `npm test` after a build (`node --test` on the compiled files)
 */
import { beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";

// hook/file/media/get.ts reaches file/index.js, which only loads after the core (circular imports)
import "../scripts/core/index.js";
import get from "../scripts/hook/file/media/get.js";
import { mediaFile, resetCache, seedCache, setting } from "./support/cache.js";

const context = { _resource: "page", uuid: "u1" } as any;

/** the media of the page u1 (and one of the page u2) as hubsome writes them: an original (png), its webp and the sizes */
function file(): any[] {
    return [
        mediaFile({ path: "/page/u1/avatar", name: "avatar_s", extension: "webp", config: { hidden: true, width: 200, height: 150 } }),
        mediaFile({ path: "/page/u1/avatar", name: "avatar_m", extension: "webp", config: { hidden: true, width: 800, height: 600 } }),
        mediaFile({ path: "/page/u1/avatar", name: "avatar_s", extension: "png", config: { hidden: true, width: 200, height: 150 } }),
        mediaFile({ path: "/page/u1/avatar", name: "avatar", extension: "webp", config: { hidden: true } }),
        mediaFile({ path: "/page/u1/avatar", name: "avatar", extension: "png", config: { original: true } }),
        mediaFile({ path: "/page/u1/cover", name: "cover_s", extension: "webp", config: { hidden: true, width: 200, height: 100 } }),
        mediaFile({ path: "/page/u1/cover", name: "cover", extension: "webp", config: { hidden: true } }),
        mediaFile({ path: "/page/u2/avatar", name: "avatar", extension: "webp", config: { hidden: true } }),
        mediaFile({ path: "/page/u1/custom", name: "team_photo", extension: "png", config: { original: true } }),
        mediaFile({ path: "/page/u1/custom", name: "team_photo", extension: "webp", config: { hidden: true } }),
        mediaFile({ path: "/page/u1/custom", name: "team_photo_m", extension: "webp", config: { hidden: true, width: 800, height: 600 } }),
        mediaFile({ path: "/page/u1/custom", name: "photo", extension: "webp", config: { hidden: true } }),
        mediaFile({ path: "/page/u1/custom/gallery", name: "one", extension: "webp", config: { hidden: true } }),
        mediaFile({ path: "/page/u1/custom/gallery", name: "one_s", extension: "webp", config: { hidden: true, width: 200, height: 100 } }),
        mediaFile({ path: "/page/u1/custom/gallery/2024", name: "two", extension: "webp", config: { hidden: true } }),
        mediaFile({ path: "/page/u1/custom/gallery-old", name: "three", extension: "webp", config: { hidden: true } })
    ];
}

function media(options: Record<string, unknown>): any {
    return (get as any)({ context, ...options });
}

/** the file names of a list of urls */
function name(result: string[]): string[] {
    return result.map((url) => url.split("/media/page/u1/")[1] ?? url);
}

const noMedia = (error: unknown) => error === "no matching media found";

beforeEach(function () {
    resetCache();
    seedCache({ setting: setting(), file: file() });
});

describe("media type avatar and cover", function () {
    it("finds the webp of the avatar of the item", function () {
        assert.equal(media({ type: "avatar" }), "/media/page/u1/avatar/avatar.webp");
        assert.equal(media({ type: "avatar", context: { _resource: "page", uuid: "u2" } }), "/media/page/u2/avatar/avatar.webp");
    });

    it("puts the root url in front", function () {
        seedCache({ setting: setting({ core: { link: { root: { url: "https://example.com" } } } }) });
        assert.equal(media({ type: "cover" }), "https://example.com/media/page/u1/cover/cover.webp");
    });

    it("finds a size and a format", function () {
        assert.equal(media({ type: "avatar", size: "s" }), "/media/page/u1/avatar/avatar_s.webp");
        assert.equal(media({ type: "avatar", format: "png" }), "/media/page/u1/avatar/avatar.png");
        assert.equal(media({ type: "avatar", size: "s", format: "png" }), "/media/page/u1/avatar/avatar_s.png");
        assert.equal(media({ type: "cover", size: "s" }), "/media/page/u1/cover/cover_s.webp");
    });

    it("finds the original with size original", function () {
        assert.equal(media({ type: "avatar", size: "original" }), "/media/page/u1/avatar/avatar.webp");
    });

    it("refuses a format media are not converted to", function () {
        assert.throws(() => media({ type: "avatar", format: "gif" }), /unsupported format gif/);
    });

    it("throws when the item has no such media", function () {
        assert.throws(() => media({ type: "cover", context: { _resource: "page", uuid: "u2" } }), noMedia);
        assert.throws(() => media({ type: "avatar", size: "l" }), noMedia);
        assert.throws(() => media({ type: "thumbnail" }), noMedia);
    });
});

describe("media type custom", function () {
    it("is the type by default and finds all custom media of the item, also below folders", function () {
        const result = media({});
        assert.equal(result.length, 8);
        assert.deepEqual(name(result).slice(0, 4), ["custom/team_photo.png", "custom/team_photo.webp", "custom/team_photo_m.webp", "custom/photo.webp"]);
        assert.ok(result.includes("/media/page/u1/custom/gallery/2024/two.webp"));
    });

    it("finds the media of a folder with path", function () {
        assert.deepEqual(name(media({ path: "gallery" })), ["custom/gallery/one.webp", "custom/gallery/one_s.webp"]);
    });

    it("finds the media of the folders below with recursive", function () {
        const result = name(media({ path: "gallery", recursive: true }));
        assert.ok(result.includes("custom/gallery/one.webp"));
        assert.ok(result.includes("custom/gallery/2024/two.webp"));
    });

    it("recursive stays below the folder", function () {
        assert.deepEqual(name(media({ path: "gallery", recursive: true })), ["custom/gallery/one.webp", "custom/gallery/one_s.webp", "custom/gallery/2024/two.webp"]);
    });

    it("name matches a part of the file name - by design, so `photo` finds `team_photo` as well", function () {
        assert.deepEqual(name(media({ name: "photo" })), ["custom/team_photo.png", "custom/team_photo.webp", "custom/team_photo_m.webp", "custom/photo.webp"]);
        assert.deepEqual(name(media({ name: "photo", format: "webp" })), ["custom/team_photo.webp", "custom/team_photo_m.webp", "custom/photo.webp"]);
    });

    it("name with a size matches the whole name of that size", function () {
        assert.equal(media({ name: "team_photo", size: "m" }), "/media/page/u1/custom/team_photo_m.webp");
        assert.throws(() => media({ name: "photo", size: "m" }), noMedia);
    });

    it("a size without a name finds the webp of that size", function () {
        assert.equal(media({ size: "s" }), "/media/page/u1/custom/gallery/one_s.webp");
        assert.equal(media({ size: "m" }), "/media/page/u1/custom/team_photo_m.webp");
    });

    it("finds a format", function () {
        assert.equal(media({ format: "png" }), "/media/page/u1/custom/team_photo.png");
    });

    it("finds the original with size original", function () {
        assert.equal(media({ name: "team_photo", size: "original" }), "/media/page/u1/custom/team_photo.webp");
    });

    it("filters the files with a query", function () {
        assert.equal(media({ filter: "extension:png" }), "/media/page/u1/custom/team_photo.png");
        assert.equal(media({ path: "gallery", filter: "name::one" }), "/media/page/u1/custom/gallery/one.webp");
        assert.throws(() => media({ filter: "extension:gif" }), noMedia);
    });

    it("throws when nothing matches", function () {
        assert.throws(() => media({ name: "nobody" }), noMedia);
        assert.throws(() => media({ path: "nowhere" }), noMedia);
        assert.throws(() => media({ context: { _resource: "page", uuid: "u2" } }), noMedia);
    });
});

describe("media output", function () {
    it("is a url for one match and a list of urls for several", function () {
        assert.equal(typeof media({ type: "avatar" }), "string");
        assert.ok(Array.isArray(media({ path: "gallery" })));
    });

    it("output array always gives a list", function () {
        assert.deepEqual(media({ type: "avatar", output: "array" }), ["/media/page/u1/avatar/avatar.webp"]);
        assert.equal(media({ path: "gallery", output: "array" }).length, 2);
    });

    it("output first gives the first match", function () {
        assert.equal(media({ path: "gallery", output: "first" }), "/media/page/u1/custom/gallery/one.webp");
        assert.equal(media({ type: "avatar", output: "first" }), "/media/page/u1/avatar/avatar.webp");
    });

    it("output index gives the match at a position", function () {
        assert.equal(media({ path: "gallery", output: "index", at: 1 }), "/media/page/u1/custom/gallery/one_s.webp");
        assert.equal(media({ path: "gallery", output: "index", at: -1 }), "/media/page/u1/custom/gallery/one_s.webp");
        assert.equal(media({ path: "gallery", output: "index", at: 5 }), null);
        assert.throws(() => media({ path: "gallery", output: "index" }), /missing at property/);
        assert.throws(() => media({ path: "gallery", output: "index", at: "1" }), /at must be of type number/);
    });

    it("output index works for a single match", function () {
        assert.equal(media({ type: "avatar", output: "index", at: 0 }), "/media/page/u1/avatar/avatar.webp");
    });
});

describe("media as", function () {
    it("as uuid and exists", function () {
        assert.equal(media({ type: "avatar", as: "uuid" }), "/page/u1/avatar/avatar.webp");
        assert.equal(media({ type: "avatar", as: "exists" }), true);
        assert.deepEqual(media({ path: "gallery", as: "exists" }), [true, true]);
    });

    it("as object gives the file with its url", function () {
        const result = media({ type: "avatar", size: "s", as: "object" });
        assert.equal(result.url, "/media/page/u1/avatar/avatar_s.webp");
        assert.equal(result.name, "avatar_s");
        assert.equal(result.extension, "webp");
        assert.deepEqual(result.config, { hidden: true, width: 200, height: 150 });
        assert.equal(media({ type: "avatar", as: "object", fn: (item: any) => `<b>${item.url}</b>` }), "<b>/media/page/u1/avatar/avatar.webp</b>");
    });

    it("prefers the url a file carries", function () {
        resetCache();
        seedCache({ setting: setting(), file: [mediaFile({ path: "/page/u1/avatar", name: "avatar", extension: "webp", url: "https://cdn.example/a.webp" } as any)] });
        assert.equal(media({ type: "avatar" }), "https://cdn.example/a.webp");
    });

    it("as picture_element gives a source per size and an img for the full size", function () {
        assert.equal(
            media({ type: "avatar", as: "picture_element", output: "first" }),
            '<picture><source srcset="/media/page/u1/avatar/avatar_s.webp" media="(max-width: 200px)">' +
                '<source srcset="/media/page/u1/avatar/avatar_m.webp" media="(max-width: 800px)">' +
                '<img src="/media/page/u1/avatar/avatar.webp"></picture>'
        );
        assert.match(media({ type: "avatar", as: "picture_element", media_breakpoint: "height", output: "first" }), /media="\(max-height: 150px\)"/);
        assert.match(media({ type: "avatar", as: "source_element", output: "first" }), /^<source srcset="\/media\/page\/u1\/avatar\/avatar_s\.webp"/);
    });

    it("as picture_element gives a picture for a single match as well", function () {
        assert.match(media({ type: "cover", size: "s", as: "picture_element", output: "first" }), /^<picture>/);
    });
});

describe("media context", function () {
    it("finds the item by resource and resource_uuid", function () {
        seedCache({ page: [{ uuid: "u1", _resource: "page" }] });
        assert.equal((get as any)({ type: "avatar", resource: "page", resource_uuid: "u1" }), "/media/page/u1/avatar/avatar.webp");
        assert.throws(() => (get as any)({ type: "avatar", resource: "page", resource_uuid: "u9" }), /can not determine context/);
    });

    it("refuses missing options and a missing item", function () {
        assert.throws(() => (get as any)(undefined), /missing media options/);
        assert.throws(() => (get as any)({ type: "avatar" }), /a resource must be defined/);
        assert.throws(() => (get as any)({ type: "avatar", resource: "page" }), /a resource_uuid must be defined/);
    });

    it("takes the list of files it is given instead of the cache", function () {
        const own = [mediaFile({ path: "/page/u1/custom", name: "x", extension: "webp" })];
        assert.equal((get as any)(own, { context }), "/media/page/u1/custom/x.webp");
        assert.throws(() => (get as any)("x", { context }), /expecting array as input/);
    });
});
