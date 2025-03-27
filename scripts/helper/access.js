import policyVerify from "../hook/policy/verify.js";
const hook = {
    "policy/verfiy": policyVerify
};

/**
 *
 * @param {object} item
 * @param {import("@hubsome/types").HelperOptions} options
 * @returns {boolean}
 */
export default function (item, options) {
    const resourceData =
        options.data.root.session.issuer[options.data.engine.identifier];
    const { resource } = resourceData;
    const passes = hook["policy/verfiy"](item, resourceData, resource);
    return passes;
}
