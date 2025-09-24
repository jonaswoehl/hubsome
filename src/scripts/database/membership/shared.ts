import type { Membership, MembershipRaw } from "@types";

export function extend(membershipItem: MembershipRaw): Membership {
    membershipItem._resource = "membership";
    return membershipItem as Membership;
}
