import type { Membership, MembershipRaw } from "@types";

import setup from "@src/scripts/database/membership/setup.js";
import { extendEditorColumns } from "@src/scripts/shared/editor.js";

export async function extend(membershipItem: MembershipRaw): Promise<Membership> {
    await extendEditorColumns(membershipItem, setup.column);
    membershipItem._resource = "membership";
    return membershipItem as Membership;
}

/** member access rules (of an admin or an extension) may open it to members - see scripts/shared/visibility.ts */
export const memberAccessAllowed = true;
