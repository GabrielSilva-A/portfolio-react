const sharp = require('sharp');

const MAX_BYTES = 5_000_000;
const MAX_DIMENSION = 6000;
const MAX_PIXELS = 20_000_000;
const formats = Object.freeze({ jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' });

function invalid() {
  return Object.assign(new Error('Invalid document image'), { code: 'VALIDATION_FAILED' });
}

function signature(buffer) {
  if (buffer.length >= 3 && buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255) return 'jpeg';
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return 'png';
  if (buffer.length >= 12 && buffer.toString('ascii',0,4) === 'RIFF' && buffer.toString('ascii',8,12) === 'WEBP') return 'webp';
  return null;
}

function validDimensions(width, height) {
  return Number.isInteger(width) && Number.isInteger(height) &&
    width > 0 && height > 0 && width <= MAX_DIMENSION && height <= MAX_DIMENSION &&
    width * height <= MAX_PIXELS;
}

async function decodeDocumentImage(buffer, declaredMime) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0 || buffer.length > MAX_BYTES) throw invalid();
  const format = signature(buffer);
  if (!format || declaredMime !== formats[format]) throw invalid();
  try {
    const image = sharp(buffer, { failOn: 'warning', limitInputPixels: MAX_PIXELS });
    const metadata = await image.metadata();
    if (metadata.format !== format || !validDimensions(metadata.width, metadata.height) ||
        (metadata.pages ?? 1) !== 1) throw invalid();
    // Preserve resolution, apply EXIF orientation and strip metadata by default.
    const { data, info } = await image.rotate().toFormat(format).toBuffer({ resolveWithObject: true });
    if (info.format !== format || !validDimensions(info.width, info.height) ||
        data.length === 0 || data.length > MAX_BYTES) throw invalid();
    return { buffer: data, mimeType: formats[format], sizeBytes: data.length,
      width: info.width, height: info.height };
  } catch (error) {
    // Do not expose native decoder details to clients.
    throw invalid();
  }
}

const MAX_CONCURRENT = 2;

function createImageProcessor(decode = decodeDocumentImage) {
  let active = 0;
  return async function processDocumentImage(buffer, declaredMime) {
    if (active >= MAX_CONCURRENT) {
      throw Object.assign(new Error('Image processor busy'), { code: 'IMAGE_PROCESSOR_BUSY' });
    }
    active++;
    try {
      return await decode(buffer, declaredMime);
    } finally {
      active--;
    }
  };
}

const processDocumentImage = createImageProcessor();
module.exports = { processDocumentImage, createImageProcessor, MAX_BYTES, MAX_DIMENSION, MAX_PIXELS, MAX_CONCURRENT };
