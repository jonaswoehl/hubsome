const functional = ["download", "error", "signin", "signout"];
const frontend = ["post", "preview", "share", "tag"];
const invalidCharacter = /\s|,|_|\/|\.|[äÄöÖüÜß]/g;

function validate(slug) {
    const reserved = [...functional, ...frontend];
    // ----------
    // first check: reserved keywords
    // ----------
    if (reserved.some(function(reservedItem) {
        return reservedItem == slug
    })) {
        throw "reserved"
    }
    // ----------
    // second check: invalid characters
    // ----------
    if (invalidCharacter.test(slug)) {
        throw "invalid character"
    }
    return true
}

export {validate}