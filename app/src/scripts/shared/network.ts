import dns from "node:dns";
import net from "node:net";
import type { LookupAddress, LookupOptions } from "node:dns";

/**
 * requests to an address someone else gave (a website to take a screenshot of, …) - so that such an address can not
 * reach the instance itself or the network it runs in: loopback, the private ranges, link-local (the metadata service
 * of a cloud), carrier-grade nat, multicast and the reserved ranges are refused. the check runs on the addresses a
 * hostname resolves to, in the `lookup` of the connection itself - the address that is checked is the one that is
 * connected to, so a hostname that resolves differently the second time (dns rebinding) gains nothing
 */

const blocked = new net.BlockList();
// ipv4
for (const [address, prefix] of [
    ["0.0.0.0", 8], // this network
    ["10.0.0.0", 8], // private
    ["100.64.0.0", 10], // carrier-grade nat
    ["127.0.0.0", 8], // loopback
    ["169.254.0.0", 16], // link-local, the metadata services of clouds
    ["172.16.0.0", 12], // private
    ["192.0.0.0", 24], // ietf protocol assignments
    ["192.0.2.0", 24], // documentation
    ["192.88.99.0", 24], // 6to4 relay
    ["192.168.0.0", 16], // private
    ["198.18.0.0", 15], // benchmarking
    ["198.51.100.0", 24], // documentation
    ["203.0.113.0", 24], // documentation
    ["224.0.0.0", 4], // multicast
    ["240.0.0.0", 4] // reserved, broadcast
] as const) {
    blocked.addSubnet(address, prefix, "ipv4");
}
// ipv6 - the ones that carry an ipv4 address (mapped, nat64, 6to4) are checked by the address they carry, see below
for (const [address, prefix] of [
    ["::", 128], // unspecified
    ["::1", 128], // loopback
    ["100::", 64], // discard
    ["2001::", 23], // ietf protocol assignments (teredo, …)
    ["2001:db8::", 32], // documentation
    ["fc00::", 7], // unique local
    ["fe80::", 10], // link-local
    ["fec0::", 10], // site-local
    ["ff00::", 8] // multicast
] as const) {
    blocked.addSubnet(address, prefix, "ipv6");
}

/** the ipv4 address an ipv6 address carries: mapped (::ffff:a.b.c.d), nat64 (64:ff9b::/96) or 6to4 (2002::/16) */
function embeddedIpv4(address: string): string | null {
    const groups = expandIpv6(address.toLowerCase());
    if (!groups) {
        return null;
    }
    const [g0, g1, g2, g3, g4, g5, g6, g7] = groups as [number, number, number, number, number, number, number, number];
    const toIpv4 = (high: number, low: number) => `${high >> 8}.${high & 255}.${low >> 8}.${low & 255}`;
    // ::ffff:0:0/96 - the last two groups
    if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0xffff) {
        return toIpv4(g6, g7);
    }
    // 64:ff9b::/96 - the last two groups
    if (g0 === 0x64 && g1 === 0xff9b && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0) {
        return toIpv4(g6, g7);
    }
    // 2002:AABB:CCDD::/48 - the second and third group
    if (g0 === 0x2002) {
        return toIpv4(g1, g2);
    }
    return null;
}

/** the eight groups of an ipv6 address as numbers, null for one that is none */
function expandIpv6(address: string): number[] | null {
    let value = address.split("%")[0] ?? "";
    if (!net.isIPv6(value)) {
        return null;
    }
    // a trailing ipv4 part becomes two groups
    const ipv4 = value.match(/(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
    if (ipv4) {
        const [a = 0, b = 0, c = 0, d = 0] = ipv4.slice(1).map(Number);
        value = value.slice(0, -ipv4[0].length) + `${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`;
    }
    const [head = "", tail = ""] = value.split("::");
    const left = head ? head.split(":") : [];
    const right = tail ? tail.split(":") : [];
    const groups = value.includes("::") ? [...left, ...Array<string>(8 - left.length - right.length).fill("0"), ...right] : left;
    return groups.length === 8 ? groups.map((group) => parseInt(group, 16)) : null;
}

/** whether an ip address is one of the public internet - false for anything else, a hostname included */
export function isPublicAddress(address: string): boolean {
    const family = net.isIP(address);
    if (family === 4) {
        return !blocked.check(address, "ipv4");
    }
    if (family === 6) {
        const carried = embeddedIpv4(address);
        if (carried) {
            return isPublicAddress(carried);
        }
        return !blocked.check(address.split("%")[0] ?? "", "ipv6");
    }
    return false;
}

/** the hostname of a url without the brackets of an ipv6 address */
export function getHostname(url: URL): string {
    return url.hostname.replace(/^\[|\]$/g, "");
}

/** the error of an address that is not public - the message names the host, never what it resolved to */
export class NotPublicError extends Error {
    code = "ENOTPUBLIC";
    constructor(host: string) {
        super(`the address of ${host} is not public`);
    }
}

type LookupCallback = (error: NodeJS.ErrnoException | null, address: string | LookupAddress[], family?: number) => void;

/**
 * a `lookup` for `net.connect`, `http.request` and `https.request` that resolves like the system does and refuses a
 * hostname of which any address is not public - with `all` (which node asks for when it tries ipv4 and ipv6 in turn)
 * and without
 */
export function publicLookup(hostname: string, options: LookupOptions | number | LookupCallback, callback?: LookupCallback): void {
    const done = (typeof options === "function" ? options : callback) as LookupCallback;
    const given: LookupOptions = typeof options === "object" && options !== null ? options : typeof options === "number" ? { family: options } : {};
    dns.lookup(hostname, { ...given, all: true }, function (error, addresses) {
        if (error) {
            return done(error, given.all ? [] : "");
        }
        if (addresses.length === 0 || addresses.some((item) => !isPublicAddress(item.address))) {
            return done(new NotPublicError(hostname) as NodeJS.ErrnoException, given.all ? [] : "");
        }
        if (given.all) {
            return done(null, addresses);
        }
        const [first] = addresses as [LookupAddress];
        return done(null, first.address, first.family);
    });
}

/** resolves a hostname and throws `the address of <host> is not public` unless every address it has is public */
export async function assertPublicHost(hostname: string): Promise<void> {
    if (net.isIP(hostname)) {
        if (!isPublicAddress(hostname)) {
            throw new NotPublicError(hostname).message;
        }
        return;
    }
    await new Promise<void>(function (resolve, reject) {
        publicLookup(hostname, { all: true }, function (error) {
            if (error) {
                reject(error instanceof NotPublicError ? error.message : `the address of ${hostname} could not be resolved`);
                return;
            }
            resolve();
        });
    });
}

/**
 * parses an address someone else gave and checks what can be checked without resolving it: http or https only, no
 * user or password in it, and an ip address in it is a public one. returns the url
 */
export function parsePublicUrl(value: string): URL {
    let url: URL;
    try {
        url = new URL(value.trim());
    } catch {
        throw `invalid url ${value}`;
    }
    if (url.protocol !== "http:" && url.protocol !== "https:") {
        throw `only http and https urls are allowed, not ${url.protocol}`;
    }
    if (url.username || url.password) {
        throw "a url with a user or a password is not allowed";
    }
    const hostname = getHostname(url);
    if (net.isIP(hostname) && !isPublicAddress(hostname)) {
        throw new NotPublicError(hostname).message;
    }
    return url;
}
