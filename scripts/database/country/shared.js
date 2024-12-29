/**
 * 
 * @param {import("@hubsome/types").Country} countryItem 
 * @returns {import("@hubsome/types").Country}
 */
function extend(countryItem) {
    countryItem._resource = "country";
    countryItem.locale_region = `${countryItem.locale}-${countryItem.iso_code_a2}`;
    return countryItem
}

export {
    extend
}