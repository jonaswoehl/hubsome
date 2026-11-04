import type { Membership, MembershipRaw } from "@types";

export function extend(membershipItem: MembershipRaw): Membership {
    membershipItem._resource = "membership";
    return membershipItem as Membership;
}

/** member access rules (of an admin or an extension) may open it to members - see scripts/shared/visibility.ts */
export const memberAccessAllowed = true;
