/* --------------------------------------------------
landing page
-------------------------------------------------- */
const siteOverlaySigninHelp = document.querySelector("#overlay-signin-help");
const iconHelpSignin = document.querySelector("#icon_help-signin");
try {
  // place the overlay next to the help icon
  let iconHelpSigninPosition = iconHelpSignin.getBoundingClientRect();
  let margin = 16;
  siteOverlaySigninHelp.style.left = (iconHelpSigninPosition.left + margin) + "px";
  siteOverlaySigninHelp.style.top = iconHelpSigninPosition.top + "px";
  // when cursor hovers over the help icon
  iconHelpSignin.addEventListener("mousemove", function() {
    // defocus the elements from the focusElements array for better readability of the overlay
    displayOverlay(siteOverlaySigninHelp);
  });
  // when cursor exits the help icon
  iconHelpSignin.addEventListener("mouseout", function() {
    // refocus the site content
    hideOverlay(siteOverlaySigninHelp);
  });
} catch(error) {
  console.log(error)
}
