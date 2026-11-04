/**
 * ensures that a redirect path stays within the instance - returns null for anything else: an address of another host (`https://…`), a
 * protocol-relative one (`//evil.example`), a backslash browsers read as a slash (`/\evil.example`), or no string at
 * all. every address a request may name for a later redirect or for the link of a mail goes through it, so a signin
 * or a signup can not be abused to send somebody - or their token - elsewhere
 */
export function getPathLocal(value: unknown): string | null {
    if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
        return null;
    }
    // control characters could hide another address from the check above
    if (/[\u0000-\u001f\u007f]/.test(value)) {
        return null;
    }
    return value;
}
