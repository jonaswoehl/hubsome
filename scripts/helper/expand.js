export default function (options) {
    const dataAttribute = {};
    for (const key in options.hash) {
        const regex = /^data-/gm;
        if (regex.test(key)) {
            dataAttribute[key.replace(regex, "")] = options.hash[key]
        }
    }
    return `
        <div class="expand" data-expand="${options.hash.expand ?? "false"}" ${Object.keys(dataAttribute).map((item) => "data-" + item + '="' + dataAttribute[item] + '"').join(" ")}>
            <div class="header">
                <div class="title" ${options.hash.editable ? "contenteditable" : ""}>${options.hash.title ?? ""}</div>
                <div class="description" ${options.hash.editable ? "contenteditable" : ""}>${options.hash.description ?? ""}</div>
                <div class="button">${options.hash.button ?? "Erweitern"}</div>
            </div>
            <div class="body">
                ${options.fn(this)}
            </div>
        </div>
    `
}
