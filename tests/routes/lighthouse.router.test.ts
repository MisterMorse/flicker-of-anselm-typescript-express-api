import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

import app from "../../src/app.js";
import { LighthouseModel } from "../../src/models/lighthouse.model.js";

const validResult = {
    metric: "lighthouse",
    application: "codelahaina.dev",
    version: 1,
    performance: 92,
    accessibility: 88,
    best_practices: 100,
    seo: 92,
};

describe("POST /lighthouse", () => {
    beforeEach(() => {
        vi.spyOn(console, "log").mockImplementation(() => {});
        // The handler logs failed writes; keep test output clean.
        vi.spyOn(console, "error").mockImplementation(() => {});

        // Replace the database write with real schema validation and no
        // database: build the document, validate it, and return it as saved.
        vi.spyOn(LighthouseModel, "create").mockImplementation((async (
            doc: unknown,
        ) => {
            const document = new LighthouseModel(doc);
            await document.validate();
            return document;
        }) as never);
    });

    it("responds 201 with the saved document", async () => {
        const res = await request(app).post("/lighthouse").send(validResult);

        expect(res.status).toBe(201);
        expect(res.body).toMatchObject(validResult);
        expect(res.body._id).toEqual(expect.any(String));
    });

    it("accepts a trailing slash", async () => {
        const res = await request(app).post("/lighthouse/").send(validResult);

        expect(res.status).toBe(201);
    });

    it("passes the parsed body to the model", async () => {
        await request(app).post("/lighthouse").send(validResult);

        expect(LighthouseModel.create).toHaveBeenCalledWith(validResult);
    });

    it("responds 400 with the validation error when metric is missing", async () => {
        const { metric: _omit, ...withoutMetric } = validResult;

        const res = await request(app).post("/lighthouse").send(withoutMetric);

        expect(res.status).toBe(400);
        expect(res.body.message).toBe("Invalid Lighthouse result.");
        expect(res.body.error.errors.metric.kind).toBe("required");
    });

    it("responds 400 with the validation error when application is missing", async () => {
        const { application: _omit, ...withoutApplication } = validResult;

        const res = await request(app)
            .post("/lighthouse")
            .send(withoutApplication);

        expect(res.status).toBe(400);
        expect(res.body.message).toBe("Invalid Lighthouse result.");
        expect(res.body.error.errors.application.kind).toBe("required");
    });

    it("responds 400 when the body is not sent as JSON", async () => {
        // Without Content-Type: application/json, express.json() skips the
        // body, so the model receives nothing and metric is missing.
        const res = await request(app)
            .post("/lighthouse")
            .set("Content-Type", "text/plain")
            .send(JSON.stringify(validResult));

        expect(res.status).toBe(400);
        expect(res.body.error.errors.metric.kind).toBe("required");
    });

    it("responds 400 when a score is not a number", async () => {
        const res = await request(app)
            .post("/lighthouse")
            .send({ ...validResult, performance: "fast" });

        expect(res.status).toBe(400);
        expect(res.body.error.errors.performance.kind).toBe("Number");
    });

    it("drops fields that are not in the schema", async () => {
        const res = await request(app)
            .post("/lighthouse")
            .send({
                ...validResult,
                bestPractices: 77,
                targetUrl: "https://example.com",
            });

        expect(res.status).toBe(201);
        expect(res.body).not.toHaveProperty("bestPractices");
        expect(res.body).not.toHaveProperty("targetUrl");
    });

    it("responds 400 to an empty array without calling the model", async () => {
        const res = await request(app).post("/lighthouse").send([]);

        expect(res.status).toBe(400);
        expect(res.body.message).toBe("No Lighthouse results provided.");
        expect(LighthouseModel.create).not.toHaveBeenCalled();
    });

    it("responds 400 when an array item is not an object", async () => {
        // Use the real create(); it rejects the item before any database write.
        vi.mocked(LighthouseModel.create).mockRestore();

        const res = await request(app).post("/lighthouse").send([1]);

        expect(res.status).toBe(400);
        expect(res.body.message).toBe("Invalid Lighthouse result.");
    });

    it("responds 500 when the database write fails, logging the cause but not exposing it", async () => {
        vi.mocked(LighthouseModel.create).mockRejectedValueOnce(
            new Error("connection lost"),
        );

        const res = await request(app).post("/lighthouse").send(validResult);

        expect(res.status).toBe(500);
        expect(res.body).toEqual({
            message: "Error saving Lighthouse result.",
        });
        expect(console.error).toHaveBeenCalledWith(
            expect.stringContaining("connection lost"),
        );
    });

    it("does not log the request", async () => {
        await request(app)
            .post("/lighthouse")
            .set("Authorization", "Bearer secret-token")
            .send(validResult);

        expect(console.log).not.toHaveBeenCalled();
        expect(console.error).not.toHaveBeenCalled();
    });
});

