// --------------------------------------------------
// code snippet add form
// data is transmitted via sockets to the server in order to enable real time feedback without needing to reload
// --------------------------------------------------
try {
  const formCodeSnippetAdd = document.querySelector("#form_code-snippet-add");
  // when the user submits the form using the button in the header
  formCodeSnippetAdd.onsubmit = function(event) {
    // prevent the site from being reloaded due to the form post
    event.preventDefault();
    // compile the data for the server
    let code = formCodeSnippetAdd.querySelector('input[name="code"]').value;
    let name = formCodeSnippetAdd.querySelector('input[name="name"]').value;
    let description = formCodeSnippetAdd.querySelector('textarea[name="description"]').value;
    let html = formCodeSnippetAdd.querySelector("#editor-code_code-snippet-html_input").value;
    let css = formCodeSnippetAdd.querySelector("#editor-code_code-snippet-css_input").value;
    let js = formCodeSnippetAdd.querySelector("#editor-code_code-snippet-js_input").value;
    let active = (formCodeSnippetAdd.querySelector('.toggle[data-resource="code_snippet"][data-attribute="active"]').dataset.active === "true");
    // structure the data for submitting
    let formData = {
      user_uuid: userUuid,
      name: name,
      description: description,
      code: code,
      html: html,
      css: css,
      js: js,
      active: active
    }
    console.log(formData)
    // emit the socket to the server
    socket.emit("backend/code-snippet/add", formData);
  };
} catch(error) {
  console.log(error);
  // TO DO
}

// retrieve the status of the request
socket.on("backend/code-snippet/add", function(data) {
  socketStatusOverlay(data);
})

// --------------------------------------------------
// code snippet edit form
// data is transmitted via sockets to the server in order to enable real time feedback without needing to reload
// --------------------------------------------------
try {
  const formCodeSnippetEdit = document.querySelector("#form_code-snippet-edit");
  // when the user submits the form using the button in the header
  formCodeSnippetEdit.onsubmit = function(event) {
    // prevent the site from being reloaded due to the form post
    event.preventDefault();
    // compile the data for the server
    let codeSnippetUuid = formCodeSnippetEdit.querySelector('input[name="code-snippet-uuid"]').value;
    let code = formCodeSnippetEdit.querySelector('input[name="code"]').value;
    let name = formCodeSnippetEdit.querySelector('input[name="name"]').value;
    let description = formCodeSnippetEdit.querySelector('textarea[name="description"]').value;
    let html = formCodeSnippetEdit.querySelector("#editor-code_code-snippet-html_input").value;
    let css = formCodeSnippetEdit.querySelector("#editor-code_code-snippet-css_input").value;
    let js = formCodeSnippetEdit.querySelector("#editor-code_code-snippet-js_input").value;
    let active = (formCodeSnippetEdit.querySelector('.toggle[data-resource="code_snippet"][data-attribute="active"]').dataset.active === "true");
    // structure the data for submitting
    let formData = {
      user_uuid: userUuid,
      code_snippet_uuid: codeSnippetUuid,
      code: code,
      name: name,
      description: description,
      html: html,
      css: css,
      js: js,
      active: active
    }
    console.log(formData)
    // emit the socket to the server
    socket.emit("backend/code-snippet/edit", formData);
  };
} catch(error) {
  console.log(error);
  // TO DO
}

// retrieve the status of the request
socket.on("backend/code-snippet/edit", function(data) {
  socketStatusOverlay(data);
})
