import { validate } from "../../../shared/slug.js";

/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, setTempValue } = utility;
    const { value: slug } = target;
    const isValid = validate(slug);
    setTempValue("slug_valid", isValid);
    await client.refresh(options.refresh_selector);
}
