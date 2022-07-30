// --------------------------------------------------
// tag add form
// data is transmitted via sockets to the server in order to enable real time feedback without needing to reload
// --------------------------------------------------
let overlayTagCreate = document.querySelector(".overlay-tag_create");
let buttonTagCreate = document.querySelector('.button[data-resource="tag"][data-action="create"]');
try {
  buttonTagCreate.addEventListener("click", function() {
    displayOverlay(overlayTagCreate);
  })
} catch(error) {
  console.log(error)
}

try {
  const formTagCreate = document.querySelector("#form_tag-create");
  // when the user submits the form using the button in the header
  formTagCreate.addEventListener("submit", function(event) {
    // prevent the site from being reloaded due to the form post
    event.preventDefault();
    // compile the data for the server
    let name = formTagCreate.querySelector('input[name="name"]').value;
    let slug = formTagCreate.querySelector('input[name="slug"]').value;
    let internal = (formTagCreate.querySelector('.toggle[data-resource="tag"][data-attribute="internal"]').dataset.active === "true");
    // structure the data for submitting
    let formData = {
      user_uuid: userUuid,
      name: name,
      slug: slug,
      internal: internal
    }
    console.log(formData)
    // emit the socket to the server
    socket.emit("backend/tag/add", formData);
  })
} catch(error) {
  console.log(error);
  // TO DO
}

// retrieve the status of the request
socket.on("backend/tag/add", function(data) {
  socketStatusOverlay(data);
})

// --------------------------------------------------
// tag edit form
// data is transmitted via sockets to the server in order to enable real time feedback without needing to reload
// --------------------------------------------------
try {
  const formTagEdit = document.querySelector("#form_tag-edit");
  // when the user submits the form using the button in the header
  formTagEdit.onsubmit = function(element) {
    // prevent the site from being reloaded due to the form post
    element.preventDefault();
    // compile the data for the server
    let tagUuid = formTagEdit.querySelector('input[name="tag-uuid"]').value;
    let name = formTagEdit.querySelector('input[name="name"]').value;
    let slug = formTagEdit.querySelector('input[name="slug"]').value;
    let descriptionExternal = formTagEdit.querySelector('textarea[name="description-external"]').value;
    let descriptionInternal = formTagEdit.querySelector('textarea[name="description-internal"]').value;
    let internal = (formTagEdit.querySelector('.toggle[data-resource="tag"][data-attribute="internal"]').dataset.active === "true");
    let active = (formTagEdit.querySelector('.toggle[data-resource="tag"][data-attribute="active"]').dataset.active === "true");
    // structure the data for submitting
    let formData = {
      user_uuid: userUuid,
      tag_uuid: tagUuid,
      name: name,
      slug: slug,
      description_external: descriptionExternal,
      description_internal: descriptionInternal,
      internal: internal,
      active: active
    }
    console.log(formData)
    // emit the socket to the server
    socket.emit("backend/tag/edit", formData);
  };
} catch(error) {
  console.log(error);
  // TO DO
}

// retrieve the status of the request
socket.on("backend/tag/edit", function(data) {
  socketStatusOverlay(data);
})

// --------------------------------------------------
// toggle internal
// --------------------------------------------------
let internalToggle = document.querySelector("#tag_internal");
let sectionElementSlug = document.querySelector("#section-element_slug");
if (internalToggle.dataset.active == "true") {
  sectionElementSlug.classList.toggle("defade");
}
internalToggle.addEventListener("click", function() {
  sectionElementSlug.classList.toggle("defade");
})

// --------------------------------------------------
// slug preview
// --------------------------------------------------
let slug = document.querySelector('input[name="slug"]');
slug.addEventListener("input", updateSlugPreview)
