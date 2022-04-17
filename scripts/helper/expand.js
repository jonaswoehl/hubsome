module.exports = function(options) {
  let html = `
    <div class="expand" data-type="` + options.hash.type + `" data-expand="false" >
      <div class="expand-header">
        <div class="expand-header_text">
          <div class="expand-header_title">` + options.hash.title + `</div>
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
