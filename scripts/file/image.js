const sharp = require("sharp");

function createFavicon(buffer, targetDimension) {
  return new Promise(async function(resolve, reject) {
    let image = sharp(buffer).resize(targetDimension, targetDimension, {
      fit: sharp.fit.cover,
    });
    resolve(await image.toFormat("png").toBuffer());
  })
}

function resize(buffer, sourceFileType, targetFileType, targetWidth) {
  return new Promise(async function(resolve, reject) {
    let image;
    switch (sourceFileType) {
      case ".svg":
        let padding = 40;
        image = sharp(buffer).resize(targetWidth - (padding * 2)).extend({
          top: padding,
          bottom: padding,
          left: padding,
          right: padding,
          background: {
            r: 0,
            g: 0,
            b: 0,
            alpha: 0
          }
        });
        break;
      default:
        image = sharp(buffer).resize(targetWidth);
        break;
    }
    resolve(await image.toFormat(targetFileType).toBuffer())
  })
}

module.exports = {
  createFavicon: createFavicon,
  resize: resize
}
