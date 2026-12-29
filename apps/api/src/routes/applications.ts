import express, { Request, Response, Router } from 'express';
import fs from 'fs';
import path from 'path';
import { prisma } from '../lib/prisma';
import { protectedRoute } from '../middleware/auth.middleware';
import { z } from 'zod';
import { applicationsStatsSchema, candidateProfileSchema } from '@repo/schema';
import { findUserInOrg } from '../utils/findUserInOrg';
import { ResumeExtractionStatus } from '../generated/prisma/enums';

const applicationsRouter: Router = express.Router();
const uploadDir = path.resolve(__dirname, 'uploads');

type ResumeDisplayStatus = 'Processed' | 'Pending' | 'Failed';

function mapResumeStatus(status: ResumeExtractionStatus | undefined): ResumeDisplayStatus {
    if (status === ResumeExtractionStatus.SUCCEEDED) {
        return 'Processed';
    }
    if (status === ResumeExtractionStatus.FAILED) {
        return 'Failed';
    }
    return 'Pending';
}

function getProfessionalSummary(structuredData: unknown): string | null {
    if (!structuredData || typeof structuredData !== 'object') {
        return null;
    }

    const contact = (structuredData as Record<string, unknown>).candidateContact;
    if (!contact || typeof contact !== 'object') {
        return null;
    }

    const summary = (contact as Record<string, unknown>).professionalSummary;
    return typeof summary === 'string' && summary.trim().length > 0 ? summary : null;
}

function sanitizeFileName(fileName: string): string {
    return fileName.replace(/[\r\n"]/g, '_');
}

applicationsRouter.get('/get-applications', protectedRoute, async (req: Request, res: Response) => {
    console.log(req.method, req.baseUrl + req.path);

    const userId = req.user?.id;

    if (!userId) {
        return res.status(401).json({
            error: 'Unauthorized',
        });
    }

    // zod schema validation
    const query = z.safeParse(applicationsStatsSchema, req.query);

    if (!query.success) {
        return res.status(400).json({
            error: query.error.message,
        });
    }

    try {
        const job = await prisma.job.findUnique({
            where: {
                id: query.data.jobId,
            },
            select: {
                id: true,
                organizationId: true,
            },
        });

        if (!job) {
            return res.status(404).json({
                error: 'Job posting not found.',
            });
        }

        const userExistsInOrg = await findUserInOrg(userId, job.organizationId);

        if (!userExistsInOrg) {
            return res.status(403).json({
                error: 'The action is not allowed.',
            });
        }

        // applications stats
        const result = await prisma.jobApplicationStats.findFirst({
            where: {
                jobId: job.id,
            },
        });

        // find applications with candidate and latest resume extraction status
        const applications = await prisma.application.findMany({
            where: {
                jobId: job.id,
            },
            include: {
                candidate: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        email: true,
                        currentCity: true,
                        createdAt: true,
                    },
                },
                resume: {
                    orderBy: {
                        version: 'desc',
                    },
                    take: 1,
                    select: {
                        uploadedAt: true,
                        extractions: {
                            orderBy: {
                                runNumber: 'desc',
                            },
                            take: 1,
                            select: {
                                status: true,
                            },
                        },
                    },
                },
            },
        });

        const candidatesDetail = applications.map((application) => {
            const latestResume = application.resume[0];
            const latestExtraction = latestResume?.extractions[0];

            return {
                id: application.candidate.id,
                firstName: application.candidate.firstName,
                lastName: application.candidate.lastName,
                email: application.candidate.email,
                currentCity: application.candidate.currentCity,
                createdAt: latestResume?.uploadedAt ?? application.candidate.createdAt,
                resumeStatus: mapResumeStatus(latestExtraction?.status),
            };
        });

        const extractionFailed = candidatesDetail.filter((candidate) => candidate.resumeStatus === 'Failed').length;
        const totalApplications = result?.totalApplications ?? candidatesDetail.length;
        const successful = result?.successfulResumeExtracted ?? candidatesDetail.filter((candidate) => candidate.resumeStatus === 'Processed').length;
        const pendingResumeExtraction = Math.max(0, totalApplications - successful - extractionFailed);

        return res.status(200).json({
            data: {
                totalApplications,
                successful,
                pendingResumeExtraction,
                extractionFailed,
                candidates: candidatesDetail,
            },
        });
    } catch (error) {
        console.error('Error fetching applications:', error);
        return res.status(500).json({
            error: 'Internal server error',
        });
    }
});

