// --------------------------------------------------
// membership add form
// data is transmitted via sockets to the server in order to enable real time feedback without needing to reload
// --------------------------------------------------
try {
  const formMembershipAdd = document.querySelector("#form_membership-add");
  // when the user submits the form using the button in the header
  formMembershipAdd.onsubmit = function(event) {
    // prevent the site from being reloaded due to the form post
    event.preventDefault();
    // compile the data for the server
    let code = formMembershipAdd.querySelector('input[name="code"]').value;
    let name = formMembershipAdd.querySelector('input[name="name"]').value;
    let descriptionExternal = formMembershipAdd.querySelector('textarea[name="description-external"]').value;
    let descriptionInternal = formMembershipAdd.querySelector('textarea[name="description-internal"]').value;
    // structure the data for submitting
    let formData = {
      user_uuid: userUuid,
      code: code,
      name: name,
      description_external: descriptionExternal,
      description_internal: descriptionInternal
    }
    console.log(formData)
    // emit the socket to the server
    socket.emit("backend/membership/add", formData);
  };
} catch(error) {
  console.log(error);
  // TO DO
}

// retrieve the status of the request
socket.on("backend/membership/add", function(data) {
  socketStatusOverlay(data);
})

// --------------------------------------------------
// membership edit form
// data is transmitted via sockets to the server in order to enable real time feedback without needing to reload
// --------------------------------------------------
try {
  const formMembershipEdit = document.querySelector("#form_membership-edit");
  // when the user submits the form using the button in the header
  formMembershipEdit.onsubmit = function(element) {
    // prevent the site from being reloaded due to the form post
    element.preventDefault();
    // compile the data for the server
    let membershipUuid = formMembershipEdit.querySelector('input[name="membership-uuid"]').value;
    let code = formMembershipEdit.querySelector('input[name="code"]').value;
    let name = formMembershipEdit.querySelector('input[name="name"]').value;
    let descriptionExternal = formMembershipEdit.querySelector('textarea[name="description-external"]').value;
    let descriptionInternal = formMembershipEdit.querySelector('textarea[name="description-internal"]').value;
    // structure the data for submitting
    let formData = {
      user_uuid: userUuid,
      membership_uuid: membershipUuid,
      code: code,
      name: name,
      description_external: descriptionExternal,
      description_internal: descriptionInternal
    }
    console.log(formData)
    // emit the socket to the server
    socket.emit("backend/membership/edit", formData);
  };
} catch(error) {
  console.log(error);
  // TO DO
}

// retrieve the status of the request
socket.on("backend/membership/edit", function(data) {
  socketStatusOverlay(data);
})
