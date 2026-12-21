import { Schema, model, type InferSchemaType } from "mongoose";

const lighthouseSchema = new Schema({
    metric: { type: String, required: true },
    application: { type: String, required: true },
    version: { type: Number },
    performance: { type: Number },
    accessibility: { type: Number },
    best_practices: { type: Number },
    seo: { type: Number },
});

// Automatically extract the TypeScript type from the schema.
export type Lighthouse = InferSchemaType<typeof lighthouseSchema>;

export const LighthouseModel = model<Lighthouse>(
    "Lighthouse",
    lighthouseSchema,
);
