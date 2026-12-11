import multer from 'multer';
import { AppError } from '../utils/appError.js';

export const MAX_IMAGE_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_IMAGE_FILES_PER_REQUEST = 10;

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/avif',
]);

export const detectImageFormatFromBuffer = (buffer) => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'png';
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }

  // AVIF: ISOBMFF ftyp box with avif or avis brand
  if (buffer.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brandWindow = buffer.subarray(8, Math.min(buffer.length, 32)).toString('ascii');
    if (brandWindow.includes('avif') || brandWindow.includes('avis')) {
      return 'avif';
    }
  }

  return null;
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_FILE_SIZE_BYTES,
    files: MAX_IMAGE_FILES_PER_REQUEST,
  },
  fileFilter: (_req, file, callback) => {
    const mime = typeof file.mimetype === 'string' ? file.mimetype.toLowerCase().trim() : '';
    if (!ALLOWED_MIME_TYPES.has(mime)) {
      callback(
        new AppError(
          'Unsupported file type. Only JPEG, PNG, WebP, and AVIF images are allowed.',
          400,
          'UNSUPPORTED_FILE_TYPE'
        )
      );
      return;
    }
    callback(null, true);
  },
});

export const handleImageMultipartUpload = (req, res, next) => {
  const contentType = req.get('content-type') || '';
  if (!contentType.toLowerCase().includes('multipart/form-data')) {
    next(
      new AppError(
        'Request must use multipart/form-data with image files in the "images" field.',
        400,
        'INVALID_CONTENT_TYPE'
      )
    );
    return;
  }

  const runMulter = upload.array('images', MAX_IMAGE_FILES_PER_REQUEST);

  runMulter(req, res, (err) => {
    if (err) {
      if (err instanceof AppError) {
        next(err);
        return;
      }

      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          next(
            new AppError(
              'Each image must not exceed 10 MB.',
              400,
              'FILE_TOO_LARGE'
            )
          );
          return;
        }
        if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
          next(
            new AppError(
              `At most ${MAX_IMAGE_FILES_PER_REQUEST} images can be uploaded per request in the "images" field.`,
              400,
              'TOO_MANY_FILES'
            )
          );
          return;
        }
        next(new AppError(`Invalid multipart upload: ${err.message}`, 400, 'MULTIPART_ERROR'));
        return;
      }

      next(
        new AppError(
          'Malformed multipart/form-data request.',
          400,
          'MALFORMED_MULTIPART'
        )
      );
      return;
    }

    const files = Array.isArray(req.files) ? req.files : [];
    if (files.length === 0) {
      next(new AppError('Please select at least one image file to upload.', 400, 'NO_FILES_PROVIDED'));
      return;
    }

    for (const file of files) {
      const detectedFormat = detectImageFormatFromBuffer(file.buffer);
      if (!detectedFormat) {
        next(
          new AppError(
            `File "${file.originalname || 'upload'}" failed image signature validation. Only valid JPEG, PNG, WebP, and AVIF images are allowed.`,
            400,
            'INVALID_IMAGE_SIGNATURE'
          )
        );
        return;
      }
      file.detectedFormat = detectedFormat;
    }

    next();
  });
};
