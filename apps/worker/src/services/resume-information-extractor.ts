import { localAI } from "../lib/openai";
import { zodResponseFormat } from "openai/helpers/zod";
import {
    candidateSchema,
    normalizeJobTitle,
    normalizeSkillName,
    type CandidateInput
} from "@repo/schema";
import OpenAI from "openai";
import { NonRetryableError, TransientError } from "../errors/worker.errors";
import { executeToolCall, tools as skillTools } from "../../tools/normalizeSkillsName";
import { executeJobTitleToolCall, jobTitleTools } from "../../tools/normalizeJobTitles";

const allTools: OpenAI.Chat.Completions.ChatCompletionTool[] = [
    ...skillTools,
    ...jobTitleTools,
];

function runToolCall(name: string, rawArguments: string): string {
    if (name === "normalize_job_titles") {
        return executeJobTitleToolCall(name, rawArguments);
    }
    return executeToolCall(name, rawArguments);
}

export interface ExtractedResumeInput {
    text: string;
    links: Array<{ text: string; url: string }>;
}

/**
 * Removes heavy JSON Schema regex patterns/formats (such as Zod v4's leap-year
 * date and RFC email regexes) so local inference engines (LM Studio / llama.cpp)
 * do not stall during GBNF grammar compilation, while keeping the exact strict
 * object/array/enum/nullable structure. Full Zod validation still runs afterward.
 */
function stripRegexConstraints(node: unknown): void {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) {
        for (const item of node) stripRegexConstraints(item);
        return;
    }
    const record = node as Record<string, unknown>;
    if (record.type === "string") {
        delete record.pattern;
        delete record.format;
    }
    for (const value of Object.values(record)) {
        stripRegexConstraints(value);
    }
}

function normalizeIsoDate(value: string | null): string | null {
    if (!value) return value;
    const trimmed = value.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
    if (/^\d{4}-\d{2}$/.test(trimmed)) return `${trimmed}-01`;
    if (/^\d{4}$/.test(trimmed)) return `${trimmed}-01-01`;
    return trimmed;
}

function normalizeCandidateDates(raw: Record<string, any>): void {
    if (Array.isArray(raw.candidateWorkExperience)) {
        for (const exp of raw.candidateWorkExperience) {
            if (typeof exp.startDate === "string") exp.startDate = normalizeIsoDate(exp.startDate);
            if (typeof exp.endDate === "string") exp.endDate = normalizeIsoDate(exp.endDate);
        }
    }
    if (Array.isArray(raw.candidateProject)) {
        for (const proj of raw.candidateProject) {
            if (typeof proj.startDate === "string") proj.startDate = normalizeIsoDate(proj.startDate);
            if (typeof proj.endDate === "string") proj.endDate = normalizeIsoDate(proj.endDate);
        }
    }
    if (Array.isArray(raw.candidateEducation)) {
        for (const edu of raw.candidateEducation) {
            if (typeof edu.startDate === "string") edu.startDate = normalizeIsoDate(edu.startDate);
            if (typeof edu.endDate === "string") edu.endDate = normalizeIsoDate(edu.endDate);
        }
    }
}

const MAX_TOOL_ROUNDS = 5;

function deduplicateSkills(raw: Record<string, any>): void {
    const skills = raw?.candidateSkills?.skills;
    if (!Array.isArray(skills)) return;
    const seen = new Set<string>();
    raw.candidateSkills.skills = skills.filter((item) => {
        if (typeof item?.skillName !== "string") return false;
        const normalized = normalizeSkillName(item.skillName);
        if (!normalized || seen.has(normalized)) return false;
        item.skillName = normalized;
        seen.add(normalized);
        return true;
    });
}

function normalizeCandidateJobTitles(raw: Record<string, any>): void {
    if (!Array.isArray(raw.candidateWorkExperience)) return;
    for (const exp of raw.candidateWorkExperience) {
        if (typeof exp?.jobTitle === "string") {
            const normalized = normalizeJobTitle(exp.jobTitle);
            if (normalized) {
                exp.jobTitle = normalized;
            }
        }
    }
}

