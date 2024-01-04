import crypto from "crypto";
const algorithm = "aes-256-cbc";
const iv = crypto.randomBytes(16);
const key = ("Lorem ipsum dolor sit amet, consectetur adipisicing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.").slice(0, 32)
import * as debug from "./debug.js";
const shared = {
    debug
}

// encrypt a password in a way that it can be converted to plain text again
function encrypt(password) {
    // initialize the cipher object
    const cipher = crypto.createCipheriv(algorithm, Buffer.from(key), iv);
    // start the encryption
    let encrypted = cipher.update(password);
    // finalize the encryption
    encrypted = Buffer.concat([encrypted, cipher.final()]);
    // return a string that contains the initialization vector and the encrypted passwort so it can be decrypted again
    return iv.toString("hex") + ":" + encrypted.toString("hex");
}

function decrypt(password) {
    // split the database string into the initialization vector and the encrypted password
    const split = password.split(":");
    // get the initialization vector
    const iv = Buffer.from(split[0], "hex");
    // get the encrypted password
    const encryptedPassword = Buffer.from(split[1], "hex");
    // initialize the decipher object
    const decipher = crypto.createDecipheriv(algorithm, Buffer.from(key), iv);
    // decrypt the password
    let decrypted = decipher.update(encryptedPassword);
    // finalize the decrypting
    decrypted = Buffer.concat([decrypted, decipher.final()]);
    // return the plain password string
    return decrypted.toString();
}

function hashPassword(password) {
    return new Promise(function (resolve, reject) {
        const salt = crypto.randomBytes(8).toString("hex");
        crypto.scrypt(password, salt, 64, function (error, derivedKey) {
            if (error) {
                reject(error)
            } else {
                resolve(salt + ":" + derivedKey.toString("hex"))
            }
        })
    })
}

function verifyPassword(password, hash) {
    return new Promise(function (resolve, reject) {
        const [salt, key] = hash.split(":");
        crypto.scrypt(password, salt, 64, function (error, derivedKey) {
            if (error) {
                reject(error)
            } else {
                resolve(key == derivedKey.toString("hex"))
            }
        })
    })
}

export {
    decrypt,
    encrypt
}