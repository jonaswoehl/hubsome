/**
 * what the anonymous heartbeat says about the theme and when it is on - see scripts/core/telemetry.ts.
 * run with `npm test` after a build (`node --test` on the compiled files)
 */
import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";

import { getInstall, isTelemetryEnabled, toTheme } from "../scripts/core/telemetry.js";

describe("telemetry", function () {
    const environment = { HUBSOME_TELEMETRY: process.env.HUBSOME_TELEMETRY, HUBSOME_IMAGE: process.env.HUBSOME_IMAGE };

    afterEach(function () {
        for (const [key, value] of Object.entries(environment)) {
            if (value === undefined) {
                delete process.env[key];
            } else {
                process.env[key] = value;
            }
        }
    });

    it("names a theme with its version when its config.json allows it", function () {
        const theme = { name: "My theme", version: "1.2.0", config: { information: {}, setting: { telemetry: true } } } as any;
        assert.deepEqual(toTheme(theme), { name: "My theme", version: "1.2.0" });
    });

    it("sends any other theme without its name or version", function () {
        assert.deepEqual(toTheme({ name: "Müller GmbH", version: "2.0.0", config: { information: {} } } as any), { name: null, version: null });
        assert.deepEqual(toTheme({ name: "Müller GmbH", version: "2.0.0", config: { information: {}, setting: { telemetry: "yes" } } } as any), { name: null, version: null });
        assert.equal(toTheme(null), null);
    });

    it("is on by default and off with HUBSOME_TELEMETRY=false", function () {
        delete process.env.HUBSOME_TELEMETRY;
        assert.equal(isTelemetryEnabled(), true);
        process.env.HUBSOME_TELEMETRY = "false";
        assert.equal(isTelemetryEnabled(), false);
    });

    it("tells the official image apart by HUBSOME_IMAGE", function () {
        process.env.HUBSOME_IMAGE = "true";
        assert.equal(getInstall(), "image");
        delete process.env.HUBSOME_IMAGE;
        assert.ok(["container", "source"].includes(getInstall()));
    });
});
