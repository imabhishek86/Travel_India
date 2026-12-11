import mongoose from 'mongoose';
import { AppError } from '../utils/appError.js';

const MAX_MESSAGE_LENGTH = 1000;
const MAX_CONTEXT_ITEMS = 50;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SAFE_IMAGE_URL_PATTERN = /^(https?:\/\/|\/)/i;

const sanitizeText = (value, maxLength) => {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
};

export const validateRegisterPayload = (req, _res, next) => {
  const body = req.body && typeof req.body === 'object' ? req.body : null;
  if (!body || Array.isArray(body)) {
    next(new AppError('Request body must be a JSON object.', 400, 'INVALID_REQUEST'));
    return;
  }

  const errors = [];
  const sanitized = {};

  const rawFullName =
    typeof body.fullName === 'string'
      ? body.fullName
      : typeof body.name === 'string'
        ? body.name
        : '';

  if (!rawFullName || rawFullName.trim().length < 2) {
    errors.push('Full name is required and must be at least 2 characters.');
  } else if (rawFullName.trim().length > 100) {
    errors.push('Full name must not exceed 100 characters.');
  } else {
    sanitized.fullName = sanitizeText(rawFullName, 100);
  }

  const normalizedEmail = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!normalizedEmail || !EMAIL_PATTERN.test(normalizedEmail) || normalizedEmail.length > 254) {
    errors.push('A valid email address is required.');
  } else {
    sanitized.email = normalizedEmail;
  }

  if (typeof body.password !== 'string' || body.password.length < 8) {
    errors.push('Password is required and must be at least 8 characters.');
  } else if (body.password.length > 128) {
    errors.push('Password must not exceed 128 characters.');
  } else if (!body.password.trim()) {
    errors.push('Password cannot consist only of whitespace.');
  } else {
    sanitized.password = body.password;
  }

  if (body.confirmPassword !== undefined) {
    if (typeof body.confirmPassword !== 'string' || body.confirmPassword !== body.password) {
      errors.push('Passwords do not match.');
    }
  }

  if (body.profileImage !== undefined && body.profileImage !== '') {
    if (typeof body.profileImage !== 'string') {
      errors.push('profileImage must be a string URL.');
    } else {
      const trimmedUrl = body.profileImage.trim();
      if (trimmedUrl.length > 500 || !SAFE_IMAGE_URL_PATTERN.test(trimmedUrl)) {
        errors.push('profileImage must be a valid http(s) or relative path URL.');
      } else {
        sanitized.profileImage = trimmedUrl;
      }
    }
  }

  if (errors.length > 0) {
    next(new AppError('Invalid registration payload.', 400, 'VALIDATION_ERROR', errors));
    return;
  }

  req.validatedRegister = sanitized;
  next();
};

export const validateLoginPayload = (req, _res, next) => {
  const body = req.body && typeof req.body === 'object' ? req.body : null;
  if (!body || Array.isArray(body)) {
    next(new AppError('Request body must be a JSON object.', 400, 'INVALID_REQUEST'));
    return;
  }

  const errors = [];
  const normalizedEmail = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!normalizedEmail || !EMAIL_PATTERN.test(normalizedEmail)) {
    errors.push('A valid email address is required.');
  }

  if (typeof body.password !== 'string' || !body.password || body.password.length > 128) {
    errors.push('Password is required.');
  }

  if (errors.length > 0) {
    next(new AppError('Invalid login payload.', 400, 'VALIDATION_ERROR', errors));
    return;
  }

  req.validatedLogin = {
    email: normalizedEmail,
    password: body.password,
  };
  next();
};

export const validateObjectIdParam = (req, _res, next) => {
  const { id } = req.params;
  if (!id || !mongoose.Types.ObjectId.isValid(id)) {
    next(new AppError('Invalid memory ID format.', 400, 'INVALID_ID'));
    return;
  }
  next();
};

