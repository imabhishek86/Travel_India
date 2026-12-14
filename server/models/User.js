import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { isValidSafeImageUrl } from '../utils/securityValidation.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BCRYPT_SALT_ROUNDS = 12;

const sanitizeUserDocument = (_doc, ret) => {
  delete ret.password;
  delete ret.__v;
  return ret;
};

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      alias: 'name',
      required: [true, 'Full name is required'],
      trim: true,
      minlength: [2, 'Full name must be at least 2 characters long'],
      maxlength: [100, 'Full name must not exceed 100 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      trim: true,
      lowercase: true,
      maxlength: [254, 'Email must not exceed 254 characters'],
      match: [EMAIL_PATTERN, 'Please provide a valid email address'],
      index: true,
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [8, 'Password must be at least 8 characters long'],
      select: false,
    },
    profileImage: {
      type: String,
      trim: true,
      maxlength: [500, 'Profile image URL must not exceed 500 characters'],
      default: '',
      validate: {
        validator: (value) => value === '' || isValidSafeImageUrl(value),
        message: 'profileImage must be a valid http(s) URL or single-slash relative path.',
      },
    },
  },
  {
    timestamps: true,
    toJSON: { transform: sanitizeUserDocument },
    toObject: { transform: sanitizeUserDocument },
  }
);

userSchema.pre('save', async function hashPasswordIfModified(next) {
  if (!this.isModified('password')) {
    next();
    return;
  }

  try {
    const salt = await bcrypt.genSalt(BCRYPT_SALT_ROUNDS);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

userSchema.methods.comparePassword = async function comparePassword(candidatePassword) {
  if (typeof candidatePassword !== 'string' || !this.password) {
    return false;
  }
  return bcrypt.compare(candidatePassword, this.password);
};

userSchema.methods.toSafeObject = function toSafeObject() {
  const resolvedName = this.fullName || this.name || '';
  return {
    id: String(this._id),
    fullName: resolvedName,
    name: resolvedName,
    email: this.email,
    profileImage: this.profileImage || '',
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

const User = mongoose.model('User', userSchema);

export default User;
