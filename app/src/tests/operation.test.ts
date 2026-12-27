/**
 * the plan of the backups and its storages (scripts/backup), the content security policy (shared/csp.ts), the feeds
 * (routes/frontend/feed.ts), hot reload and the times of an input. run with `npm test`
 */
import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";

import "../scripts/core/index.js";
import type { EditorContent, SettingCoreBackup } from "@src/types/index.js";
import { Init } from "../scripts/database/setting/core/backup.js";
import { getLastDue, getNextDue, isDue } from "../scripts/backup/schedule.js";
import { getInstanceName, getOutdated } from "../scripts/backup/run.js";
import { sign } from "../scripts/backup/storage/s3.js";
import { getDue } from "../scripts/hook/publication/execute.js";
import { addReport, clearReports, getNonceAttribute, getPolicy, getReports, runWithNonce, withNonce } from "../scripts/shared/csp.js";
import { Engine, extension } from "../scripts/core/engine/index.js";
import { compileEditorContent } from "../scripts/shared/convert.js";
import { parseLocal } from "../scripts/shared/date.js";
import { isEmail } from "../scripts/shared/email.js";
import { toInteger, toNumber, toText } from "../scripts/shared/validate.js";
import { validSearchCharacter } from "../scripts/shared/regex.js";
import { getKind } from "../scripts/theme/hot-reload.js";
import { toAtom, toRss, type Feed } from "../routes/frontend/feed.js";

const zone = "Europe/Berlin";

describe("the plan of the backups", function () {
    const plan = (schedule: Partial<SettingCoreBackup["schedule"]>, more: Partial<SettingCoreBackup> = {}): SettingCoreBackup => {
        const init = new Init();
        return { ...init, active: true, ...more, schedule: { ...init.schedule, ...schedule } };
    };
    const now = new Date("2026-12-22T10:00:00Z"); // a tuesday, 11 o'clock in Berlin

    it("finds the last and the next time, in the time zone of the instance", function () {
        const { schedule } = plan({ time: "03:00" });
        assert.equal(getLastDue(schedule, now, zone)?.toISOString(), "2026-12-22T02:00:00.000Z");
        assert.equal(getNextDue(schedule, now, zone)?.toISOString(), "2026-12-23T02:00:00.000Z");
        assert.equal(getNextDue(plan({ interval: "weekly", weekday: 1 }).schedule, now, zone)?.toISOString(), "2026-12-28T02:00:00.000Z");
        assert.equal(getNextDue(plan({ interval: "monthly", day: 5 }).schedule, now, zone)?.toISOString(), "2027-01-05T02:00:00.000Z");
        // summer time
        assert.equal(getNextDue(schedule, new Date("2026-07-01T10:00:00Z"), zone)?.toISOString(), "2026-07-02T01:00:00.000Z");
    });

    it("makes up for a time the instance was down, but not for one before it was switched on", function () {
        const last = (at: string) => ({ last: { at, status: "success" as const, error: null }, since: "2026-01-01T00:00:00Z" });
        assert.equal(isDue(plan({}, last("2026-12-21T02:00:05Z")), now, zone), true);
        assert.equal(isDue(plan({}, last("2026-12-22T02:00:05Z")), now, zone), false);
        assert.equal(isDue(plan({}, { since: "2026-12-22T09:00:00Z" }), now, zone), false);
        assert.equal(isDue(plan({}, { ...last("2026-01-02T00:00:00Z"), active: false }), now, zone), false);
    });

    it("deletes the oldest of its own files only, a backup with its archive", function () {
        const name = (day: number) => [`cms.example.com_2026-12-0${day}_03-00-00.json`, `cms.example.com_2026-12-0${day}_03-00-00_content.tar.gz`];
        const files = [...name(1), ...name(2), ...name(3), "cms.example.com_notes.json", "other.example.com_2026-12-01_03-00-00.json", "cmsXexample.com_2026-12-01_03-00-00.json"].map(item => ({ name: item }));
        assert.deepEqual(getOutdated(files, getInstanceName("https://CMS.example.com/"), 2).map(item => item.name), name(1));
        assert.deepEqual(getOutdated(files, "cms.example.com", 5), []);
    });
});