export const validateAssistantChat = (req, _res, next) => {
  const body = req.body && typeof req.body === 'object' ? req.body : null;
  if (!body || Array.isArray(body)) {
    next(new AppError('Request body must be a JSON object.', 400, 'INVALID_REQUEST'));
    return;
  }

  if (typeof body.message !== 'string' || !body.message.trim()) {
    next(new AppError('Message is required and must be a non-empty string.', 400, 'VALIDATION_ERROR'));
    return;
  }

  const trimmedMessage = body.message.trim();
  if (trimmedMessage.length > MAX_MESSAGE_LENGTH) {
    next(
      new AppError(
        `Message must not exceed ${MAX_MESSAGE_LENGTH} characters.`,
        400,
        'VALIDATION_ERROR'
      )
    );
    return;
  }

  if (body.memoryContext !== undefined && !Array.isArray(body.memoryContext)) {
    next(new AppError('memoryContext must be an array.', 400, 'VALIDATION_ERROR'));
    return;
  }

  const rawContext = Array.isArray(body.memoryContext) ? body.memoryContext : [];
  if (rawContext.length > MAX_CONTEXT_ITEMS) {
    next(
      new AppError(
        `memoryContext must not exceed ${MAX_CONTEXT_ITEMS} items per request.`,
        400,
        'VALIDATION_ERROR'
      )
    );
    return;
  }

  // Whitelist strictly non-sensitive memory fields from client context
  const sanitizedContext = rawContext
    .filter((item) => item && typeof item === 'object' && !Array.isArray(item))
    .map((item) => ({
      id: sanitizeText(item.id, 80),
      title: sanitizeText(item.title, 200),
      locationName: sanitizeText(item.locationName, 200),
      visitDate: DATE_PATTERN.test(String(item.visitDate || '').trim())
        ? String(item.visitDate).trim()
        : '',
      description: sanitizeText(item.description, 600),
      photoCount:
        typeof item.photoCount === 'number' && Number.isFinite(item.photoCount) && item.photoCount >= 0
          ? Math.min(Math.floor(item.photoCount), 100)
          : 0,
    }))
    .filter((item) => item.title || item.locationName || item.description);

  req.validatedChat = {
    message: trimmedMessage,
    memoryContext: sanitizedContext,
  };
  next();
};

export const validateMemoryPayload = (isUpdate = false) => (req, _res, next) => {
  const body = req.body && typeof req.body === 'object' ? req.body : null;
  if (!body || Array.isArray(body)) {
    next(new AppError('Request body must be a JSON object.', 400, 'INVALID_REQUEST'));
    return;
  }

  const errors = [];
  const sanitized = {};

  if (!isUpdate || body.locationId !== undefined) {
    if (typeof body.locationId !== 'string' || !body.locationId.trim()) {
      errors.push('locationId is required.');
    } else {
      sanitized.locationId = sanitizeText(body.locationId, 120);
    }
  }

  if (!isUpdate || body.locationName !== undefined) {
    if (typeof body.locationName !== 'string' || !body.locationName.trim()) {
      errors.push('locationName is required.');
    } else {
      sanitized.locationName = sanitizeText(body.locationName, 200);
    }
  }

  if (!isUpdate || body.title !== undefined) {
    if (typeof body.title !== 'string' || !body.title.trim()) {
      errors.push('title is required.');
    } else {
      sanitized.title = sanitizeText(body.title, 200);
    }
  }

  if (!isUpdate || body.description !== undefined) {
    if (typeof body.description !== 'string' || !body.description.trim()) {
      errors.push('description is required.');
    } else {
      sanitized.description = sanitizeText(body.description, 5000);
    }
  }

  if (!isUpdate || body.visitDate !== undefined) {
    const dateVal = typeof body.visitDate === 'string' ? body.visitDate.trim() : '';
    if (!DATE_PATTERN.test(dateVal)) {
      errors.push('visitDate is required in YYYY-MM-DD format.');
    } else {
      sanitized.visitDate = dateVal;
    }
  }

  if (body.stateName !== undefined) {
    if (typeof body.stateName !== 'string') {
      errors.push('stateName must be a string.');
    } else {
      sanitized.stateName = sanitizeText(body.stateName, 120);
    }
  }

  if (body.lat !== undefined) {
    const lat = Number(body.lat);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      errors.push('lat must be a valid latitude between -90 and 90.');
    } else {
      sanitized.lat = lat;
    }
  }

  if (body.lng !== undefined) {
    const lng = Number(body.lng);
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
      errors.push('lng must be a valid longitude between -180 and 180.');
    } else {
      sanitized.lng = lng;
    }
  }

  if (body.photoIds !== undefined) {
    if (!Array.isArray(body.photoIds) || body.photoIds.length > 20) {
      errors.push('photoIds must be an array of at most 20 string IDs.');
    } else {
      sanitized.photoIds = body.photoIds
        .filter((pid) => typeof pid === 'string' && pid.trim() && !pid.startsWith('data:'))
        .map((pid) => pid.trim().slice(0, 120));
    }
  }

  if (isUpdate && Object.keys(sanitized).length === 0 && errors.length === 0) {
    errors.push('At least one valid updatable field must be provided.');
  }

  if (errors.length > 0) {
    next(new AppError('Invalid memory payload.', 400, 'VALIDATION_ERROR', errors));
    return;
  }

  req.validatedMemory = sanitized;
  next();
};
