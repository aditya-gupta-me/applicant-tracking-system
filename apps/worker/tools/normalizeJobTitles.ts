import type OpenAI from "openai";
import { z } from "zod";
import { normalizeJobTitle } from "@repo/schema";

export const jobTitleArgsSchema = z.object({
    jobTitles: z.array(z.string()),
});

export type JobTitleArgs = z.infer<typeof jobTitleArgsSchema>;

export const jobTitleTools: OpenAI.Chat.Completions.ChatCompletionTool[] = [
    {
        type: "function",
        function: {
            name: "normalize_job_titles",
            description:
                "Normalizes an array of raw job titles extracted from the resume by expanding abbreviations (e.g., SDE, SE, SWE, FSD, FE, BE) to canonical job titles.",
            parameters: {
                type: "object",
                properties: {
                    jobTitles: {
                        type: "array",
                        items: {
                            type: "string",
                        },
                        description: "Array of raw job titles extracted from the resume",
                    },
                },
                required: ["jobTitles"],
                additionalProperties: false,
            },
            strict: true,
        },
    },
];

type ToolHandler = (rawArgs: unknown) => string;

export const jobTitleToolHandlers: Record<string, ToolHandler> = {
    normalize_job_titles: (rawArgs) => {
        const parsed = jobTitleArgsSchema.safeParse(rawArgs);
        if (!parsed.success) {
            return JSON.stringify({
                error: "Invalid arguments: expected { jobTitles: string[] }",
            });
        }

        const normalizedJobTitles = parsed.data.jobTitles.map((raw) => ({
            raw,
            normalized: normalizeJobTitle(raw),
        }));

        return JSON.stringify({ normalizedJobTitles });
    },
};

export function executeJobTitleToolCall(name: string, rawArguments: string): string {
    const handler = jobTitleToolHandlers[name];
    if (!handler) {
        return JSON.stringify({ error: `Unknown tool: ${name}` });
    }

    let parsedJson: unknown;
    try {
        parsedJson = JSON.parse(rawArguments);
    } catch {
        return JSON.stringify({ error: "Tool arguments must be valid JSON." });
    }

    return handler(parsedJson);
}
