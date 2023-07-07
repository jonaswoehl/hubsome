// --------------------------------------------------
// post add
// --------------------------------------------------
try {
	const buttonPostCreate = document.querySelector('.button[data-resource="post"][data-action="create"]');
	buttonPostCreate.addEventListener("click", function () {
		const overlayPostCreate = document.querySelector(".overlay-post_create");
		displayOverlay(overlayPostCreate);
	})
} catch (error) {
	console.log(error)
}

try {
	const formPostCreate = document.querySelector("#form_post-create");
	formPostCreate.onsubmit = function (event) {
		event.preventDefault();
		const slug = formPostCreate.querySelector('input[name="slug"]').value;
		const title = formPostCreate.querySelector('input[name="title"]').value;
		const formData = {
			user_uuid: userUuid,
			slug,
			title
		}
		socket.emit("backend/post/add", formData)
	}
} catch (error) {
	console.log(error)
}

// retrieve the status of the request
socket.on("backend/post/add", function (data) {
	socketStatusOverlay(data);
})

// --------------------------------------------------
// post edit
// --------------------------------------------------
try {
	const formPostEdit = document.querySelector("#form_post-edit");
	formPostEdit.addEventListener("submit", async function (event) {
		event.preventDefault();
		const coverUploadForm = formPostEdit.querySelector('.file-dropzone[data-drop-media-resource-group="cover"]')
		if (coverUploadForm.dataset.update == "true") {
			await uploadFile(coverUploadForm, {
				progress: {
					overlay: true
				}
			})
		}
		const postUuid = formPostEdit.dataset.uuid;
		const slug = formPostEdit.querySelector('input[name="slug"]').value;
		const title = formPostEdit.querySelector('input[name="title"]').value;
		const html = formPostEdit.querySelector("#editor-code_post-html_input").value;
		const css = formPostEdit.querySelector("#editor-code_post-css_input").value;
		const js = formPostEdit.querySelector("#editor-code_post-js_input").value;
		const excerpt = formPostEdit.querySelector('textarea[name="excerpt"]').value;
		const published = (formPostEdit.querySelector('.toggle[data-resource="post"][data-attribute="published"]').dataset.active === "true");
		const featured = (formPostEdit.querySelector('.toggle[data-resource="post"][data-attribute="featured"]').dataset.active === "true");
		const restricted = (formPostEdit.querySelector('.toggle[data-resource="post"][data-attribute="restricted"]').dataset.active === "true");
		const membership = [];
		formPostEdit.querySelectorAll("#multi-select_membership .multi-select_result").forEach(function (item) {
			membership.push(item.dataset.uuid)
		})
		const tag = [];
		formPostEdit.querySelectorAll("#multi-select_tag .multi-select_result").forEach(function (item) {
			tag.push(item.dataset.uuid)
		})
		const author = [];
		formPostEdit.querySelectorAll("#multi-select_author .multi-select_result").forEach(function (item) {
			author.push(item.dataset.uuid)
		})
		const publishedAt = formPostEdit.querySelector('input[name="published-at"]').value;
		const formData = {
			userUuid,
			postUuid,
			slug,
			title,
			html,
			css,
			js,
			excerpt,
			published,
			featured,
			restricted,
			membership,
			tag,
			author,
			publishedAt
		}
		socket.emit("backend/post/edit", formData)
	})
} catch (error) {
	console.log(error)
}

// retrieve the status of the request
socket.on("backend/post/edit", function (data) {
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
