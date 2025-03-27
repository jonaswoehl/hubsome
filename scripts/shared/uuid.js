import crypto from "crypto";

/**
 * creates a random UUID
 * @returns {import("crypto").UUID} the generated UUID
 */
function create() {
    return crypto.randomUUID();
}

/**
 * checks if a string is a uuid
 * @param {string} string the string to check
 * @returns {boolean} wether the string is a uuid or not
 */
function verify(string) {
    const regexUuid =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-5][0-9a-f]{3}-[089ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    return regexUuid.test(string);
}

export { create, verify };
