import type { Gender, GenderRaw } from "@types";

export function extend(genderItem: GenderRaw): Gender {
    genderItem._resource = "gender";
    return genderItem as Gender;
}
