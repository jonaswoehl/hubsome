import crypto from "crypto";

function create() {
    const uuid = crypto.randomUUID();
    return uuid;
}

function verify(uuid) {
    const regexUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-5][0-9a-f]{3}-[089ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    return regexUuid.test(uuid)
}

export { 
    create, 
    verify 
}