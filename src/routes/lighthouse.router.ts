import { Router, type Request, type Response } from "express";
import mongoose from "mongoose";

import { LighthouseModel } from "../models/lighthouse.model.js";

const router = Router();

// Mongoose raises these when the request body itself is invalid. Any other
// error means something failed on our side. ObjectParameterError is matched by
// name because Mongoose declares its class in the types but doesn't export it.
const isInvalidInput = (error: unknown): boolean =>
    error instanceof mongoose.Error.ValidationError ||
    (error instanceof Error && error.name === "ObjectParameterError");

// Save a Lighthouse result.
router.post("/", async (req: Request, res: Response) => {
    // Mongoose accepts an empty array and saves nothing, so I reject it here.
    if (Array.isArray(req.body) && req.body.length === 0) {
        res.status(400).json({ message: "No Lighthouse results provided." });
        return;
    }

    try {
        const result = await LighthouseModel.create(req.body);
        res.status(201).json(result);
    } catch (error) {
        if (isInvalidInput(error)) {
            res.status(400).json({
                message: "Invalid Lighthouse result.",
                error,
            });
            return;
        }

        // Keep the details in the server log, not in the response.
        console.error(`Error saving Lighthouse result: ${error}`);
        res.status(500).json({ message: "Error saving Lighthouse result." });
    }
});

export default router;