describe("the signature for S3", function () {
    it("is the one of the example of AWS", function () {
        // docs.aws.amazon.com: signature calculations for the authorization header, GET bucket (list objects)
        const headers = sign({
            method: "GET",
            url: new URL("https://examplebucket.s3.amazonaws.com/?max-keys=2&prefix=J"),
            region: "us-east-1",
            access_key: "AKIAIOSFODNN7EXAMPLE",
            secret_key: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
            date: new Date("2013-05-24T00:00:00Z")
        });
        assert.match(headers.authorization!, /Signature=34b48302e7b5fa45bde8084f4b7868a86f0a534bc59db6670ed5711ef69dc6f7$/);
    });
});

describe("what is due of a publication", function () {
    it("comes in the order of its times, so after a downtime the later one decides", function () {
        const now = new Date("2026-01-02T00:00:00Z");
        const item = { publish_at: new Date("2026-01-01T10:00:00Z"), unpublish_at: new Date("2026-01-01T12:00:00Z") };
        assert.deepEqual(getDue(item, now).map(entry => entry.published), [true, false]);
        assert.deepEqual(getDue({ ...item, unpublish_at: new Date("2026-01-03T00:00:00Z") }, now).map(entry => entry.column), ["publish_at"]);
    });
});

describe("a time without a zone", function () {
    it("is read in the zone it was entered in, also around a change of the clock", function () {
        assert.equal(parseLocal("2026-12-24T18:00", zone)?.toISOString(), "2026-12-24T17:00:00.000Z");
        assert.equal(parseLocal("2026-07-01T00:30", zone)?.toISOString(), "2026-06-30T22:30:00.000Z");
        // 02:30 does not exist that night
        assert.equal(parseLocal("2026-03-29T02:30", zone)?.toISOString(), "2026-03-29T01:30:00.000Z");
        assert.equal(parseLocal("2026-02-30T10:00", zone), null);
        assert.equal(parseLocal("soon", zone), null);
    });
});

describe("the content security policy", function () {
    afterEach(() => clearReports());

    it("puts the nonce into the script tags of a template, not into those that have one", function () {
        assert.equal(withNonce("<script>1</script><script src=x></script>"), "<script{{{cspNonce}}}>1</script><script{{{cspNonce}}} src=x></script>");
        assert.equal(withNonce("<script nonce=\"a\">1</script>"), "<script nonce=\"a\">1</script>");
        assert.equal(withNonce("<scripture>"), "<scripture>");
    });

    it("has a nonce within a request only, a new one for each", function () {
        assert.equal(getNonceAttribute(), "");
        const [first, second] = [runWithNonce(() => getNonceAttribute()), runWithNonce(() => getNonceAttribute())];
        assert.match(first, /^ nonce="[A-Za-z0-9+/]{22}=="$/);
        assert.notEqual(first, second);
    });

    it("gives the nonce to the scripts of a template, also when a helper has its name", async function () {
        const engine = new Engine({ extension, helpers: { cspNonce: () => " nonce=\"theme\"" } });
        const html = await runWithNonce(() => engine.renderString("<script>1</script>", {}, { helpers: { cspNonce: () => "" } }));
        assert.match(html, /^<script nonce="[A-Za-z0-9+/]{22}==">1<\/script>$/);
        assert.equal(await new Engine({ extension }).renderString("<script>1</script>", {}), "<script>1</script>");
    });

    it("keeps the nonce of the request that saves some content out of it - the page gives its own to the script", async function () {
        const content = [{ id: "card01", type: "html", data: "<p>Text</p>", render_template: "{{{content}}}<script>1</script>" }] as EditorContent[];
        const { html } = await runWithNonce(() => compileEditorContent(content));
        assert.equal(html, "<p>Text</p><script>1</script>");
    });

    it("allows no inline script without the nonce, and takes no host that is none", function () {
        const policy = getPolicy({ target: "frontend", nonce: "abc", host: "x; script-src *" });
        const script = policy.split("; ").find(item => item.startsWith("script-src"))!;
        assert.match(script, /'nonce-abc'/);
        assert.doesNotMatch(script, /unsafe-inline/);
        assert.equal(policy.includes("script-src *"), false);
        assert.match(policy, /object-src 'none'; base-uri 'self'/);
    });

    it("counts what browsers report, without the query of an address and without their extensions", function () {
        const report = (data: Record<string, unknown>) => addReport({ "csp-report": { "effective-directive": "script-src-elem", "document-uri": "https://x/a?token=secret", "blocked-uri": "inline", ...data } });
        report({});
        report({});
        report({ "source-file": "chrome-extension://abc/x.js" });
        addReport("nonsense");
        assert.deepEqual(getReports().map(item => [item.page, item.count]), [["https://x/a", 2]]);
    });
});

