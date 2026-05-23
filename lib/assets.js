const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const PUBLIC = path.join(__dirname, '..', 'public');
const ASSETS = path.join(PUBLIC, 'assets');
const IMAGE_EXT = /\.(jpg|jpeg|png|gif|webp|svg|bmp|tiff)$/i;
const RASTER_PRIORITY = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp', '.svg'];

function ensureAssetsDir() {
  if (!fs.existsSync(ASSETS)) fs.mkdirSync(ASSETS, { recursive: true });
}

function findAssetFile(baseName) {
  ensureAssetsDir();
  const files = fs.readdirSync(ASSETS);
  const lower = baseName.toLowerCase();
  const matches = files.filter((f) => {
    const fl = f.toLowerCase();
    return (fl.startsWith(`${lower}.`) || fl === lower) && IMAGE_EXT.test(f);
  });
  if (!matches.length) return null;
  matches.sort((a, b) => {
    const ea = path.extname(a).toLowerCase();
    const eb = path.extname(b).toLowerCase();
    return RASTER_PRIORITY.indexOf(ea) - RASTER_PRIORITY.indexOf(eb);
  });
  return path.join(ASSETS, matches[0]);
}

function resolveImage(configuredPath, fallbackBase) {
  const tries = [];
  if (configuredPath) {
    tries.push(path.join(PUBLIC, configuredPath.replace(/^\//, '')));
    tries.push(findAssetFile(path.basename(configuredPath, path.extname(configuredPath))));
  }
  tries.push(findAssetFile(fallbackBase));
  for (const p of tries) {
    if (p && fs.existsSync(p)) return p;
  }
  return null;
}

/** Convert any image (JPG, PNG, SVG, WebP) to a PNG buffer PDFKit can embed */
async function prepareImageForPdf(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return null;
  try {
    const buf = await sharp(filePath)
      .rotate()
      .resize({ width: 1200, height: 600, fit: 'inside', withoutEnlargement: true })
      .png()
      .toBuffer();
    return { buffer: buf };
  } catch (err) {
    console.warn('prepareImageForPdf failed:', filePath, err.message);
    return null;
  }
}

function getWebPath(filePath) {
  if (!filePath) return null;
  const rel = path.relative(PUBLIC, filePath).replace(/\\/g, '/');
  return '/' + rel;
}

function clearAssetSlot(slotNum) {
  ensureAssetsDir();
  fs.readdirSync(ASSETS).forEach((f) => {
    if (new RegExp(`^${slotNum}\\.`, 'i').test(f)) {
      try {
        fs.unlinkSync(path.join(ASSETS, f));
      } catch {
        /* ignore */
      }
    }
  });
}

function getAssetUrls(settings = {}) {
  const logoFile = resolveImage(settings.logo_image, '1');
  const nameFile = resolveImage(settings.company_name_image, '2');
  return {
    logo: getWebPath(logoFile),
    name: getWebPath(nameFile),
    logoFound: !!logoFile,
    nameFound: !!nameFile,
    logoPath: logoFile,
    namePath: nameFile,
  };
}

module.exports = {
  ASSETS,
  PUBLIC,
  ensureAssetsDir,
  findAssetFile,
  resolveImage,
  prepareImageForPdf,
  getWebPath,
  clearAssetSlot,
  getAssetUrls,
};
