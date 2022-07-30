// --------------------------------------------------
// division add form
// data is transmitted via sockets to the server in order to enable real time feedback without needing to reload
// --------------------------------------------------
let overlayDivisionCreate = document.querySelector(".overlay-division_create");
let buttonMembershipCreate = document.querySelector('.button[data-resource="division"][data-action="create"]');
try {
  buttonMembershipCreate.addEventListener("click", function() {
    displayOverlay(overlayDivisionCreate);
  })
} catch(error) {
  console.log(error)
}

try {
  const formDivisionCreate = document.querySelector("#form_division-create");
  // when the user submits the form using the button in the header
  formDivisionCreate.addEventListener("submit", function(event) {
    // prevent the site from being reloaded due to the form post
    event.preventDefault();
    // compile the data for the server
    let name = formDivisionCreate.querySelector('input[name="name"]').value;
    let code = formDivisionCreate.querySelector('input[name="code"]').value;
    // structure the data for submitting
    let formData = {
      user_uuid: userUuid,
      name: name,
      code: code
    }
    // emit the socket to the server
    socket.emit("backend/division/add", formData);
  })
} catch(error) {
  console.log(error);
  // TO DO
}

// retrieve the status of the request
socket.on("backend/division/add", function(data) {
  socketStatusOverlay(data);
})

// --------------------------------------------------
// division edit form
// data is transmitted via sockets to the server in order to enable real time feedback without needing to reload
// --------------------------------------------------
try {
  const formDivisionEdit = document.querySelector("#form_division-edit");
  // when the user submits the form using the button in the header
  formDivisionEdit.onsubmit = function(element) {
    // prevent the site from being reloaded due to the form post
    element.preventDefault();
    // compile the data for the server
    let divisionUuid = formDivisionEdit.querySelector('input[name="division-uuid"]').value;
    let name = formDivisionEdit.querySelector('input[name="name"]').value;
    let code = formDivisionEdit.querySelector('input[name="code"]').value;
    // structure the data for submitting
    let formData = {
      user_uuid: userUuid,
      division_uuid: divisionUuid,
      name: name,
      code: code
    }
    console.log(formData)
    // emit the socket to the server
    socket.emit("backend/division/edit", formData);
  };
} catch(error) {
  console.log(error);
  // TO DO
}

// retrieve the status of the request
socket.on("backend/division/edit", function(data) {
  socketStatusOverlay(data);
})
