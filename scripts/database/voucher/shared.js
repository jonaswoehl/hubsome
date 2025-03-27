/**
 *
 * @param {import("@hubsome/types").Voucher} voucherItem
 * @returns {import("@hubsome/types").Voucher}
 */
function extend(voucherItem) {
    voucherItem._resource = "voucher";
    return voucherItem;
}

export { extend };
