import mongoose from 'mongoose';

const photoSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'userId is required'],
      index: true,
    },
    publicId: {
      type: String,
      required: [true, 'publicId is required'],
      trim: true,
      unique: true,
      maxlength: 300,
    },
    secureUrl: {
      type: String,
      required: [true, 'secureUrl is required'],
      trim: true,
      maxlength: 1000,
      match: [/^https:\/\/.+/, 'secureUrl must be a valid HTTPS URL'],
    },
    format: {
      type: String,
      required: [true, 'format is required'],
      trim: true,
      lowercase: true,
      maxlength: 20,
    },
    bytes: {
      type: Number,
      required: [true, 'bytes is required'],
      min: 1,
    },
    width: {
      type: Number,
      min: 0,
      default: 0,
    },
    height: {
      type: Number,
      min: 0,
      default: 0,
    },
    resourceType: {
      type: String,
      enum: ['image'],
      default: 'image',
    },
    memoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Memory',
      default: null,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

photoSchema.index({ userId: 1, createdAt: -1 });
photoSchema.index({ userId: 1, memoryId: 1 });

photoSchema.methods.toSafeObject = function toSafeObject() {
  return {
    id: String(this._id),
    userId: String(this.userId),
    publicId: this.publicId,
    secureUrl: this.secureUrl,
    format: this.format,
    bytes: this.bytes,
    width: this.width,
    height: this.height,
    resourceType: this.resourceType,
    memoryId: this.memoryId ? String(this.memoryId) : null,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

const Photo = mongoose.model('Photo', photoSchema);

export default Photo;
