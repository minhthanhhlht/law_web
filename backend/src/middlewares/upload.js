import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import { env } from '../config/env.js';

const MAX_FILE_SIZE_BYTES = env.maxUploadMb * 1024 * 1024; // Default 100 MB
const ALLOWED_EXTENSIONS = new Set(['.doc', '.docx', '.pdf']);

const originalsDir = path.join(env.storageDir, 'originals');
fs.mkdirSync(originalsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, originalsDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${uuidv4()}${ext}`);
  },
});

function fileFilter(_req, file, cb) {
  const ext = path.extname(file.originalname).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    cb(new Error('Only .doc, .docx, and .pdf files are supported'));
    return;
  }
  cb(null, true);
}

export const uploadContract = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
  },
});

const ALLOWED_LAW_EXTENSIONS = new Set(['.doc', '.docx', '.pdf', '.txt', '.html', '.htm']);

export const uploadLawFile = multer({
  storage,
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_LAW_EXTENSIONS.has(ext)) {
      cb(new Error('Only .doc, .docx, .pdf, .txt, and .html files are supported'));
      return;
    }
    cb(null, true);
  },
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
  },
});

export const avatarsDir = path.join(env.storageDir, 'avatars');
fs.mkdirSync(avatarsDir, { recursive: true });

const ALLOWED_AVATAR_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp']);

export const uploadAvatar = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, avatarsDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `${uuidv4()}${ext}`);
    },
  }),
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_AVATAR_EXTENSIONS.has(ext)) {
      cb(new Error('Chỉ hỗ trợ ảnh .png, .jpg, .jpeg, .webp'));
      return;
    }
    cb(null, true);
  },
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB
  },
});
