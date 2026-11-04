import type { Unit, UnitRaw } from "@types";

export function extend(unitItem: UnitRaw): Unit {
    unitItem._resource = "unit";
    return unitItem as Unit;
}

/** open to every reader - see `ResourceVisibility` */
export function isVisible(): boolean {
    return true;
}
