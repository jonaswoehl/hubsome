module.exports = function(options) {
  let dataString = "";
  Object.keys(options.hash).forEach(function(item) {
    let regexData = /data-/gm;
    if (item.match(regexData)) {
      dataString += (item + '="' + options.hash[item] + '" ')
    }
  })
  let draggable = "";
  if (options.hash.draggable) {
    draggable = 'draggable = "true"'
  }
  let classString = "";
  if (options.hash.class) {
    classString += (" " + options.hash.class)
  }
  let typeString = "";
  if (options.hash.type) {
    typeString = 'data-type="' + options.hash.type + '"'
  }
  let headerEditableString = "";
  if (options.hash.headerEditable) {
    headerEditableString = ' contenteditable="true"'
  }
  let titleString = "";
  if (options.hash.title && options.hash.title !== undefined) {
    titleString = options.hash.title
  } else {
    headerEditableString = "";
    titleString = " "
  }
  let html = `
    <div class="expand` + classString + `"` + typeString + ` data-expand="false"` + dataString + draggable + `>
      <div class="expand-header">
        <div class="expand-header_text">
          <div class="expand-header_title"` + headerEditableString + `>` + titleString + `</div>
          <div class="expand-header_description">` + options.hash.description + `</div>
        </div>
        <div class="button button_aside-action expand-header_toggle">` + options.hash.button + `</div>
      </div>
      <div class="expand-body transparent" data-visible="false">
        `
        + options.fn(this) +
        `
      </div>
    </div>
  `
  return html
}
