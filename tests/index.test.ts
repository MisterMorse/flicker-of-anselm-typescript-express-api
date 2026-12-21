import http from "http";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { connectToDB } = vi.hoisted(() => ({
    connectToDB: vi.fn<() => Promise<void>>(),
}));

// Keep my real .env file and database out of the tests.
vi.mock("dotenv/config", () => ({}));
vi.mock("../src/config/db.js", () => ({ connectToDB }));
vi.mock("../src/app.js", () => ({ default: { set: () => {} } }));

// index.ts does its work on import, so each test imports a fresh copy.
const start = () => import("../src/index.js");

// Lighthouse results can't be saved until the database is ready.
describe("server startup", () => {
    const server = { on: vi.fn(), listen: vi.fn() };

    beforeEach(() => {
        vi.resetModules();
        connectToDB.mockReset().mockResolvedValue(undefined);
        server.listen.mockReset();
        vi.spyOn(http, "createServer").mockReturnValue(server as never);
        vi.stubEnv("PORT", "4000");
    });

    afterEach(() => {
        vi.unstubAllEnvs();
    });

    it("does not listen until the database is connected", async () => {
        let finishConnecting!: () => void;
        connectToDB.mockReturnValue(
            new Promise((resolve) => {
                finishConnecting = resolve;
            }),
        );

        const started = start();
        await vi.waitFor(() => expect(connectToDB).toHaveBeenCalledOnce());
        expect(server.listen).not.toHaveBeenCalled();

        finishConnecting();
        await started;
        expect(server.listen).toHaveBeenCalledWith(4000);
    });

    it("never listens when connecting fails", async () => {
        connectToDB.mockRejectedValue(new Error("no database"));

        await expect(start()).rejects.toThrow("no database");

        expect(server.listen).not.toHaveBeenCalled();
    });
});
