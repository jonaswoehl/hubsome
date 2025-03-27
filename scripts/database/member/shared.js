import * as business from "../business/index.js";
import * as event from "../event/index.js";
import * as gender from "../gender/index.js";
import * as membership from "../membership/index.js";
const database = {
    business: business,
    event: event,
    gender: gender,
    membership: membership
};
import { extendFieldData, markField } from "../field/shared.js";
import { decrypt } from "../../shared/password.js";

/**
 *
 * @param {import("@hubsome/types").Member | import("@hubsome/types").MemberTemplate} memberItem
 * @param {object} [options]
 * @param {import("@hubsome/types").Business} [options.business]
 * @returns {Promise<import("@hubsome/types").Member | import("@hubsome/types").MemberTemplate>}
 */
async function extend(memberItem, options) {
    try {
        if (memberItem.password) {
            memberItem.password = decrypt(memberItem.password);
        }
        if (options?.business) {
            memberItem.business = { ...options.business };
        } else {
            memberItem.business = memberItem.business_uuid
                ? await database.business.data.get(memberItem.business_uuid)
                : null;
            if (memberItem.business) {
                await database.business.shared.extend(memberItem.business);
            }
        }
        // memberItem.membership = memberItem.membership_uuid !== null ? await database.membership.data.get(memberItem.membership_uuid) : null;
        memberItem.event = await database.event.data.getByResource(
            "member",
            memberItem.uuid
        );
        memberItem.gender = memberItem.gender_uuid
            ? await database.gender.data.get(memberItem.gender_uuid)
            : null;
        markField("member", memberItem);
        await extendFieldData(memberItem);
        memberItem._resource = "member";
        return memberItem;
    } catch (error) {
        throw error;
    }
}

export { extend };
