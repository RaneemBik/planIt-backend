const multer = require('multer');
const path = require('path');
const fs = require('fs');

const baseUploadDir = path.join(__dirname, '../../uploads');

const ensureDir = (dirPath) => {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
};

const imageFilter = (req, file, cb) => {
  const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml'];
  if (allowed.includes(file.mimetype)) return cb(null, true);
  return cb(new Error('Only image files are allowed'), false);
};

const createImageUpload = (subdir) => {
  const parts = subdir.split('/').filter(Boolean);
  const targetDir = path.join(baseUploadDir, ...parts);
  ensureDir(targetDir);

  const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, targetDir),
    filename: (req, file, cb) => {
      const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
      cb(null, `${unique}${path.extname(file.originalname).toLowerCase()}`);
    },
  });

  return multer({
    storage,
    fileFilter: imageFilter,
    limits: { fileSize: 8 * 1024 * 1024 },
  });
};

module.exports = { createImageUpload };
