// --------------------------------------------------
// post add
// --------------------------------------------------
try {
  let buttonPostCreate = document.querySelector('.button[data-resource="post"][data-action="create"]');
  buttonPostCreate.addEventListener("click", function() {
    let overlayPostCreate = document.querySelector(".overlay-post_create");
    displayOverlay(overlayPostCreate);
  })
} catch(error) {
  console.log(error)
}

try {
  let formPostCreate = document.querySelector("#form_post-create");
  formPostCreate.onsubmit = function(event) {
    event.preventDefault();
    let slug = formPostCreate.querySelector('input[name="slug"]').value;
    let title = formPostCreate.querySelector('input[name="title"]').value;
    let formData = {
      user_uuid: userUuid,
      slug: slug,
      title: title
    }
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
    let published = (formPostEdit.querySelector('.toggle[data-resource="post"][data-attribute="published"]').dataset.published === "true");
    let featured = (formPostEdit.querySelector('.toggle[data-resource="post"][data-attribute="featured"]').dataset.published === "true");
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
      published: published,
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
