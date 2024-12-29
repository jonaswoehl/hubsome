/**
 *
 * @param {import("@hubsome/types").Unit} unitItem
 * @returns {import("@hubsome/types").Unit}
 */
function extend(unitItem) {
    unitItem._resource = "unit";
    return unitItem;
}

export { extend };
