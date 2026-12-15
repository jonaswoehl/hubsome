/**
 * the dates of shared/date.ts: formatting in a time zone, the check of a time zone, the steps between two dates and the
 * grouping and sums of events per day.
 * run with `npm test` after a build (`node --test` on the compiled files). the formats get their time zone in the
 * input; what reads the local time of the server (group, sortToDate, getDateSteps) gets dates built from local values
 * or runs with a pinned `TZ` and `config.app.timezone`, so the time zone of the machine does not matter
 */
import { afterEach, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";

import * as config from "../config.js";
import { format, getDateSteps, group, sortToDate, validateTimezone } from "../scripts/shared/date.js";

/** runs with the time zone of the process and the one of hubsome set, both restored afterwards */
function withTimezone<T>(processTimezone: string, appTimezone: string, callback: () => T): T {
    const processBefore = process.env.TZ;
    const appBefore = config.app.timezone;
    process.env.TZ = processTimezone;
    config.app.timezone = appTimezone;
    try {
        return callback();
    } finally {
        if (processBefore === undefined) {
            delete process.env.TZ;
        } else {
            process.env.TZ = processBefore;
        }
        config.app.timezone = appBefore;
    }
}

describe("format a date", function () {
    const berlin = { timezone: "Europe/Berlin" };

    it("shows a date in the time zone given", function () {
        const date = new Date("2026-01-01T03:00:00Z");
        assert.equal(format(date, "dd.mm.yyyy hh:mm", { timezone: "Europe/Berlin" }), "01.01.2026 04:00");
        assert.equal(format(date, "dd.mm.yyyy hh:mm", { timezone: "America/New_York" }), "31.12.2025 22:00");
        assert.equal(format(date, "dd.mm.yyyy hh:mm", { timezone: "UTC" }), "01.01.2026 03:00");
    });

    it("takes a string as well as a date", function () {
        assert.equal(format("2026-07-14T10:05:09Z", "yyyy-mm-dd hh:mm:ss", { timezone: "UTC" }), "2026-07-14 10:05:09");
    });

    it("follows daylight saving time", function () {
        assert.equal(format("2026-03-29T00:30:00Z", "hh:mm", berlin), "01:30");
        assert.equal(format("2026-03-29T01:30:00Z", "hh:mm", berlin), "03:30");
        assert.equal(format("2026-10-25T00:30:00Z", "hh:mm", berlin), "02:30");
        assert.equal(format("2026-10-25T01:30:00Z", "hh:mm", berlin), "02:30");
    });

    it("shows midnight as 00, not 24", function () {
        assert.equal(format("2026-05-01T22:00:00Z", "dd.mm.yyyy hh:mm", berlin), "02.05.2026 00:00");
    });

    it("pads day, month and time with a zero", function () {
        const date = "2026-02-03T04:05:06Z";
        const utc = { timezone: "UTC" };
        assert.equal(format(date, "dd", utc), "03");
        assert.equal(format(date, "mm", utc), "02");
        assert.equal(format(date, "dd.mm.", utc), "03.02.");
        assert.equal(format(date, "dd.mm.yyyy", utc), "03.02.2026");
        assert.equal(format(date, "yyyy-mm-dd", utc), "2026-02-03");
        assert.equal(format(date, "yy-mm-dd_hh-mm-ss", utc), "2026-02-03_04-05-06");
        assert.equal(format(date, "hh-mm-ss", utc), "04-05-06");
        assert.equal(format(date, "hh:mm:ss", utc), "04:05:06");
        assert.equal(format(date, "hh-mm", utc), "04-05");
        assert.equal(format(date, "hh:mm", utc), "04:05");
    });

    it("shows date and time without a format", function () {
        assert.equal(format("2026-02-03T04:05:06Z", undefined as never, { timezone: "UTC" }), "03.02.2026, 04:05:06");
    });

    it("gives the year of the time zone", function () {
        assert.equal(Number(format("2025-12-31T23:30:00Z", "yyyy", berlin)), 2026);
        assert.equal(Number(format("2025-12-31T23:30:00Z", "yyyy", { timezone: "UTC" })), 2025);
    });

    it("gives the year as a string, as its type says", function () {
        assert.equal(format("2026-06-01T12:00:00Z", "yyyy", { timezone: "UTC" }), "2026");
    });

    it("names the day of the week in the locale and time zone given, german by default", function () {
        const date = "2026-03-01T23:30:00Z";
        assert.equal(format(date, "day_name", { timezone: "UTC" }), "Sonntag");
        assert.equal(format(date, "day_name", { timezone: "Europe/Berlin", locale: "en-US" }), "Monday");
    });

    it("names the month in a word instead of its number", function () {
        const month = format("2026-03-31T23:30:00Z", "mm", { timezone: "Europe/Berlin", output: "word" });
        assert.doesNotMatch(month, /^\d+$/);
        assert.equal(
            month,
            new Date("2026-04-15T12:00:00Z").toLocaleString("default", { month: "short", timeZone: "UTC" })
        );
    });

    it("returns the date itself for the format original", function () {
        const result = format("2026-02-03T04:05:06Z", "original");
        assert.ok(result instanceof Date);
        assert.equal(result.toISOString(), "2026-02-03T04:05:06.000Z");
    });

    it("takes now as the current date", function () {
        const before = new Date().getUTCFullYear();
        const year = Number(format("now", "yyyy", { timezone: "UTC" }));
        assert.ok(year === before || year === before + 1);
    });

    it("refuses an invalid date and what is neither a date nor a string", function () {
        assert.throws(() => format("no date", "dd"), (error: unknown) => error === "invalid date no date");
        assert.throws(() => format(new Date(NaN), "dd"), (error: unknown) => typeof error === "string" && error.startsWith("invalid date"));
        assert.throws(() => format(12 as never, "dd"), (error: unknown) => error === "invalid input format number");
    });

    it("falls back to the time zone of hubsome for an invalid or missing time zone", function () {
        const appBefore = config.app.timezone;
        config.app.timezone = "Asia/Tokyo";
        try {
            assert.equal(format("2026-01-01T20:00:00Z", "dd.mm.yyyy hh:mm", { timezone: "Mars/Olympus_Mons" }), "02.01.2026 05:00");
            assert.equal(format("2026-01-01T20:00:00Z", "dd.mm.yyyy hh:mm", { timezone: null }), "02.01.2026 05:00");
            assert.equal(format("2026-01-01T20:00:00Z", "dd.mm.yyyy hh:mm"), "02.01.2026 05:00");
        } finally {
            config.app.timezone = appBefore;
        }
    });

    it("needs a year and a month to list the days of a month", function () {
        assert.throws(() => format("month", "dd", { month: 3 }), (error: unknown) => error === "missing year option");
        assert.throws(() => format("month", "dd", { year: 2026 }), (error: unknown) => error === "missing month option");
    });

    it("lists the days of the month asked for", function () {
        const days = format("month", "dd", { year: 2026, month: 3 }) as unknown as Date[];
        assert.equal(days.length, 31);
        assert.deepEqual([days[0]!.getMonth(), days[0]!.getDate()], [2, 1]);
        assert.deepEqual([days[30]!.getMonth(), days[30]!.getDate()], [2, 31]);
    });
});

describe("validate a time zone", function () {
    it("takes an iana time zone", function () {
        assert.equal(validateTimezone("Europe/Berlin"), "Europe/Berlin");
        assert.equal(validateTimezone("America/New_York"), "America/New_York");
        assert.equal(validateTimezone("UTC"), "UTC");
    });

    it("returns the time zone in its canonical spelling", function () {
        assert.equal(validateTimezone("europe/berlin"), "Europe/Berlin");
    });

    it("refuses an unknown time zone", function () {
        assert.equal(validateTimezone("Mars/Olympus_Mons"), null);
        assert.equal(validateTimezone("Berlin"), null);
    });

    it("refuses what is no string, an empty string and a too long one", function () {
        assert.equal(validateTimezone(undefined), null);
        assert.equal(validateTimezone(null), null);
        assert.equal(validateTimezone(1), null);
        assert.equal(validateTimezone({ timezone: "UTC" }), null);
        assert.equal(validateTimezone(""), null);
        assert.equal(validateTimezone("Europe/" + "a".repeat(60)), null);
    });
});

describe("date steps", function () {
    it("lists every day from the start to the end, both included", function () {
        const steps = getDateSteps(new Date(2026, 1, 27), new Date(2026, 2, 2), "day");
        assert.deepEqual(
            steps.map(item => [item.getMonth() + 1, item.getDate()]),
            [[2, 27], [2, 28], [3, 1], [3, 2]]
        );
    });

    it("steps by day without a granularity", function () {
        assert.equal(getDateSteps(new Date(2028, 1, 1), new Date(2028, 1, 29)).length, 29);
    });

    it("keeps the local time of day across a change of daylight saving time", function () {
        withTimezone("Europe/Berlin", "Europe/Berlin", function () {
            const steps = getDateSteps(new Date(2026, 2, 28, 12), new Date(2026, 2, 30, 12));
            assert.deepEqual(steps.map(item => [item.getDate(), item.getHours()]), [[28, 12], [29, 12], [30, 12]]);
        });
    });

    it("gives one day for the same start and end", function () {
        assert.equal(getDateSteps(new Date(2026, 0, 1), new Date(2026, 0, 1)).length, 1);
    });

    it("gives nothing for an end before the start", function () {
        assert.deepEqual(getDateSteps(new Date(2026, 0, 2), new Date(2026, 0, 1)), []);
    });

    it("does not change the dates given", function () {
        const start = new Date(2026, 0, 1);
        getDateSteps(start, new Date(2026, 0, 5));
        assert.equal(start.getDate(), 1);
    });
});

describe("sort to date", function () {
    /** an item created at a local time */
    function item(total: number | undefined, day: number, hour = 12): { total?: number; created_at: string } {
        return { ...(total === undefined ? {} : { total }), created_at: new Date(2026, 0, day, hour).toISOString() };
    }

    it("sums the totals per day and counts them", function () {
        const result = sortToDate(
            [item(10, 1), item(5.25, 1, 23), item(3, 2, 0), item(7, 4)],
            [new Date(2026, 0, 1), new Date(2026, 0, 2)]
        );
        assert.equal(result.length, 2);
        assert.deepEqual(
            result.map(entry => [entry.date.getDate(), entry.value, entry.amount, entry.value_average]),
            [[1, 15.25, 2, 7.63], [2, 3, 1, 3]]
        );
    });

    it("leaves out items without a total", function () {
        const [entry] = sortToDate([item(undefined, 1), item(0, 1), item(4, 1)], [new Date(2026, 0, 1)]);
        assert.equal(entry!.value, 4);
        assert.equal(entry!.amount, 1);
    });

    it("sorts the days ascending", function () {
        const result = sortToDate([], [new Date(2026, 0, 3), new Date(2026, 0, 1), new Date(2026, 0, 2)]);
        assert.deepEqual(result.map(entry => entry.date.getDate()), [1, 2, 3]);
    });

    it("gives a day without items a sum of 0", function () {
        const [entry] = sortToDate([], [new Date(2026, 0, 1)]);
        assert.equal(entry!.value, 0);
        assert.equal(entry!.amount, 0);
    });

    it("gives a day without items an average of 0", function () {
        const [entry] = sortToDate([], [new Date(2026, 0, 1)]);
        assert.equal(entry!.value_average, 0);
    });
});

describe("group by day", function () {
    let processBefore: string | undefined;
    let appBefore: string;

    beforeEach(function () {
        processBefore = process.env.TZ;
        appBefore = config.app.timezone;
        process.env.TZ = "Europe/Berlin";
        config.app.timezone = "Europe/Berlin";
    });

    afterEach(function () {
        if (processBefore === undefined) {
            delete process.env.TZ;
        } else {
            process.env.TZ = processBefore;
        }
        config.app.timezone = appBefore;
    });

    it("lists every day of the month of the first item, each with its items", function () {
        const first = { id: 1, created_at: "2026-03-15T10:00:00Z" };
        const second = { id: 2, created_at: "2026-03-15T22:00:00Z" };
        const third = { id: 3, created_at: "2026-03-31T21:59:00Z" };
        const result = group([first, second, third], "day");
        assert.equal(Object.keys(result).length, 31);
        assert.equal(Object.keys(result)[0], "2026-03-01");
        assert.equal(Object.keys(result)[30], "2026-03-31");
        assert.deepEqual(result["2026-03-15"], [first, second]);
        assert.deepEqual(result["2026-03-31"], [third]);
        assert.deepEqual(result["2026-03-01"], []);
    });

    it("leaves out items of another month", function () {
        const result = group([{ created_at: "2026-02-10T12:00:00Z" }, { created_at: "2026-03-01T12:00:00Z" }], "day");
        assert.equal(Object.keys(result).length, 28);
        assert.equal(Object.values(result).flat().length, 1);
    });

    it("knows the 29th of february of a leap year", function () {
        assert.equal(Object.keys(group([{ created_at: "2028-02-10T12:00:00Z" }], "day")).length, 29);
    });

    it("refuses an empty list", function () {
        assert.throws(() => group([], "day"), (error: unknown) => error === "unable to find root date");
    });

    it("groups by the day in the time zone of hubsome when the server runs in another one", function () {
        process.env.TZ = "UTC";
        config.app.timezone = "Europe/Berlin";
        // the 1st of april in berlin, still the 31st of march on the server
        const event = { created_at: "2026-03-31T23:30:00Z" };
        const result = group([event], "day");
        assert.deepEqual(result["2026-04-01"], [event]);
    });
});
