import mongoose from "mongoose";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { connectToDB } from "../../src/config/db.js";

const URI =
    "mongodb+srv://user:secret-password@cluster0.example.mongodb.net/app";

describe("connectToDB", () => {
    beforeEach(() => {
        vi.spyOn(console, "log").mockImplementation(() => {});
        vi.spyOn(console, "error").mockImplementation(() => {});
        // Stop connectToDB from ending the test process on failure.
        vi.spyOn(process, "exit").mockImplementation(
            (() => undefined) as never,
        );
    });

    afterEach(() => {
        vi.unstubAllEnvs();
    });

    it("connects with MONGODB_URI and logs only the host", async () => {
        vi.stubEnv("MONGODB_URI", URI);
        const connect = vi.spyOn(mongoose, "connect").mockResolvedValue({
            connection: { host: "cluster0.example.mongodb.net" },
        } as never);

        await connectToDB();

        expect(connect).toHaveBeenCalledWith(URI);
        expect(console.log).toHaveBeenCalledWith(
            "Connected to DB: cluster0.example.mongodb.net",
        );
        expect(process.exit).not.toHaveBeenCalled();
    });

    it("never logs the password from the connection string", async () => {
        vi.stubEnv("MONGODB_URI", URI);
        vi.spyOn(mongoose, "connect").mockResolvedValue({
            connection: { host: "cluster0.example.mongodb.net" },
        } as never);

        await connectToDB();

        const logged = vi.mocked(console.log).mock.calls.flat().join(" ");
        expect(logged).not.toContain("secret-password");
    });

    it("exits with code 1 when MONGODB_URI is missing", async () => {
        vi.stubEnv("MONGODB_URI", "");
        const connect = vi.spyOn(mongoose, "connect");

        await connectToDB();

        expect(connect).not.toHaveBeenCalled();
        expect(console.error).toHaveBeenCalledWith(
            expect.stringContaining("MONGODB_URI is missing."),
        );
        expect(process.exit).toHaveBeenCalledWith(1);
    });

    it("exits with code 1 when the connection fails", async () => {
        vi.stubEnv("MONGODB_URI", URI);
        vi.spyOn(mongoose, "connect").mockRejectedValue(
            new Error("authentication failed"),
        );

        await connectToDB();

        expect(console.error).toHaveBeenCalledWith(
            expect.stringContaining("authentication failed"),
        );
        expect(process.exit).toHaveBeenCalledWith(1);
    });
});
