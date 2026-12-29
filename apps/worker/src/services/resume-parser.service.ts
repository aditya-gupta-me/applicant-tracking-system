// Load extraction and resume records.
// Download resume using storageKey.
// Extract text from PDF/DOCX.
// Send extracted text to your LLM.
// Validate the LLM response using Zod.
// Save extracted text and structured data.
// Create application.score.requested outbox event.

import {
    normalizeJobTitle,
    normalizeSkillName,
    type CandidateInput,
    type MessageEventInput,
} from '../../../../packages/schema/src/index';
import { prisma } from '../../../api/src/lib/prisma';
import { downloadFile } from '../infrastructure/storage';
import { PDFParse } from 'pdf-parse';
import { resumeInformationExtractor } from './resume-information-extractor';
import { NonRetryableError } from '../errors/worker.errors';
import fs from "fs/promises";

function parseIsoDateOrThrow(value: string, fieldName: string): Date {
    const normalized = value.includes("T") ? value : `${value}T00:00:00.000Z`;
    const date = new Date(normalized);
    if (Number.isNaN(date.getTime())) {
        throw new NonRetryableError(
            "INVALID_DATE_VALUE",
            `Invalid date value "${value}" for ${fieldName}.`
        );
    }
    return date;
}

function parseOptionalIsoDate(value: string | null, fieldName: string): Date | null {
    if (!value) return null;
    return parseIsoDateOrThrow(value, fieldName);
}

function deduplicateSocials(socials: CandidateInput["candidateContact"]["socials"]) {
    if (!socials || socials.length === 0) return [];
    const seen = new Set<string>();
    return socials.filter((item) => {
        const key = item.platform.trim().toLowerCase();
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
    }).map((item) => ({
        platform: item.platform.trim(),
        url: item.url.trim(),
    }));
}

function deduplicateCandidateSkills(skills: CandidateInput["candidateSkills"]["skills"]) {
    const seen = new Set<string>();
    return skills.reduce<Array<{
        skillName: string;
        proficiencyLevel: CandidateInput["candidateSkills"]["skills"][number]["proficiencyLevel"];
        yearOfExperience: number | null;
        isPrimary: boolean;
    }>>((acc, item) => {
        const normalized = normalizeSkillName(item.skillName);
        if (!normalized || seen.has(normalized)) return acc;
        seen.add(normalized);
        acc.push({
            skillName: normalized,
            proficiencyLevel: item.proficiencyLevel,
            yearOfExperience: item.yearOfExperience,
            isPrimary: item.isPrimary ?? false,
        });
        return acc;
    }, []);
}

