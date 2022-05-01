// --------------------------------------------------
// post add
// --------------------------------------------------
try {
  let formPostAdd = document.querySelector("#form_post-add");
  formPostAdd.onsubmit = function(event) {
    event.preventDefault();
    let slug = formPostAdd.querySelector('input[name="slug"]').value;
    let title = formPostAdd.querySelector('input[name="title"]').value;
    let html = formPostAdd.querySelector("#editor-code_post-html_input").value;
    let css = formPostAdd.querySelector("#editor-code_post-css_input").value;
    let js = formPostAdd.querySelector("#editor-code_post-js_input").value;
    let excerpt = formPostAdd.querySelector('textarea[name="excerpt"]').value;
    let active = (formPostAdd.querySelector("#post_active").dataset.active === "true");
    let featured = (formPostAdd.querySelector("#post_featured").dataset.active === "true");
    let membership = [];
    formPostAdd.querySelectorAll("#multi-select_membership .multi-select_result").forEach(function(item) {
      membership.push(item.dataset.uuid)
    })
    let tag = [];
    formPostAdd.querySelectorAll("#multi-select_tag .multi-select_result").forEach(function(item) {
      tag.push(item.dataset.uuid)
    })
    let user = [];
    formPostAdd.querySelectorAll("#multi-select_user .multi-select_result").forEach(function(item) {
      user.push(item.dataset.uuid)
    })
    let formData = {
      userUuid: userUuid,
      slug: slug,
      title: title,
      html: html,
      css: css,
      js: js,
      excerpt: excerpt,
      active: active,
      featured: featured,
      membership: membership,
      tag: tag,
      user: user
    }
    console.log(formData)
    socket.emit("backend/post/add", formData)
  }
} catch(error) {
  console.log(error)
}

// retrieve the status of the request
socket.on("backend/post/add", function(data) {
  socketStatusOverlay(data);
})

// --------------------------------------------------
// post edit
// --------------------------------------------------
try {
  let formPostEdit = document.querySelector("#form_post-edit");
  formPostEdit.addEventListener("submit", async function(event) {
    event.preventDefault();
    let coverUploadForm = formPostEdit.querySelector('.file-dropzone[data-drop-media-resource-group="cover"]')
    if (coverUploadForm.dataset.update == "true") {
      await uploadFile(coverUploadForm, {
        progress: {
          overlay: true
        }
      })
    }
    let postUuid = formPostEdit.dataset.uuid;
    let slug = formPostEdit.querySelector('input[name="slug"]').value;
    let title = formPostEdit.querySelector('input[name="title"]').value;
    let html = formPostEdit.querySelector("#editor-code_post-html_input").value;
    let css = formPostEdit.querySelector("#editor-code_post-css_input").value;
    let js = formPostEdit.querySelector("#editor-code_post-js_input").value;
    let excerpt = formPostEdit.querySelector('textarea[name="excerpt"]').value;
    let active = (formPostEdit.querySelector("#post_active").dataset.active === "true");
    let featured = (formPostEdit.querySelector("#post_featured").dataset.active === "true");
    let membership = [];
    formPostEdit.querySelectorAll("#multi-select_membership .multi-select_result").forEach(function(item) {
      membership.push(item.dataset.uuid)
    })
    let tag = [];
    formPostEdit.querySelectorAll("#multi-select_tag .multi-select_result").forEach(function(item) {
      tag.push(item.dataset.uuid)
    })
    let user = [];
    formPostEdit.querySelectorAll("#multi-select_user .multi-select_result").forEach(function(item) {
      user.push(item.dataset.uuid)
    })
    let formData = {
      userUuid: userUuid,
      postUuid: postUuid,
      slug: slug,
      title: title,
      html: html,
      css: css,
      js: js,
      excerpt: excerpt,
      active: active,
      featured: featured,
      membership: membership,
      tag: tag,
      user: user
    }
    console.log(formData)
    socket.emit("backend/post/edit", formData)
  })
} catch(error) {
  console.log(error)
}

// retrieve the status of the request
socket.on("backend/post/edit", function(data) {
  socketStatusOverlay(data);
})

// window.addEventListener("beforeunload", function(event) {
//   console.log("unload");
//   event.preventDefault();
//   event.returnValue = "asdasdas"
//   let updatedItems = document.querySelectorAll('*[data-update="true"]');
//   if (updatedItems.length > 0) {
//     // event.preventDefault();
//     // event.returnValue = "";
//     return "hallo"
//   }
// })
