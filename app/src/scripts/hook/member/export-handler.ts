import type { MemberExportHandler } from "@src/types/index.js";

const handlerRegistered: { extension_code: string; handler: MemberExportHandler }[] = [];

/**
 * adds what an extension keeps of a member to the export of their data - see `utility.member.onExport`
 */
export function registerMemberExportHandler(extensionCode: string, handler: MemberExportHandler): void {
    if (!handler.description) {
        throw "a handler of the member export needs a description";
    }
    if (typeof handler.export !== "function") {
        throw "a handler of the member export needs an export function";
    }
    handlerRegistered.push({ extension_code: extensionCode, handler });
}

export function clearMemberExportHandler(): void {
    handlerRegistered.length = 0;
}

/**
 * the registered handlers, in the order the extensions registered them
 */
export function getMemberExportHandler(): { extension_code: string; handler: MemberExportHandler }[] {
    return [...handlerRegistered];
}
