import mongoose from 'mongoose';

const memorySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'userId is required'],
      index: true,
    },
    locationId: {
      type: String,
      required: [true, 'locationId is required'],
      trim: true,
      maxlength: 120,
      index: true,
    },
    locationName: {
      type: String,
      required: [true, 'locationName is required'],
      trim: true,
      maxlength: 200,
    },
    title: {
      type: String,
      required: [true, 'title is required'],
      trim: true,
      maxlength: 200,
    },
    description: {
      type: String,
      required: [true, 'description is required'],
      trim: true,
      maxlength: 5000,
    },
    visitDate: {
      type: String,
      required: [true, 'visitDate is required'],
      trim: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'visitDate must follow YYYY-MM-DD format'],
    },
    lat: {
      type: Number,
      min: -90,
      max: 90,
    },
    lng: {
      type: Number,
      min: -180,
      max: 180,
    },
    stateName: {
      type: String,
      trim: true,
      maxlength: 120,
      default: '',
    },
    photoIds: {
      type: [String],
      default: [],
    },
    tags: {
      type: [String],
      default: [],
    },
    legacyLocalId: {
      type: String,
      trim: true,
      maxlength: 120,
      default: '',
    },
    clientRequestId: {
      type: String,
      trim: true,
      maxlength: 120,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

memorySchema.index({ userId: 1, visitDate: -1, updatedAt: -1 });
memorySchema.index({ userId: 1, photoIds: 1 });
memorySchema.index(
  { userId: 1, legacyLocalId: 1 },
  {
    unique: true,
    partialFilterExpression: { legacyLocalId: { $type: 'string', $gt: '' } },
  }
);
memorySchema.index(
  { userId: 1, clientRequestId: 1 },
  {
    unique: true,
    partialFilterExpression: { clientRequestId: { $type: 'string', $gt: '' } },
  }
);

const Memory = mongoose.model('Memory', memorySchema);

export default Memory;