/**
 * Executes a single Chat Completions request and maps OpenAI SDK errors into
 * worker transient/non-retryable error types.
 */
async function requestCompletion(
    model: string,
    messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[],
    jsonSchema: OpenAI.ResponseFormatJSONSchema["json_schema"],
    includeTools: boolean
): Promise<OpenAI.Chat.Completions.ChatCompletion> {
    try {
        return await localAI.chat.completions.create({
            model,
            ...(includeTools ? { tools: allTools } : {}),
            temperature: 0,
            messages,
            response_format: {
                type: "json_schema",
                json_schema: jsonSchema,
            },
        });
    } catch (error) {
        if (
            error instanceof OpenAI.APIConnectionError ||
            error instanceof OpenAI.APIConnectionTimeoutError ||
            error instanceof OpenAI.RateLimitError ||
            error instanceof OpenAI.InternalServerError
        ) {
            throw new TransientError("LLM_UNAVAILABLE", error.message, { cause: error });
        }

        throw new NonRetryableError("LLM_REQUEST_REJECTED", (error as Error).message, { cause: error });
    }
}

async function resumeInformationExtractor(data: ExtractedResumeInput): Promise<CandidateInput> {
    const model = process.env.OPENAI_MODEL;
    if (!model) {
        throw new Error("Set OPENAI_MODEL to the model identifier loaded in LM Studio.");
    }

    const formattedLinks = data.links.length > 0
        ? `\n\nExtracted PDF Hyperlinks (link label -> target URL):\n${data.links.map((l) => `- "${l.text}" -> ${l.url}`).join("\n")}`
        : "";

    const userContent = `Resume Text:\n${data.text}${formattedLinks}`;

    const responseFormat = zodResponseFormat(candidateSchema, "candidate_response");
    stripRegexConstraints(responseFormat.json_schema.schema);

    const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
        {
            role: "system",
            content: `You are a precise resume parser. You will receive plain text extracted from a candidate's resume PDF along with any hyperlink annotations found in the PDF.

Your task:
Extract the candidate's information accurately into the required JSON schema.

Rules:
1. Only extract information explicitly present in the resume text or extracted hyperlinks. Do not infer, guess, or fabricate any missing values.
2. If a nullable field is not present in the resume, return null. For required array fields with no items, return [].
3. Candidate Contact:
   - "email" must be a valid email address only (never a website domain or handle).
   - "contactNumber" and "professionalSummary" must be null if not explicitly present.
   - "socials" should include all social, portfolio, and coding profile links (e.g. LinkedIn, GitHub, Portfolio/Personal Website, LeetCode, Codeforces, HackerRank, GeeksforGeeks, CodeChef) using the real URLs from the Extracted PDF Hyperlinks section. Set "platform" to the platform name and "url" to the full https:// URL. Ignore "mailto:" links in socials.
4. Work Experience:
   - Return each role as a separate item.
   - Separate the role title from the employment type when combined (e.g., "Backend Engineer | Intern" -> jobTitle: "Backend Engineer", jobType: "INTERNSHIP").
   - Before producing the final JSON output, call the \`normalize_job_titles\` tool once with the list of all extracted raw job titles (\`jobTitles\`) and use the returned \`normalized\` names for \`candidateWorkExperience[].jobTitle\`.
   - "jobType" must be one of: FULL_TIME, INTERNSHIP, CONTRACT, PART_TIME, TEMPORARY, or null if unclear.
   - Use the exact location written for that role (e.g. "Remote"); never copy a location from Education.
   - Include every bullet point under the role in "jobDescription".
5. Projects:
   - Populate "githubUrl", "deployedUrl", and "otherUrls" ONLY with valid full URLs (https://...) matched from Extracted PDF Hyperlinks. Never put plain labels like "GitHub" or "Live Demo" in URL fields; use null if no URL is available.
   - Combine ALL description/achievement bullet points for a project into "projectDescription" (do not omit later bullets).
   - Copy ALL technologies listed in "Tech Used" verbatim (including hosting/platform tools like Render.com) into "technologiesUsed" without adding extra characters.
   - If a project only states a single date (e.g. "May 2026"), map it to "endDate" (as "2026-05-01") and set "startDate" to null.
6. Education:
   - "gpa" must be a number (e.g. 8.71), not a string.
   - Only attach awards/achievements to an education entry if they specifically belong to that degree; otherwise leave "awardsAndAchievement" as [].
7. Dates:
   - Always use ISO 8601 format YYYY-MM-DD for every date (both startDate and endDate).
   - When only a month and year are given (e.g. "July 2024", "Mar 2026"), ALWAYS use the first day of that month (e.g. "2024-07-01", "2026-03-01").
   - If an experience or education is ongoing ("Present" / "Current"), set "endDate" to null.
8. Skills:
   - List every technical and non-technical skill mentioned in Technical Skills, work experience, and project "Tech Used" lists without duplicates.
   - Before producing the final JSON output, call the \`normalize_skills_name\` tool once with the list of all extracted raw skill names (\`skillName\`) and use the returned \`normalized\` names for \`candidateSkills.skills[].skillName\`.
   - Do not include competitive programming websites (LeetCode, Codeforces, HackerRank, GeeksforGeeks, CodeChef) as skills; put those in "socials".
   - Set "proficiencyLevel", "yearOfExperience", and "isPrimary" to null unless explicitly stated in the resume.`
        },
        {
            role: "user",
            content: userContent
        }
    ];

    let content: string | null = null;
    for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
        // Disable tools after MAX_TOOL_ROUNDS so the final turn produces structured JSON.
        const includeTools = round < MAX_TOOL_ROUNDS;
        const response = await requestCompletion(
            model,
            messages,
            responseFormat.json_schema,
            includeTools
        );

        const message = response.choices[0]?.message;
        if (message?.refusal) {
            throw new NonRetryableError("LLM_REFUSAL", message.refusal);
        }

        if (includeTools && message?.tool_calls && message.tool_calls.length > 0) {
            messages.push({
                role: "assistant",
                content: message.content ?? null,
                tool_calls: message.tool_calls,
            });

            for (const toolCall of message.tool_calls) {
                const toolResult = toolCall.type === "function"
                    ? runToolCall(toolCall.function.name, toolCall.function.arguments)
                    : JSON.stringify({ error: `Unsupported tool call type: ${toolCall.type}` });

                messages.push({
                    role: "tool",
                    tool_call_id: toolCall.id,
                    content: toolResult,
                });
            }
            continue;
        }

        content = message?.content ?? null;
        break;
    }

    if (!content) {
        throw new TransientError("LLM_EMPTY_RESPONSE", "LLM returned an empty response.");
    }

    let parsedJson: Record<string, unknown>;
    try {
        parsedJson = JSON.parse(content);
    } catch(error) {
        throw new NonRetryableError("LLM_INVALID_JSON", "LLM output was not valid JSON.", { cause: error });
    }

    normalizeCandidateDates(parsedJson);
    normalizeCandidateJobTitles(parsedJson);
    deduplicateSkills(parsedJson);

    const validation = candidateSchema.safeParse(parsedJson);

    if(!validation.success) {
        const formattedIssues = validation.error.issues
        .map((i) => `${i.path.join(".") || "<root>"}: ${i.message}`)
        .join("; ");

        throw new NonRetryableError(
            "LLM_ZOD_VALIDATION_FAILED",
            `Schema validation failed: ${formattedIssues}`,
            { cause: validation.error }
        );
    }

    return validation.data;
}

export { resumeInformationExtractor };