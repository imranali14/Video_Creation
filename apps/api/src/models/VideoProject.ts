import mongoose, { Schema } from "mongoose";

const SceneSchema = new Schema(
  {
    index: { type: Number, required: true },
    text: { type: String, required: true },
    imagePath: { type: String },
    audioPath: { type: String },
    durationSec: { type: Number }
  },
  { _id: false }
);

const VideoProjectSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    status: {
      type: String,
      enum: ["draft", "generating", "ready", "failed"],
      default: "draft",
      index: true
    },
    title: { type: String },
    story: { type: String, required: true },
    voice: { type: String, default: "en-US-Neural2-D" },
    scenes: { type: [SceneSchema], default: [] },
    videoPath: { type: String },
    error: { type: String }
  },
  { timestamps: true }
);

export type VideoProjectDoc = mongoose.InferSchemaType<typeof VideoProjectSchema> &
  mongoose.Document;

export const VideoProject =
  (mongoose.models.VideoProject as mongoose.Model<VideoProjectDoc>) ||
  mongoose.model<VideoProjectDoc>("VideoProject", VideoProjectSchema);

