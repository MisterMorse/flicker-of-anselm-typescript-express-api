import mongoose from "mongoose";

export const connectToDB = async (): Promise<void> => {
    try {
        const connectionString = process.env.MONGODB_URI;
        if (!connectionString) {
            throw new Error("MONGODB_URI is missing.");
        }

        const connection = await mongoose.connect(connectionString);
        // Here I am logging only the host; the full URI contains the database password.
        console.log(`Connected to DB: ${connection.connection.host}`);
    } catch (error) {
        console.error(`Database connection error: ${error}`);
        process.exit(1);
    }
};
