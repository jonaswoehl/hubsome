import sharp from "sharp";
import { pdfToPng } from "pdf-to-png-converter";
import * as shared from "../shared/index.js";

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
    try {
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
        case ".pdf":
          const pngBuffer = await pdfToPng(buffer, {
            pagesToProcess: [1]
          });
          image = sharp(pngBuffer[0].content).resize(targetWidth);
          break;
        default:
          image = sharp(buffer).resize(targetWidth);
          break;
      }
      resolve(await image.toFormat(targetFileType.replace(".", "")).toBuffer())
    } catch(error) {
      shared.debug("conversion error", error)
      reject(error)
    }
  })
}


export {createFavicon, resize};