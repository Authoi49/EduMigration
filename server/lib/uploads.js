const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const multer = require('multer');
const { Jimp } = require('jimp');

let webpModulePromise = null;
function getWebp() {
  if (!webpModulePromise) {
    webpModulePromise = import('@jsquash/webp');
  }
  return webpModulePromise;
}

function getUploadsDir() {
  if (process.env.UPLOADS_DIR && process.env.UPLOADS_DIR.trim()) {
    return path.resolve(process.env.UPLOADS_DIR.trim());
  }
  if (fs.existsSync('/home/edumigra')) {
    return '/home/edumigra/edumigration_uploads';
  }
  return path.join(__dirname, '..', '..', 'uploads');
}

function ensureUploadsDir() {
  const dir = getUploadsDir();
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function detectImageFormat(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 12) return null;

  // Reject SVG / XML explicitly even if disguised
  const headText = buf.subarray(0, 256).toString('utf8').toLowerCase();
  if (headText.includes('<svg') || headText.includes('<?xml')) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'jpeg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'png';
  }
  // WebP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }

  return null;
}

const SLOT_MAX_WIDTH = {
  logo: 512,
  banner: 1600,
  story: 900,
  mentor: 600,
  university: 900,
  course: 900,
  review: 900,
};

async function processAndSaveImage(buffer, slot = 'banner') {
  const format = detectImageFormat(buffer);
  if (!format) {
    const err = new Error('Only JPG, PNG, and WebP images are allowed (SVG is not permitted).');
    err.status = 400;
    throw err;
  }

  let img;
  if (format === 'webp') {
    const webp = await getWebp();
    const ab = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
    const decoded = await webp.decode(ab);
    img = new Jimp({
      data: Buffer.from(decoded.data),
      width: decoded.width,
      height: decoded.height,
    });
  } else {
    img = await Jimp.fromBuffer(buffer);
  }

  const maxW = SLOT_MAX_WIDTH[slot] || 1200;
  if (img.bitmap.width > maxW) {
    img.resize({ w: maxW });
  }

  const webp = await getWebp();
  const outBuf = Buffer.from(
    await webp.encode(
      {
        data: new Uint8ClampedArray(img.bitmap.data),
        width: img.bitmap.width,
        height: img.bitmap.height,
      },
      { quality: 82 }
    )
  );

  const dir = ensureUploadsDir();
  const filename = `${crypto.randomUUID()}.webp`;
  fs.writeFileSync(path.join(dir, filename), outBuf);

  return {
    filename,
    url: `/uploads/${filename}`,
    width: img.bitmap.width,
    height: img.bitmap.height,
    bytes: outBuf.length,
  };
}

function deleteUploadedFile(imageUrl) {
  if (!imageUrl || typeof imageUrl !== 'string' || !imageUrl.startsWith('/uploads/')) {
    return;
  }
  const safeName = path.basename(imageUrl);
  if (!safeName || safeName.includes('..')) return;
  const fullPath = path.join(getUploadsDir(), safeName);
  if (fs.existsSync(fullPath)) {
    try {
      fs.unlinkSync(fullPath);
    } catch (_e) {
      // Non-fatal cleanup error
    }
  }
}

const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

module.exports = {
  getUploadsDir,
  ensureUploadsDir,
  detectImageFormat,
  processAndSaveImage,
  deleteUploadedFile,
  uploadMiddleware,
};
