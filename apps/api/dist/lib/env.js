import { z } from "zod";
import dotenv from "dotenv";
dotenv.config();
const EnvSchema = z.object({
    PORT: z.coerce.number().default(4000),
    MONGODB_URI: z.string().min(1),
    STORAGE_DIR: z.string().default("storage"),
    PUBLIC_BASE_URL: z.string().url().default("http://localhost:4000"),
    OPENAI_API_KEY: z.string().optional(),
    OPENAI_MODEL: z.string().default("gpt-4.1-mini"),
    GOOGLE_APPLICATION_CREDENTIALS: z.string().optional(),
    GOOGLE_TTS_CREDENTIALS_JSON: z.string().optional(),
    GOOGLE_CLIENT_ID: z.string().optional(),
    GOOGLE_CLIENT_SECRET: z.string().optional()
});
const parsed = EnvSchema.safeParse(process.env);
if (!parsed.success) {
    const missingMongo = parsed.error.issues.some((i) => i.path.join(".") === "MONGODB_URI");
    if (missingMongo) {
        throw new Error([
            "Missing MONGODB_URI for the API.",
            "",
            "Fix:",
            "- Copy apps/api/.env.example → apps/api/.env",
            "- Set MONGODB_URI in apps/api/.env (example below)",
            "",
            "Local MongoDB:",
            "MONGODB_URI=mongodb://127.0.0.1:27017/story_video",
            "",
            "MongoDB Atlas:",
            "MONGODB_URI=mongodb+srv://<user>:<pass>@<cluster>/<db>?retryWrites=true&w=majority"
        ].join("\n"));
    }
    throw parsed.error;
}
export const env = parsed.data;
