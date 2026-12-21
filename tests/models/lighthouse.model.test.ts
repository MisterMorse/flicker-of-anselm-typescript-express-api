import { describe, expect, it } from "vitest";

import { LighthouseModel } from "../../src/models/lighthouse.model.js";

// validate() checks a document against the schema without a database.
const required = { metric: "lighthouse", application: "codelahaina.dev" };

describe("LighthouseModel schema", () => {
    it("accepts a complete result", async () => {
        const doc = new LighthouseModel({
            ...required,
            version: 2,
            performance: 95,
            accessibility: 88,
            best_practices: 100,
            seo: 95,
        });

        await expect(doc.validate()).resolves.toBeUndefined();
    });

    describe.each(["metric", "application"] as const)("%s", (field) => {
        it("is required", async () => {
            const doc = new LighthouseModel({
                ...required,
                [field]: undefined,
            });

            await expect(doc.validate()).rejects.toMatchObject({
                errors: { [field]: { kind: "required" } },
            });
        });

        it("converts numeric value to string", async () => {
            const doc = new LighthouseModel({ ...required, [field]: 123 });

            await expect(doc.validate()).resolves.toBeUndefined();
            expect(doc[field]).toBe("123");
        });

        it("rejects values that cannot be cast to a string", async () => {
            const doc = new LighthouseModel({
                ...required,
                [field]: { nested: true },
            });

            await expect(doc.validate()).rejects.toMatchObject({
                errors: { [field]: { name: "CastError" } },
            });
        });
    });

    describe.each([
        "version",
        "performance",
        "accessibility",
        "best_practices",
        "seo",
    ] as const)("%s", (field) => {
        it("is optional", async () => {
            const doc = new LighthouseModel(required);

            await expect(doc.validate()).resolves.toBeUndefined();
            expect(doc[field]).toBeUndefined();
        });

        it("is stored as a number", async () => {
            const doc = new LighthouseModel({ ...required, [field]: "92" });

            await expect(doc.validate()).resolves.toBeUndefined();
            expect(doc[field]).toBe(92);
        });

        it("rejects values that cannot be cast to a number", async () => {
            const doc = new LighthouseModel({ ...required, [field]: "great" });

            await expect(doc.validate()).rejects.toMatchObject({
                errors: { [field]: { kind: "Number" } },
            });
        });
    });

    it("does not keep fields outside the schema", () => {
        const doc = new LighthouseModel({ ...required, bestPractices: 77 });

        expect(doc.toObject()).not.toHaveProperty("bestPractices");
    });
});
