import media from "./media.js";

/**
 * 
 * @param {import("@hubsome/types").HelperOptions} options 
 * @returns {string}
 */
export default function(options) {
    try {
        let { 
            size, 
            first_initial, 
            last_initial, 
            overlay, 
            update 
        } = options.hash;
        const initial = [];
        if (first_initial) {
            initial.push(first_initial.charAt(0))
        }
        if (last_initial) {
            initial.push(last_initial.charAt(0))
        }
        options.hash.type = "avatar";
        const imgUrl = media.bind(this)(options);
        return `
            <div class="avatar" ${size ? 'data-size="' + size + '"' : ""} ${update ? 'data-update="true"' : ""}>
                <div class="overlay">${overlay ?? ""}</div>
                ${imgUrl ? '<img src="' + imgUrl + '" alt="Avatar" loading="lazy">' : ""}
                <div class="content">${initial.join(" ")}</div>
            </div>
        `
    } catch(error) {
        return ""
    }
}