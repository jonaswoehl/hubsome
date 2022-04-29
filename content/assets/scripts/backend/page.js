// --------------------------------------------------
// post add
// --------------------------------------------------
try {
  let formPageAdd = document.querySelector("#form_page-add");
  formPageAdd.onsubmit = function(event) {
    event.preventDefault();
    let slug = formPageAdd.querySelector('input[name="slug"]').value;
    let title = formPageAdd.querySelector('input[name="title"]').value;
    let html = formPageAdd.querySelector("#editor-code_page-html_input").value;
    let css = formPageAdd.querySelector("#editor-code_page-css_input").value;
    let js = formPageAdd.querySelector("#editor-code_page-js_input").value;
    let active = (formPageAdd.querySelector("#page_active").dataset.active === "true");
    let membership = [];
    formPageAdd.querySelectorAll("#multi-select_membership .multi-select_result").forEach(function(item) {
      membership.push(item.dataset.uuid)
    })
    let tag = [];
    formPageAdd.querySelectorAll("#multi-select_tag .multi-select_result").forEach(function(item) {
      tag.push(item.dataset.uuid)
    })
    let formData = {
      userUuid: userUuid,
      slug: slug,
      title: title,
      html: html,
      css: css,
      js: js,
      active: active,
      membership: membership,
      tag: tag
    }
    console.log(formData)
    socket.emit("backend/page/add", formData)
  }
} catch(error) {
  console.log(error)
}

// retrieve the status of the request
socket.on("backend/page/add", function(data) {
  socketStatusOverlay(data);
})

// --------------------------------------------------
// post edit
// --------------------------------------------------
try {
  let formPageEdit = document.querySelector("#form_page-edit");
  formPageEdit.onsubmit = function(event) {
    event.preventDefault();
    let pageUuid = formPageEdit.querySelector('input[name="pageUuid"]').value;
    let slug = formPageEdit.querySelector('input[name="slug"]').value;
    let title = formPageEdit.querySelector('input[name="title"]').value;
    let html = formPageEdit.querySelector("#editor-code_page-html_input").value;
    let css = formPageEdit.querySelector("#editor-code_page-css_input").value;
    let js = formPageEdit.querySelector("#editor-code_page-js_input").value;
    let active = (formPageEdit.querySelector("#page_active").dataset.active === "true");
    let membership = [];
    formPageEdit.querySelectorAll("#multi-select_membership .multi-select_result").forEach(function(item) {
      membership.push(item.dataset.uuid)
    })
    let tag = [];
    formPageEdit.querySelectorAll("#multi-select_tag .multi-select_result").forEach(function(item) {
      tag.push(item.dataset.uuid)
    })
    let formData = {
      userUuid: userUuid,
      pageUuid: pageUuid,
      slug: slug,
      title: title,
      html: html,
      css: css,
      js: js,
      active: active,
      membership: membership,
      tag: tag
    }
    console.log(formData)
    socket.emit("backend/page/edit", formData)
  }
} catch(error) {
  console.log(error)
}

let fileUploadToggle = document.querySelector('.icon-toggle[data-action="upload"]');
let overlayFileUpload = document.querySelector('.overlay-file_upload[data-file-kind="media"]');
fileUploadToggle.addEventListener("click", function() {
  displayOverlay(overlayFileUpload);
})

// retrieve the status of the request
socket.on("backend/page/edit", function(data) {
  socketStatusOverlay(data);
})
