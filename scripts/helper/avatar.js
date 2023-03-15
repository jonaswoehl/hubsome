// --------------------------------------------------
// creates an html element with an avatar of a given user name
// usage:
//  {{{avatar [first string] [second string]}}}
// --------------------------------------------------
import * as file from "../file/index.js";
import svg from "./svg.js";
import fs from "fs";

export default function (options) {
    try {
        // default values
        let update = false;
        let style = "circle";
        let resourceGroup = "";
        let resourceUuid = "";
        let size = "s";
        let firstInitial = "?";
        let secondInitial = "?";
        if (typeof options === "object") {
            // make sure that the helper input is in the correct format
            if ("update" in options.hash) {
                update = options.hash.update
            }
            if ("style" in options.hash) {
                style = options.hash.style
            }
            let lookString = "";
            if ("look" in options.hash) {
                lookString = 'data-look="' + options.hash.look + '"'
            }
            if ("resource_group" in options.hash && "resource_uuid" in options.hash) {
                resourceGroup = options.hash.resource_group;
                resourceUuid = options.hash.resource_uuid;
            }
            if ("size" in options.hash) {
                size = options.hash.size;
            }
            // the first initial is always the first letter of the first input string
            if ("first_initial" in options.hash && typeof options.hash.first_initial === "string" && options.hash.first_initial !== null) {
                firstInitial = options.hash.first_initial.charAt(0);
            }
            if ("last_initial" in options.hash && typeof options.hash.last_initial === "string" && options.hash.last_initial !== null) {
                // if two strings are input, e.g. first and last name
                secondInitial = options.hash.last_initial.charAt(0);
            } else {
                // if only one string is input, e.g. a business name
                secondInitial = firstInitial.charAt(1);
            }
            let body;
            let dataAttributeImage;
            let relativePath = file.utility.createMediaPathRelative(resourceGroup, resourceUuid, "avatar") + "/avatar_" + size + ".png";
            if (fs.existsSync(file.utility.makePathAbsolute(relativePath, "media")) == true) {
                body = '<img class="avatar-image" src="/media' + relativePath + '" alt="alt description">';
                dataAttributeImage = true;
            } else {
                // compose the two characters for the avatar
                body = firstInitial + secondInitial;
                dataAttributeImage = false;
            };
            // create the html code
            let html = `
                <div class="avatar" data-update="` + update + `" data-resource-group="` + resourceGroup + `" data-uuid="` + resourceUuid + `" data-image="` + dataAttributeImage + `" data-style="` + style + `"` + lookString + `>
                    <div class="avatar-overlay">` + svg("images/icons/edit.svg", {
                        data: {
                            engine: {
                                identifier: "backend"
                            }
                        }
                    }) + `</div>
                    <div class="avatar-body">` + body + `</div>
                </div>
            `;
            return html;
        } else {
            throw false
        }
    } catch (error) {
        console.log(error)
        // handling of false input in the helper
        let html = `
            <div class="avatar">
            <div class="avatar-body">?</div>
            </div>
        `
        return html;
    }
}
