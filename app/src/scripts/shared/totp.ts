import crypto from "crypto";

/**
 * time based one time passwords (RFC 6238) as every authenticator app reads them from an `otpauth://` address:
 * SHA-1, 6 digits, a step of 30 seconds. the secret is 20 random bytes in base32 (RFC 4648, without padding)
 */

const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const digits = 6;
const period = 30;

export function encodeBase32(buffer: Buffer): string {
    let bits = 0;
    let value = 0;
    let output = "";
    for (const byte of buffer) {
        value = (value << 8) | byte;
        bits += 8;
        while (bits >= 5) {
            output += alphabet[(value >>> (bits - 5)) & 31];
            bits -= 5;
        }
    }
    if (bits > 0) {
        output += alphabet[(value << (5 - bits)) & 31];
    }
    return output;
}

export function decodeBase32(text: string): Buffer {
    const clean = text.toUpperCase().replace(/[\s=-]/g, "");
    let bits = 0;
    let value = 0;
    const output: number[] = [];
    for (const char of clean) {
        const index = alphabet.indexOf(char);
        if (index === -1) {
            throw "invalid base32";
        }
        value = (value << 5) | index;
        bits += 5;
        if (bits >= 8) {
            output.push((value >>> (bits - 8)) & 255);
            bits -= 8;
        }
    }
    return Buffer.from(output);
}

/** 
 * a new secret for an authenticator app 
 */
export function createSecret(): string {
    return encodeBase32(crypto.randomBytes(20));
}

/** 
 * the time step of a moment 
 */
export function getStep(time: number = Date.now()): number {
    return Math.floor(time / 1000 / period);
}

/** 
 * the code of one time step (HOTP of RFC 4226 with the step as counter) 
 */
export function getCode(secret: string, step: number): string {
    const counter = Buffer.alloc(8);
    counter.writeBigUInt64BE(BigInt(step));
    const hmac = crypto.createHmac("sha1", decodeBase32(secret)).update(counter).digest();
    const offset = (hmac[hmac.length - 1] ?? 0) & 15;
    const binary = (hmac.readUInt32BE(offset) & 0x7fffffff) % 10 ** digits;
    return binary.toString().padStart(digits, "0");
}

/**
 * the time step a code belongs to - the current one, or one of `window` steps before or after it, as the clock of a
 * phone may be a little off. null for a code of none of them
 */
export function findStep(secret: string, code: string, window: number, time: number = Date.now()): number | null {
    const clean = String(code ?? "").replace(/\s/g, "");
    if (!/^\d{6}$/.test(clean)) {
        return null;
    }
    const current = getStep(time);
    for (let offset = -window; offset <= window; offset++) {
        const expected = Buffer.from(getCode(secret, current + offset));
        if (crypto.timingSafeEqual(expected, Buffer.from(clean))) {
            return current + offset;
        }
    }
    return null;
}

/** 
 * the address an authenticator app takes from the QR code 
 */
export function getUri(secret: string, issuer: string, account: string): string {
    const label = encodeURIComponent(`${issuer}:${account}`);
    const query = new URLSearchParams({ secret, issuer, algorithm: "SHA1", digits: String(digits), period: String(period) });
    return `otpauth://totp/${label}?${query.toString()}`;
}
