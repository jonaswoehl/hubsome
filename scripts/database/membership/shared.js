/**
 * 
 * @param {import("@hubsome/types").Membership} membershipItem 
 * @returns {import("@hubsome/types").Membership}
 */
function extend(membershipItem) {
    membershipItem._resource = "membership";
    return membershipItem
}

export {
    extend
}