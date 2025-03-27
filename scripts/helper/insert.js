/**
 *
 * @param {string} target
 * @param {import("@hubsome/types").HelperOptions} options
 * @returns {void}
 */
export default function (target, options) {
    const { overwrite } = options.hash;
    if (!options.data.root.insert) {
        options.data.root.insert = {};
    }
    if (
        !overwrite &&
        target in options.data.root.insert &&
        typeof options.data.root.insert[target] === "string"
    ) {
        options.data.root.insert[target] += options.fn(this);
    } else {
        options.data.root.insert[target] = options.fn(this);
    }
}
