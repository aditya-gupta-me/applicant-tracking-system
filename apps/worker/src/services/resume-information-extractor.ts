import { localAI } from "../lib/openai";
import { zodResponseFormat } from "openai/helpers/zod";
import { candidateSchema, type CandidateInput } from "@repo/schema";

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

function deduplicateSkills(raw: Record<string, any>): void {
    const skills = raw?.candidateSkills?.skills;
    if (!Array.isArray(skills)) return;
    const seen = new Set<string>();
    raw.candidateSkills.skills = skills.filter((item) => {
        const key = typeof item?.skillName === "string" ? item.skillName.trim().toLowerCase() : "";
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
    });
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

    const response = await localAI.chat.completions.create({
        model,
        temperature: 0,
        messages: [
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
   - Do not include competitive programming websites (LeetCode, Codeforces, HackerRank, GeeksforGeeks, CodeChef) as skills; put those in "socials".
   - Set "proficiencyLevel", "yearOfExperience", and "isPrimary" to null unless explicitly stated in the resume.`
            },
            {
                role: "user",
                content: userContent
            }
        ],
        response_format: {
            type: "json_schema",
            json_schema: responseFormat.json_schema
        }
    });

    const content = response.choices[0]?.message?.content;
    if (!content) {
        throw new Error(
            response.choices[0]?.message?.refusal
                ?? "LLM did not return a valid structured candidate response."
        );
    }

    const parsedJson = JSON.parse(content);
    normalizeCandidateDates(parsedJson);
    deduplicateSkills(parsedJson);

    return candidateSchema.parse(parsedJson);
}

export { resumeInformationExtractor };