applicationsRouter.get('/:jobId/candidates/:candidateId', protectedRoute, async (req: Request, res: Response) => {
    console.log(req.method, req.baseUrl + req.path);

    const userId = req.user?.id;

    if (!userId) {
        return res.status(401).json({
            error: 'Unauthorized',
        });
    }

    const params = z.safeParse(candidateProfileSchema, req.params);

    if (!params.success) {
        return res.status(400).json({
            error: params.error.message,
        });
    }

    try {
        const job = await prisma.job.findUnique({
            where: {
                id: params.data.jobId,
            },
            select: {
                id: true,
                organizationId: true,
            },
        });

        if (!job) {
            return res.status(404).json({
                error: 'Job posting not found.',
            });
        }

        const userExistsInOrg = await findUserInOrg(userId, job.organizationId);

        if (!userExistsInOrg) {
            return res.status(403).json({
                error: 'The action is not allowed.',
            });
        }

        const application = await prisma.application.findUnique({
            where: {
                candidateId_jobId: {
                    candidateId: params.data.candidateId,
                    jobId: job.id,
                },
            },
            select: {
                candidate: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        email: true,
                        contactNumber: true,
                        currentCity: true,
                        candidateSocials: {
                            select: {
                                id: true,
                                platform: true,
                                url: true,
                            },
                        },
                        candidateExperiences: {
                            orderBy: {
                                startDate: 'desc',
                            },
                            select: {
                                id: true,
                                title: true,
                                organizationName: true,
                                location: true,
                                jobType: true,
                                startDate: true,
                                endDate: true,
                                description: true,
                            },
                        },
                        candidateProjects: {
                            orderBy: {
                                startDate: 'desc',
                            },
                            select: {
                                id: true,
                                title: true,
                                description: true,
                                startDate: true,
                                endDate: true,
                                technologiesUsed: true,
                                gitHubUrl: true,
                                deployedUrl: true,
                                otherUrls: true,
                            },
                        },
                        candidateEducation: {
                            orderBy: {
                                endDate: 'desc',
                            },
                            select: {
                                id: true,
                                institutionName: true,
                                address: true,
                                programmeName: true,
                                major: true,
                                minor: true,
                                gpa: true,
                                startDate: true,
                                endDate: true,
                                relevantCoursework: true,
                                awardsAndAchievement: true,
                            },
                        },
                        candidateSkills: {
                            orderBy: [
                                { isPrimary: 'desc' },
                                { skillName: 'asc' },
                            ],
                            select: {
                                id: true,
                                skillName: true,
                                proficiencyLevel: true,
                                yearOfExperience: true,
                                isPrimary: true,
                            },
                        },
                    },
                },
                resume: {
                    orderBy: {
                        version: 'desc',
                    },
                    take: 1,
                    select: {
                        originalFileName: true,
                        extractions: {
                            orderBy: {
                                runNumber: 'desc',
                            },
                            take: 1,
                            select: {
                                status: true,
                                structuredData: true,
                            },
                        },
                    },
                },
            },
        });

        if (!application) {
            return res.status(404).json({
                error: 'Candidate application not found.',
            });
        }

        const latestResume = application.resume[0];
        const latestExtraction = latestResume?.extractions[0];
        const { candidate } = application;

        return res.status(200).json({
            data: {
                id: candidate.id,
                firstName: candidate.firstName,
                lastName: candidate.lastName,
                email: candidate.email,
                contactNumber: candidate.contactNumber,
                currentCity: candidate.currentCity,
                professionalSummary: getProfessionalSummary(latestExtraction?.structuredData),
                candidateSocials: candidate.candidateSocials,
                candidateExperiences: candidate.candidateExperiences,
                candidateProjects: candidate.candidateProjects,
                candidateEducation: candidate.candidateEducation.map((item) => ({
                    ...item,
                    gpa: item.gpa !== null ? Number(item.gpa) : null,
                })),
                candidateSkills: candidate.candidateSkills.map((skill) => ({
                    ...skill,
                    yearOfExperience: skill.yearOfExperience !== null ? Number(skill.yearOfExperience) : null,
                })),
                resume: latestResume
                    ? {
                        originalFileName: latestResume.originalFileName,
                        status: mapResumeStatus(latestExtraction?.status),
                        fileUrl: `/api/applications/${job.id}/candidates/${candidate.id}/resume`,
                    }
                    : null,
            },
        });
    } catch (error) {
        console.error('Error fetching candidate profile:', error);
        return res.status(500).json({
            error: 'Internal server error',
        });
    }
});

applicationsRouter.get('/:jobId/candidates/:candidateId/resume', protectedRoute, async (req: Request, res: Response) => {
    console.log(req.method, req.baseUrl + req.path);

    const userId = req.user?.id;

    if (!userId) {
        return res.status(401).json({
            error: 'Unauthorized',
        });
    }

    const params = z.safeParse(candidateProfileSchema, req.params);

    if (!params.success) {
        return res.status(400).json({
            error: params.error.message,
        });
    }

    try {
        const job = await prisma.job.findUnique({
            where: {
                id: params.data.jobId,
            },
            select: {
                id: true,
                organizationId: true,
            },
        });

        if (!job) {
            return res.status(404).json({
                error: 'Job posting not found.',
            });
        }

        const userExistsInOrg = await findUserInOrg(userId, job.organizationId);

        if (!userExistsInOrg) {
            return res.status(403).json({
                error: 'The action is not allowed.',
            });
        }

        const application = await prisma.application.findUnique({
            where: {
                candidateId_jobId: {
                    candidateId: params.data.candidateId,
                    jobId: job.id,
                },
            },
            select: {
                resume: {
                    orderBy: {
                        version: 'desc',
                    },
                    take: 1,
                    select: {
                        storageKey: true,
                        originalFileName: true,
                        mimeType: true,
                    },
                },
            },
        });

        const latestResume = application?.resume[0];

        if (!application || !latestResume) {
            return res.status(404).json({
                error: 'Resume not found.',
            });
        }

        const safeFileName = path.basename(latestResume.storageKey);
        const filePath = path.resolve(uploadDir, safeFileName);

        if (!filePath.startsWith(uploadDir + path.sep) || !fs.existsSync(filePath)) {
            return res.status(404).json({
                error: 'Resume file not found.',
            });
        }

        res.setHeader('Content-Type', latestResume.mimeType || 'application/pdf');
        res.setHeader('Content-Disposition', `inline; filename="${sanitizeFileName(latestResume.originalFileName)}"`);

        const stream = fs.createReadStream(filePath);
        stream.on('error', (streamError) => {
            console.error('Error streaming resume file:', streamError);
            if (!res.headersSent) {
                res.status(500).json({ error: 'Unable to read resume file.' });
            } else {
                res.end();
            }
        });

        return stream.pipe(res);
    } catch (error) {
        console.error('Error streaming resume:', error);
        return res.status(500).json({
            error: 'Internal server error',
        });
    }
});

export default applicationsRouter;
