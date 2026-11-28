// src/upload.js
// One file upload feature for the whole project (package images).
// Rules from the scope: JPG or PNG only, maximum 2MB.
//
// WHERE THE FILE GOES
//   - If SUPABASE_URL + SUPABASE_SERVICE_KEY are set  -> Supabase Storage
//     (this is the "Supabase Storage" requirement, kept out of the way in one file)
//   - Otherwise the file is saved in /public/uploads so the project still runs
//     with a plain PostgreSQL database.
//
// Either way the route only ever saves the public LINK in the database.

const path = require('path');
const fs = require('fs');
const multer = require('multer');

const MAX_MB = 2;
const USE_SUPABASE = Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_KEY);
const BUCKET = process.env.SUPABASE_BUCKET || 'packages';
const UPLOAD_DIR = path.join(__dirname, '..', 'public', 'uploads');

if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// multer keeps the file in memory: we then choose where to write it.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_MB * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    const ok = ['image/jpeg', 'image/png'].includes(file.mimetype);
    if (!ok) return cb(new Error('Only JPG or PNG images are allowed'));
    cb(null, true);
  },
});

// A single image field named "image"
const singleImage = upload.single('image');

// Wrap multer so file errors come back as friendly JSON instead of a crash.
function handleImage(req, res, next) {
  singleImage(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ message: `Image must be ${MAX_MB}MB or smaller` });
    }
    return res.status(400).json({ message: err.message || 'Could not read that file' });
  });
}

// Saves req.file and returns the public URL. Returns null when no file was sent.
async function saveImage(req) {
  if (!req.file) return null;
  const ext = req.file.mimetype === 'image/png' ? 'png' : 'jpg';
  const safeBase = (req.file.originalname || 'image')
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-zA-Z0-9-_]/g, '-')
    .slice(0, 40)
    .toLowerCase();
  const filename = `${Date.now()}-${safeBase}.${ext}`;

  if (USE_SUPABASE) {
    const { createClient } = require('@supabase/supabase-js');
    const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);
    const { error } = await supabase.storage
      .from(BUCKET)
      .upload(filename, req.file.buffer, { contentType: req.file.mimetype, upsert: false });
    if (error) throw new Error(`Supabase Storage: ${error.message}`);
    const { data } = supabase.storage.from(BUCKET).getPublicUrl(filename);
    return data.publicUrl;
  }

  fs.writeFileSync(path.join(UPLOAD_DIR, filename), req.file.buffer);
  return `/uploads/${filename}`;
}

// Deletes a previously uploaded image when the package is deleted.
async function deleteImage(imageUrl) {
  if (!imageUrl) return;
  try {
    if (USE_SUPABASE && imageUrl.includes('/storage/v1/object/public/')) {
      const { createClient } = require('@supabase/supabase-js');
      const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);
      const filename = imageUrl.split('/').pop();
      await supabase.storage.from(BUCKET).remove([filename]);
      return;
    }
    if (imageUrl.startsWith('/uploads/')) {
      const file = path.join(UPLOAD_DIR, path.basename(imageUrl));
      if (fs.existsSync(file)) fs.unlinkSync(file);
    }
  } catch (err) {
    // A missing image must never block deleting the record.
    console.warn('Could not delete image:', err.message);
  }
}

module.exports = { handleImage, saveImage, deleteImage, MAX_MB, USE_SUPABASE };
