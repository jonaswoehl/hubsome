/**
 * the check of addresses someone else gave (see shared/network.ts) - what is public and what is refused.
 * run with `npm test` after a build (`node --test` on the compiled files)
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { assertPublicHost, isPublicAddress, parsePublicUrl, publicLookup } from "../scripts/shared/network.js";

describe("public addresses", function () {
    it("takes addresses of the internet", function () {
        for (const address of ["1.1.1.1", "8.8.8.8", "93.184.216.34", "2606:4700:4700::1111", "2a00:1450:4001:82a::200e"]) {
            assert.equal(isPublicAddress(address), true, address);
        }
    });

    it("refuses loopback, private, link-local, carrier-grade nat and reserved ipv4", function () {
        for (const address of [
            "0.0.0.0",
            "127.0.0.1",
            "127.255.255.254",
            "10.1.2.3",
            "172.16.0.1",
            "172.31.255.255",
            "192.168.1.1",
            "169.254.169.254",
            "100.64.0.1",
            "198.18.0.1",
            "224.0.0.1",
            "255.255.255.255"
        ]) {
            assert.equal(isPublicAddress(address), false, address);
        }
    });

    it("refuses loopback, unique local, link-local and multicast ipv6", function () {
        for (const address of ["::", "::1", "fc00::1", "fd12:3456::1", "fe80::1", "fe80::1%eth0", "ff02::1", "2001:db8::1"]) {
            assert.equal(isPublicAddress(address), false, address);
        }
    });

    it("checks an ipv6 address by the ipv4 address it carries", function () {
        assert.equal(isPublicAddress("::ffff:127.0.0.1"), false);
        assert.equal(isPublicAddress("::ffff:7f00:1"), false);
        assert.equal(isPublicAddress("::ffff:10.0.0.1"), false);
        assert.equal(isPublicAddress("64:ff9b::a9fe:a9fe"), false);
        assert.equal(isPublicAddress("2002:c0a8:0101::1"), false);
        assert.equal(isPublicAddress("::ffff:1.1.1.1"), true);
        assert.equal(isPublicAddress("2002:0101:0101::1"), true);
    });

    it("takes no hostname for an address", function () {
        assert.equal(isPublicAddress("example.com"), false);
        assert.equal(isPublicAddress(""), false);
    });
});

describe("urls someone else gave", function () {
    it("takes http and https", function () {
        assert.equal(parsePublicUrl(" https://example.com/path?x=1 ").hostname, "example.com");
        assert.equal(parsePublicUrl("http://example.com").protocol, "http:");
    });

    it("refuses other protocols, credentials and private ip addresses", function () {
        assert.throws(() => parsePublicUrl("file:///etc/passwd"), /only http and https/);
        assert.throws(() => parsePublicUrl("ftp://example.com"), /only http and https/);
        assert.throws(() => parsePublicUrl("https://user:secret@example.com"), /user or a password/);
        assert.throws(() => parsePublicUrl("http://127.0.0.1:3000"), /not public/);
        assert.throws(() => parsePublicUrl("http://[::1]/"), /not public/);
        assert.throws(() => parsePublicUrl("http://169.254.169.254/latest/meta-data"), /not public/);
        assert.throws(() => parsePublicUrl("not a url"), /invalid url/);
    });

    it("refuses a hostname that resolves to loopback", async function () {
        await assert.rejects(assertPublicHost("localhost"), /not public/);
        await assert.rejects(assertPublicHost("127.0.0.1"), /not public/);
    });

    it("refuses loopback in the lookup of a connection, with and without all", async function () {
        for (const all of [true, false]) {
            const error = await new Promise((resolve) => publicLookup("localhost", { all }, (error) => resolve(error)));
            assert.match(String((error as Error)?.message), /not public/);
        }
    });
});
