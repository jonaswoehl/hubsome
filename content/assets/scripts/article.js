// --------------------------------------------------
// article add form
// --------------------------------------------------
let overlayArticleCreate = document.querySelector(".overlay-article_create");
let buttonArticleCreate = document.querySelector('.button[data-resource="article"][data-action="create"]');
if (buttonArticleCreate) {
  buttonArticleCreate.addEventListener("click", function() {
    displayOverlay(overlayArticleCreate);
  })
}

let formArticleCreate = document.querySelector("#form_article-create");
if (formArticleCreate) {
  formArticleCreate.addEventListener("submit", function(event) {
    event.preventDefault();
    let name = formArticleCreate.querySelector('input[name="name"]').value;
    let referenceNumber = formArticleCreate.querySelector('input[name="reference_number"]').value ? formArticleCreate.querySelector('input[name="reference_number"]').value : null;
    let type = formArticleCreate.dataset.type;
    socket.emit("backend/article/create", {
      user_uuid: userUuid,
      name: name,
      reference_number: referenceNumber,
      type: type
    })
    socket.on("backend/article/create", function(data) {
      socketStatusOverlay(data)
    })
  })
}

// --------------------------------------------------
// article update form
// --------------------------------------------------
let formArticleUpdate = document.querySelector("#form_article-update");
if (formArticleUpdate) {
  let toggleArticleVersion = formArticleUpdate.querySelector('.toggle[data-resource="article"][data-attribute="version"]');
  let multiSelectArticleSection = formArticleUpdate.querySelector("#multi-select_article").closest(".form_input-container");
  let listArticleVersion = formArticleUpdate.querySelector('.list[data-content="article_version"]');
  toggleArticleVersion.addEventListener("click", function() {
    if (multiSelectArticleSection.dataset.enabled == "true") {
      multiSelectArticleSection.dataset.enabled = "false";
      if (listArticleVersion) {
        listArticleVersion.dataset.enabled = "true";
      }
    } else {
      multiSelectArticleSection.dataset.enabled = "true";
      if (listArticleVersion) {
        listArticleVersion.dataset.enabled = "false";
      }
    }
  })
  formArticleUpdate.addEventListener("submit", function(event) {
    event.preventDefault();
    const referenceNumber = formArticleUpdate.querySelector('input[name="reference_number"]').value ? formArticleUpdate.querySelector('input[name="reference_number"]').value : null;
    const name = formArticleUpdate.querySelector('input[name="name"]').value;
    const version = (formArticleUpdate.querySelector('.toggle[data-resource="article"][data-attribute="version"]').dataset.active == "true");
    const description = formArticleUpdate.querySelector('textarea[name="editor-code_input"]').value;
    const priceCost = formArticleUpdate.querySelector('input[name="price_cost"]').value;
    const priceSales = formArticleUpdate.querySelector('input[name="price_sales"]').value;
    const active = (formArticleUpdate.querySelector('.toggle[data-resource="article"][data-attribute="active"]').dataset.active == "true");
    const uuid = formArticleUpdate.dataset.uuid;
    const tagInternal = [];
    formArticleUpdate.querySelectorAll("#multi-select_results-tag-internal .multi-select_result").forEach(function(item) {
      tagInternal.push(item.dataset.uuid)
    })
    const tagExternal = [];
    formArticleUpdate.querySelectorAll("#multi-select_results-tag-external .multi-select_result").forEach(function(item) {
      tagExternal.push(item.dataset.uuid)
    })
    const article = [];
    formArticleUpdate.querySelectorAll("#multi-select_results-article .multi-select_result").forEach(function(item) {
      article.push(item.dataset.uuid)
    })
    const membership = [];
    formArticleUpdate.querySelectorAll("#multi-select_results-membership .multi-select_result").forEach(function(item) {
      membership.push(item.dataset.uuid)
    })
    const property = [];
    formArticleUpdate.querySelectorAll('.form_section-element[data-type="property"]').forEach(function(item) {
      const input = item.querySelector('input[type="text"], input[type="number"], textarea');
      property.push({
        code: input.name,
        value: input.value
      })
    })
    console.log({
      uuid: uuid,
      user_uuid: userUuid,
      reference_number: referenceNumber,
      name: name,
      version: version,
      description: description,
      price_cost: priceCost,
      price_sales: priceSales,
      active: active,
      tag_internal: tagInternal,
      tag_external: tagExternal,
      article: article,
      membership: membership,
      property: property
    })
    socket.emit("backend/article/update", {
      uuid: uuid,
      user_uuid: userUuid,
      reference_number: referenceNumber,
      name: name,
      version: version,
      description: description,
      price_cost: priceCost,
      price_sales: priceSales,
      active: active,
      tag_internal: tagInternal,
      tag_external: tagExternal,
      article: article,
      membership: membership,
      property: property
    })
  });
  socket.on("backend/article/update", function(response) {
    console.log(response)
    socketStatusOverlay(response)
  })
}
