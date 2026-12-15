import crypto from "crypto";
import { promisify } from "util";

/**
 * the sign-in passwords of members and member template resources.
 *
 * unlike the encrypted secrets (smtp passwords, api secrets), which have to be read back in
 * plain text, a sign-in password only ever has to be compared - so it is stored as a scrypt hash
 * that can not be turned back into the password:
 *
 *     scrypt$<N>$<r>$<p>$<salt, base64>$<hash, base64>
 *
 * the parameters are part of the stored value, so they can be raised later on without breaking the
 * passwords hashed before - those are rehashed on their next sign-in (see `verify`)
 */

const scrypt = promisify(crypto.scrypt) as (
    password: crypto.BinaryLike,
    salt: crypto.BinaryLike,
    keylen: number,
    options: crypto.ScryptOptions
) => Promise<Buffer>;

const prefix = "scrypt";

/** the cost of a new hash - 2^15 needs 32 mb of memory and about 50-100 ms */
const parameter = {
    N: 2 ** 15,
    r: 8,
    p: 1
};
const saltLength = 16;
const keyLength = 64;
/** the shortest key `verify` accepts - fewer bytes are no hash of this module, see `verify` */
const keyLengthMin = 16;

/** what scrypt needs is 128 * N * r bytes - for the parameters above exactly its default limit of
 * 32 mb, which it refuses, so the limit is raised along with the parameters */
function getMaxmem(N: number, r: number): number {
    return 128 * N * r * 2;
}

/**
 * hashes a password for storage
 */
export async function hash(password: string): Promise<string> {
    const salt = crypto.randomBytes(saltLength);
    const key = await scrypt(password.normalize("NFC"), salt, keyLength, {
        ...parameter,
        maxmem: getMaxmem(parameter.N, parameter.r)
    });
    return [
        prefix,
        parameter.N,
        parameter.r,
        parameter.p,
        salt.toString("base64"),
        key.toString("base64")
    ].join("$");
}

export type VerifyResult = {
    valid: boolean;
    /**
     * the password was right, but it was hashed with lower parameters than a new hash gets - it
     * should be replaced by `hash(password)`
     */
    rehash: boolean;
};

/**
 * compares a password against a stored hash of this module
 */
export async function verify(password: string, stored: string | null | undefined): Promise<VerifyResult> {
    if (!stored) {
        return { valid: false, rehash: false };
    }
    const [scheme, N, r, p, salt, key] = stored.split("$");
    if (scheme !== prefix) {
        return { valid: false, rehash: false };
    }
    const cost = { N: Number(N), r: Number(r), p: Number(p) };
    if (!salt || !key || !Number.isInteger(cost.N) || !Number.isInteger(cost.r) || !Number.isInteger(cost.p)) {
        return { valid: false, rehash: false };
    }
    const expected = Buffer.from(key, "base64");
    // a key of a few bytes (or none: `====` decodes to nothing) would let scrypt derive just as few - and every
    // password match it. a hash of this module has `keyLength` bytes
    if (expected.length < keyLengthMin) {
        return { valid: false, rehash: false };
    }
    let actual: Buffer;
    try {
        actual = await scrypt(password.normalize("NFC"), Buffer.from(salt, "base64"), expected.length, {
            ...cost,
            maxmem: getMaxmem(cost.N, cost.r)
        });
    } catch {
        // parameters scrypt refuses (N no power of two, r or p out of range) - a damaged hash, no valid password
        return { valid: false, rehash: false };
    }
    const valid = actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
    return {
        valid,
        rehash: valid && (cost.N < parameter.N || cost.r < parameter.r || cost.p < parameter.p)
    };
}
