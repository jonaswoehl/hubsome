const config = require("../../config.js");
const fs = require("fs");
const path = require("path");
const shared = require("../shared")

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
  let descriptionEditableString = "";
  if (options.hash.descriptionEditable) {
    descriptionEditableString = ' contenteditable="true"'
  }
  let titleString = "";
  if (options.hash.title && options.hash.title !== undefined) {
    titleString = options.hash.title
  } else {
    headerEditableString = "";
    titleString = " "
  }
  let toggleString = "";
  if (options.hash.toggle && options.hash.toggle == true) {
    let template = engineInstance.backend._compileTemplate(fs.readFileSync(path.join(config.app.root, "views/partials/shared/input/toggle.hbs")).toString());
    // render the template and pass in the custom helpers
    let context = {
      resource: options.hash.toggle_resource,
      attribute: options.hash.toggle_attribute,
      uuid: options.hash["data-uuid"]
    }
    if (options.hash.toggle_label) {
      context.label = options.hash.toggle_label
    }
    toggleString = engineInstance.backend._renderTemplate(template, context);
  }
  let patchString = "";
  if (options.hash.patch && options.hash.patch == true) {
    patchString = `
      <div class="patch">` + options.hash.patch_text + `</div>
    `
  }
  let html = `
    <div class="expand` + classString + `"` + typeString + ` data-expand="false"` + dataString + draggable + `>
      <div class="expand-header">
        <div class="expand-header_text">
          <div class="expand-header_title"` + headerEditableString + `>` + titleString + `</div>
          <div class="expand-header_description"` + descriptionEditableString + `>` + options.hash.description + `</div>
        </div>`
        + patchString + toggleString +
        `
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
