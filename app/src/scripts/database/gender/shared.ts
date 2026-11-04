import type { Gender, GenderRaw } from "@types";

export function extend(genderItem: GenderRaw): Gender {
    genderItem._resource = "gender";
    return genderItem as Gender;
}

/** open to every reader - see `ResourceVisibility` */
export function isVisible(): boolean {
    return true;
}
