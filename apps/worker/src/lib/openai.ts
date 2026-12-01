import OpenAI from "openai";
import dotenv from "dotenv";
import { fileURLToPath } from "node:url";

dotenv.config({ path: fileURLToPath(new URL("../../.env", import.meta.url)) });

const configuredBaseURL = process.env.OPENAI_BASE_URL.replace(/\/+$/, "");
const baseURL = configuredBaseURL.endsWith("/v1")
    ? configuredBaseURL
    : `${configuredBaseURL}/v1`;

export const localAI = new OpenAI({
    baseURL,
    apiKey: process.env.OPENAI_API_KEY
});