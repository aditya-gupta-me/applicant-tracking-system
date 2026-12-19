import type OpenAI from "openai";
import { z } from "zod";
import { normalizeSkillName } from "@repo/schema";

export const skillNameArgsSchema = z.object({
    skillName: z.array(z.string()),
});

export type SkillNameArgs = z.infer<typeof skillNameArgsSchema>;

export const tools: OpenAI.Chat.Completions.ChatCompletionTool[] = [
    {
        type: "function",
        function: {
            name: "normalize_skills_name",
            description:
                "Normalizes an array of raw skill names extracted from the resume by mapping each to its predefined canonical skill name.",
            parameters: {
                type: "object",
                properties: {
                    skillName: {
                        type: "array",
                        items: {
                            type: "string",
                        },
                        description: "Array of raw skill names extracted from the resume",
                    },
                },
                required: ["skillName"],
                additionalProperties: false,
            },
            strict: true,
        },
    },
];

type ToolHandler = (rawArgs: unknown) => string;

const toolHandlers: Record<string, ToolHandler> = {
    normalize_skills_name: (rawArgs) => {
        const parsed = skillNameArgsSchema.safeParse(rawArgs);
        if (!parsed.success) {
            return JSON.stringify({
                error: "Invalid arguments: expected { skillName: string[] }",
            });
        }

        const normalizedSkills = parsed.data.skillName.map((raw) => ({
            raw,
            normalized: normalizeSkillName(raw),
        }));

        return JSON.stringify({ normalizedSkills });
    },
};

/**
 * Parses and executes a model requested function tool call, returning a JSON
 * string suitable for a Chat Completions `role: "tool"` message.
 */
export function executeToolCall(name: string, rawArguments: string): string {
    const handler = toolHandlers[name];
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
