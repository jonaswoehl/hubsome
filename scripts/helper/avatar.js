// --------------------------------------------------
// creates an html element with an avatar of a given user name
// usage:
//  {{{avatar [first string] [second string]}}}
// --------------------------------------------------
import media from "./media.js";

export default function(options) {
    try {
        let { size, first_initial, last_initial, overlay, update } = options.hash;
        const initial = [];
        if (first_initial) {
            initial.push(first_initial.charAt(0))
        }
        if (last_initial) {
            initial.push(last_initial.charAt(0))
        }
        const imgUrl = media.bind(this)("avatar", options);
        console.log(imgUrl);
        return `
            <div class="avatar" ${size ? 'data-size="' + size + '"' : ""} ${update ? 'data-update="true"' : ""}>
                <div class="overlay">${overlay ?? ""}</div>
                ${imgUrl ? '<img src="' + imgUrl + '" alt="">' : ""}
                <div class="content">${initial.join(" ")}</div>
            </div>
        `
    } catch(error) {
        console.log(error)
        return ""
    }
}