describe("GET /lighthouse", () => {
    beforeEach(() => {
        vi.spyOn(console, "log").mockImplementation(() => {});
        // The handler logs failed reads; keep test output clean.
        vi.spyOn(console, "error").mockImplementation(() => {});

        // Replace the database read with one matching document and no database.
        vi.spyOn(LighthouseModel, "find").mockImplementation((async () => [
            new LighthouseModel(validResult),
        ]) as never);
    });

    it("responds 200 with the matching documents", async () => {
        const res = await request(app)
            .get("/lighthouse")
            .query({ application: "codelahaina.dev" });

        expect(res.status).toBe(200);
        expect(res.body).toHaveLength(1);
        expect(res.body[0]).toMatchObject(validResult);
        expect(res.body[0]._id).toEqual(expect.any(String));
    });

    it("accepts a trailing slash", async () => {
        const res = await request(app)
            .get("/lighthouse/")
            .query({ application: "codelahaina.dev" });

        expect(res.status).toBe(200);
    });

    it("passes only the application to the model", async () => {
        await request(app)
            .get("/lighthouse")
            .query({ application: "codelahaina.dev", metric: "lighthouse" });

        expect(LighthouseModel.find).toHaveBeenCalledWith({
            application: "codelahaina.dev",
        });
    });

    it("responds 200 with an empty array when nothing matches", async () => {
        vi.mocked(LighthouseModel.find).mockResolvedValueOnce([]);

        const res = await request(app)
            .get("/lighthouse")
            .query({ application: "unknown.dev" });

        expect(res.status).toBe(200);
        expect(res.body).toEqual([]);
    });

    it.each([
        ["is missing", ""],
        ["is empty", "?application="],
        ["is repeated", "?application=a.dev&application=b.dev"],
        ["is a query operator", "?application[$ne]=x"],
    ])(
        "responds 400 without calling the model when application %s",
        async (_case, query) => {
            const res = await request(app).get(`/lighthouse${query}`);

            expect(res.status).toBe(400);
            expect(res.body).toEqual({ message: "No application provided." });
            expect(LighthouseModel.find).not.toHaveBeenCalled();
        },
    );

    it("responds 500 when the database read fails, logging the cause but not exposing it", async () => {
        vi.mocked(LighthouseModel.find).mockRejectedValueOnce(
            new Error("connection lost"),
        );

        const res = await request(app)
            .get("/lighthouse")
            .query({ application: "codelahaina.dev" });

        expect(res.status).toBe(500);
        expect(res.body).toEqual({
            message: "Error finding Lighthouse results.",
        });
        expect(console.error).toHaveBeenCalledWith(
            expect.stringContaining("connection lost"),
        );
    });

    it("does not log the request", async () => {
        await request(app)
            .get("/lighthouse")
            .query({ application: "codelahaina.dev" })
            .set("Authorization", "Bearer secret-token");

        expect(console.log).not.toHaveBeenCalled();
        expect(console.error).not.toHaveBeenCalled();
    });
});