async function parseResume(message: MessageEventInput) {
    const { applicationId, resumeId, extractionId } = message.payload;
    let parser: PDFParse | null = null;

    try {
        // to select the storage key
        const result = await prisma.applicationResume.findFirst({
            where: {
                id: resumeId
            },
            select: {
                storageKey: true
            }
        });

        if (!result?.storageKey) {
            throw new NonRetryableError("RESUME_NOT_FOUND", `Storage key not found for resume ${resumeId}.`);
        }

        let buffer: Buffer;
        try {
            buffer = await downloadFile(result.storageKey);
        } catch (error) {
            if ((error as NodeJS.ErrnoException)?.code === "ENOENT") {
                throw new NonRetryableError(
                    "RESUME_FILE_MISSING",
                    `Resume file not found at storage key: ${result.storageKey}`,
                    { cause: error }
                );
            }
            throw error;
        }

        let textResult;
        let infoResult;
        try {
            parser = new PDFParse({ data: buffer });

            // Extract clean text (with inline hyperlinks where available, no page joiner noise)
            textResult = await parser.getText({
                parseHyperlinks: true,
                pageJoiner: ""
            });

            // Also extract all PDF link annotations so URLs behind icons/labels are preserved
            infoResult = await parser.getInfo({ parsePageInfo: true });
        } catch (error) {
            throw new NonRetryableError(
                "PDF_PARSE_FAILED",
                `Failed to parse PDF for resume ${resumeId}: ${(error as Error).message}`,
                { cause: error }
            );
        }

        const seenLinks = new Set<string>();
        const links = infoResult.pages
            .flatMap((page) => page.links)
            .filter((link) => {
                const key = `${link.text}::${link.url}`;
                if (seenLinks.has(key)) return false;
                seenLinks.add(key);
                return true;
            });

        const extractedInput = {
            text: textResult.text.trim(),
            links
        };

        console.log('Extracted PDF pages:', textResult.total, '| Links found:', links.length);

        await prisma.resumeExtraction.update({
            where: {
                id: extractionId
            },
            data: {
                extractedText: extractedInput.text
            }
        });

        if (process.env.NODE_ENV !== "production") {
            await fs.writeFile('text.txt', JSON.stringify(extractedInput, null, 2));
        }

        // Send clean text + hyperlinks to LLM
        const llmResponse = await resumeInformationExtractor(extractedInput);

        const jsonString = JSON.stringify(llmResponse, null, 2);

        if (process.env.NODE_ENV !== "production") {
            await fs.writeFile('user.json', jsonString);
        }

        const application = await prisma.application.findUnique({
            where: {
                id: applicationId
            },
            select: {
                id: true,
                candidateId: true,
                candidate: {
                    select: {
                        id: true,
                        currentCity: true
                    }
                }
            }
        });

        if (!application) {
            throw new NonRetryableError(
                "APPLICATION_NOT_FOUND",
                `Application ${applicationId} not found for resume ${resumeId}.`
            );
        }

        const candidateId = application.candidateId;
        const extractedCity = llmResponse.candidateContact.currentCity?.trim();
        const experiencesData = llmResponse.candidateWorkExperience.map((item) => ({
            organizationName: item.organizationName,
            location: item.organizationLocation,
            title: normalizeJobTitle(item.jobTitle) || item.jobTitle.trim(),
            description: item.jobDescription,
            startDate: parseIsoDateOrThrow(item.startDate, "candidateWorkExperience.startDate"),
            endDate: parseOptionalIsoDate(item.endDate, "candidateWorkExperience.endDate"),
            candidateId
        }));
        const projectsData = llmResponse.candidateProject.map((item) => ({
            title: item.projectTitle,
            description: item.projectDescription,
            technologiesUsed: item.technologiesUsed.join(", "),
            startDate: parseOptionalIsoDate(item.startDate, "candidateProject.startDate"),
            endDate: parseOptionalIsoDate(item.endDate, "candidateProject.endDate"),
            gitHubUrl: item.githubUrl,
            deployedUrl: item.deployedUrl,
            otherUrls: item.otherUrls ?? [],
            candidateId
        }));
        const educationData = llmResponse.candidateEducation.map((item) => ({
            institutionName: item.institutionName,
            address: item.institutionLocation,
            programmeName: item.programmeName,
            major: item.major,
            minor: item.minor,
            gpa: item.gpa,
            startDate: parseOptionalIsoDate(item.startDate, "candidateEducation.startDate"),
            endDate: parseOptionalIsoDate(item.endDate, "candidateEducation.endDate"),
            relevantCoursework: item.relevantCoursework,
            awardsAndAchievement: item.awardsAndAchievement ?? [],
            candidateId
        }));
        const skillsData = deduplicateCandidateSkills(llmResponse.candidateSkills.skills).map((item) => ({
            skillName: item.skillName,
            proficiencyLevel: item.proficiencyLevel,
            yearOfExperience: item.yearOfExperience,
            isPrimary: item.isPrimary,
            candidateId
        }));
        const socialsData = deduplicateSocials(llmResponse.candidateContact.socials).map((item) => ({
            platform: item.platform,
            url: item.url,
            candidateId
        }));

        await prisma.$transaction(async (tx) => {
            if (!application.candidate.currentCity.trim() && extractedCity) {
                await tx.candidate.update({
                    where: { id: candidateId },
                    data: { currentCity: extractedCity }
                });
            }

            await Promise.all([
                tx.candidateExperience.deleteMany({ where: { candidateId } }),
                tx.candidateProject.deleteMany({ where: { candidateId } }),
                tx.candidateEducation.deleteMany({ where: { candidateId } }),
                tx.candidateSkill.deleteMany({ where: { candidateId } }),
                tx.candidateSocial.deleteMany({ where: { candidateId } }),
            ]);

            if (experiencesData.length > 0) {
                await tx.candidateExperience.createMany({ data: experiencesData });
            }

            if (projectsData.length > 0) {
                await tx.candidateProject.createMany({ data: projectsData });
            }

            if (educationData.length > 0) {
                await tx.candidateEducation.createMany({ data: educationData });
            }

            if (skillsData.length > 0) {
                await tx.candidateSkill.createMany({
                    data: skillsData,
                    skipDuplicates: true
                });
            }

            if (socialsData.length > 0) {
                await tx.candidateSocial.createMany({
                    data: socialsData,
                    skipDuplicates: true
                });
            }

            await tx.resumeExtraction.update({
                where: {
                    id: extractionId
                },
                data: {
                    status: "SUCCEEDED",
                    extractedText: extractedInput.text,
                    structuredData: llmResponse,
                    llmProvider: "lm-studio",
                    llmModel: process.env.OPENAI_MODEL ?? null,
                    completedAt: new Date(),
                    errorCode: null,
                    errorMessage: null
                }
            });

            await tx.outboxEvent.create({
                data: {
                    eventType: "application.score.requested",
                    aggregateType: "Application",
                    aggregateId: applicationId,
                    payload: {
                        applicationId,
                        candidateId,
                        resumeId,
                        extractionId
                    }
                }
            });
        });

        console.log('Resume extraction and persistence completed for extraction:', extractionId);
    } catch (error) {
        console.error("ERROR: ", error);
        throw error;
    } finally {
        await parser?.destroy();
    }
}

export { parseResume };