import type { MemberDeleteHandler } from "@src/types/index.js";

const handlerRegistered: { extension_code: string; handler: MemberDeleteHandler }[] = [];

/**
 * 
 */
export function registerMemberDeleteHandler(extensionCode: string, handler: MemberDeleteHandler): void {
    if (!handler.description) {
        throw "a handler of the member delete needs a description";
    }
    if (typeof handler.delete !== "function") {
        throw "a handler of the member delete needs a delete function";
    }
    handlerRegistered.push({ extension_code: extensionCode, handler });
}

/**
 * 
 */
export function clearMemberDeleteHandler(): void {
    handlerRegistered.length = 0;
}

/**
 * the registered handlers, in the order the extensions registered them
 */
export function getMemberDeleteHandler(): { extension_code: string; handler: MemberDeleteHandler }[] {
    return [...handlerRegistered];
}
