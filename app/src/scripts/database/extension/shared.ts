import type { Extension, ExtensionRaw } from "@types";

export function extend(extensionItem: ExtensionRaw): Extension {
    extensionItem._resource = "extension";
    return extensionItem as Extension;
}
