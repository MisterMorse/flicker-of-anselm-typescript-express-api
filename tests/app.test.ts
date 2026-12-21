import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

import app from "../src/app.js";
import { LighthouseModel } from "../src/models/lighthouse.model.js";

// How the app's body parsers behave in front of the /lighthouse route.
describe("request body parsing", () => {
    beforeEach(() => {
        vi.spyOn(console, "log").mockImplementation(() => {});
        vi.spyOn(console, "error").mockImplementation(() => {});
        vi.spyOn(LighthouseModel, "create").mockImplementation(
            (async (doc: unknown) => doc) as never,
        );
    });

    it("rejects malformed JSON with 400 before it reaches the model", async () => {
        const res = await request(app)
            .post("/lighthouse")
            .set("Content-Type", "application/json")
            .send('{"metric": ');

        expect(res.status).toBe(400);
        expect(LighthouseModel.create).not.toHaveBeenCalled();
    });

    it("rejects bodies over the 100kb default limit with 413", async () => {
        const res = await request(app)
            .post("/lighthouse")
            .send({
                metric: "x".repeat(101 * 1024),
                application: "codelahaina.dev",
            });

        expect(res.status).toBe(413);
        expect(LighthouseModel.create).not.toHaveBeenCalled();
    });

    it("accepts URL-encoded forms", async () => {
        const res = await request(app)
            .post("/lighthouse")
            .type("form")
            .send({ metric: "lighthouse", application: "codelahaina.dev" });

        expect(res.status).toBe(201);
        expect(LighthouseModel.create).toHaveBeenCalledWith(
            expect.objectContaining({
                metric: "lighthouse",
                application: "codelahaina.dev",
            }),
        );
    });
});
