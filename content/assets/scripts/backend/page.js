// --------------------------------------------------
// page add
// --------------------------------------------------
try {
  let buttonPageCreate = document.querySelector('.button[data-resource="page"][data-action="create"]');
  buttonPageCreate.addEventListener("click", function() {
    let overlayPageCreate = document.querySelector(".overlay-page_create");
    displayOverlay(overlayPageCreate);
  })
} catch(error) {
  console.log(error)
}

try {
  let formPageCreate = document.querySelector("#form_page-create");
  formPageCreate.addEventListener("submit", function(event) {
    event.preventDefault();
    let slug = formPageCreate.querySelector('input[name="slug"]').value;
    let title = formPageCreate.querySelector('input[name="title"]').value;
    let formData = {
      user_uuid: userUuid,
      slug: slug,
      title: title,
    }
    socket.emit("backend/page/add", formData)
  })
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
  formPageEdit.addEventListener("submit", function(event) {
    event.preventDefault();
    let pageUuid = formPageEdit.querySelector('input[name="pageUuid"]').value;
    let slug = formPageEdit.querySelector('input[name="slug"]').value;
    let title = formPageEdit.querySelector('input[name="title"]').value;
    let html = formPageEdit.querySelector("#editor-code_page-html_input").value;
    let css = formPageEdit.querySelector("#editor-code_page-css_input").value;
    let js = formPageEdit.querySelector("#editor-code_page-js_input").value;
    let restricted = (formPageEdit.querySelector('.toggle[data-resource="page"][data-attribute="restricted"]').dataset.active === "true");
    let published = (formPageEdit.querySelector('.toggle[data-resource="page"][data-attribute="published"]').dataset.active === "true");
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
      restricted: restricted,
      published: published,
      membership: membership,
      tag: tag
    }
    console.log(formData)
    socket.emit("backend/page/edit", formData)
  })
} catch(error) {
  console.log(error)
}

try {
  let fileUploadToggle = document.querySelector('.icon-toggle[data-action="upload"]');
  let overlayFileUpload = document.querySelector('.overlay-file_upload[data-file-kind="media"]');
  fileUploadToggle.addEventListener("click", function() {
    displayOverlay(overlayFileUpload);
  })
} catch(error) {
  console.log(error)
}

// ----------
// visual feedback for setting publicity of page
// ----------
try {
  let togglePagePublic = document.querySelector(".toggle#page_restricted");
  let membershipInput = document.querySelector('.form_input-container[data-resource="membership"]');
  togglePagePublic.addEventListener("click", function() {
    toggleRestricted();
  });
  toggleRestricted();
  function toggleRestricted() {
    if (togglePagePublic.dataset.active == "true") {
      membershipInput.classList.remove("defade");
    } else {
      membershipInput.classList.add("defade");
    }
  }
} catch(error) {

}


// retrieve the status of the request
socket.on("backend/page/edit", function(data) {
  socketStatusOverlay(data);
})
