/**
 *
 * @param {import("@hubsome/types").TaxRate} taxRateItem
 * @returns {import("@hubsome/types").TaxRate}
 */
function extend(taxRateItem) {
    taxRateItem._resource = "tax_rate";
    return taxRateItem;
}

export { extend };