describe("small decisions", function () {
    it("takes a text in the shape of an email address", function () {
        assert.deepEqual(["kim@example.com", "a.b+c@mail.example.de"].map(isEmail), [true, true]);
        assert.deepEqual(["", "kim", "kim@example", "kim @example.com", "kim@@example.com", null, 42].map(isEmail), [false, false, false, false, false, false, false]);
    });

    it("reads a text and a number of an input the same everywhere", function () {
        assert.deepEqual([toText("  ", "a"), toText(undefined, "a"), toText(" Title ", "a"), toText(5, "a")], [null, null, "Title", "5"]);
        assert.throws(() => toText({}, "a"), { code: 422, reason: "value_invalid" });
        assert.throws(() => toText("abc", "a", { max: 2, reason: "backup_invalid" }), { reason: "backup_invalid" });
        assert.throws(() => toText("", "a", { required: true }), { message: "a is missing" });
        assert.deepEqual([toNumber("5", "n"), toNumber("1,5", "n"), toNumber(2, "n"), toNumber("", "n")], [5, 1.5, 2, null]);
        assert.throws(() => toNumber("x", "n"));
        assert.equal(toInteger("5", "n", { min: 1, max: 7 }), 5);
        assert.throws(() => toInteger("1.5", "n"), { message: "n is a whole number" });
        assert.throws(() => toInteger(8, "n", { min: 1, max: 7 }), { message: "n is a whole number from 1 to 7" });
    });

    it("searches for a query with a letter or a digit of any script", function () {
        assert.deepEqual(["äöü", "ß", "été", "東京", "42"].map(item => validSearchCharacter.test(item)), [true, true, true, true, true]);
        assert.deepEqual(["", "  ", "...", "*?"].map(item => validSearchCharacter.test(item)), [false, false, false, false]);
    });

    it("tells what a changed file of a theme needs", function () {
        assert.deepEqual(["assets/style/main.css", "assets/script/a.js", "views/index.hbs", "listeners/index.js", "extensions/x/index.js", "extensions/x/views/a.hbs", "config.json", "README.md", ".git/index", "views/.index.hbs.swp"].map(getKind),
            ["style", "reload", "reload", "restart", "restart", "reload", "restart", null, null, null]);
    });
});

describe("the feeds", function () {
    const feed: Feed = {
        title: "A & B",
        description: "",
        language: "de",
        url: "https://x/",
        self: "https://x/feed.xml",
        updated: new Date("2026-01-02T00:00:00Z"),
        entry: [{ id: "urn:uuid:1", url: "https://x/a?b=1&c=2", title: "<Titel>\u0007", summary: null, author: ["Kim"], category: ["News"], published: new Date("2026-01-01T00:00:00Z"), updated: new Date("2026-01-02T00:00:00Z") }]
    };
    it("escape what they show and leave out what xml does not take", function () {
        for (const text of [toAtom(feed), toRss(feed)]) {
            assert.match(text, /A &amp; B/);
            assert.match(text, /&lt;Titel&gt;</);
            assert.match(text, /b=1&amp;c=2/);
            assert.match(text, /urn:uuid:1/);
        }
    });
});
