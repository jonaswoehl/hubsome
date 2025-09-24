import type { Component, ComponentRaw, ComponentType } from "@types";

export const typeValid: ComponentType[] = ["content", "profile", "sales"];

export function extend(componentItem: ComponentRaw): Component {
    componentItem._resource = "component";
    return componentItem as Component;
}
