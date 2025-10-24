import type { Guest, GuestRaw } from "@types";

export function extend(guestItem: GuestRaw): Guest {
    guestItem._resource = "guest";
    return guestItem as unknown as Guest;
}
