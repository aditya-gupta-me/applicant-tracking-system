import express, { Request, Response, Router } from 'express';
import { prisma } from '../lib/prisma';
import { protectedRoute } from '../middleware/auth.middleware';
import z from 'zod';
import { applyForJobSchema, createJobPostingSchema } from '@repo/schema';
import breakdownName from '../utils/extractName';
import multer from "multer";
import path from 'path';
import fs from 'fs';

const jobPostingRouter: Router = express.Router();

const uploadDir = path.join(__dirname, 'uploads');

if(!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir);
}

const storage = multer.diskStorage({
    destination: (req, res, cb) => {
        cb(null, uploadDir);
    },
    filename(req, file, cb) {
        const uniqueName = `${Date.now()}-${file.originalname}`;
        cb(null, uniqueName);
    },
})

const upload = multer({ 
    storage: storage,
    fileFilter(req, file, cb) {
        if(file.mimetype === 'application/pdf') {
            cb(null, true);
        } else {
            cb(new Error('Only PDF files are allowed.'));
        }
    },
});


async function getOrganizationId(userId: string) {
    const membership = await prisma.organizationMember.findFirst({
        where: {
            userId
        },
        select: {
            orgId: true
        }
    });

    return membership?.orgId;
}

jobPostingRouter.post('/create', protectedRoute, async (req: Request, res: Response) => {
    console.log(req.method, req.baseUrl + req.path);

    const userId = req.user?.id;

    if(!userId) {
        return res.status(411).json({
            error: 'Unauthorized'
        })
    }

    try {
        const organizationId = await getOrganizationId(userId);
        if (!organizationId) {
            return res.status(403).json({
                error: 'You must belong to an organization'
            });
        }

        const body = z.safeParse(createJobPostingSchema, req.body);

        // validation failed
        if(!body.success) {
            return res.status(400).json({
                error: body.error.message
            });
        }
        await prisma.$transaction(async (tx) => {
            const job = await tx.job.create({
                data: {
                    title: body.data.title,
                    description: body.data.description,
                    applyBy: body.data.applyBy,
                    location: body.data.location,
                    startDate: body.data.startDate,
                    type: body.data.type,
                    status: "PUBLISHED",
                    departmentId: body.data.departmentId,
                    organizationId: organizationId,
                    userId: userId
                }
            })
            const jobSkills = body.data.selectedSkill?.map((skill) => ({
                jobId: job.id,
                skillId: skill.id,
                isRequired: skill.isRequired,
                importance: skill.importance,
                minimumYearsExperience: skill.minimumYearsExperience
            }));

            console.log("Came here 1")
            if(!jobSkills) {
                return res.status(200).json({
                    jobId: job.id
                });
            }

            // insert the job-skill
            await tx.jobSkill.createMany({
                data: jobSkills
            })

            console.log('Came here 2')
            return res.status(200).json({
                jobId: job.id
            });
        })
    } catch(error) {
        console.error('ERROR: ', error);
        return res.status(500).json({
            error
        })
    }
})

jobPostingRouter.get(['/get', '/view'], protectedRoute, async (req: Request, res: Response) => {
    console.log(req.method, req.baseUrl + req.path);

    const user = req.user;

    if(!user?.id) {
        return res.status(403).json({
            message: 'Unauthorized'
        })
    }

    try {
        const orgId = await getOrganizationId(user.id)

        if(!orgId) {
            return res.status(403).json({
                message: 'You must belong to an organization'
            });
        }

        const jobs = await prisma.job.findMany({
            where: {
                organizationId: orgId,
            },
            include: {
                department: true,
                jobSkills: {
                    include: {
                        skill: true,
                    },
                },
            },
        })

        return res.status(200).json({
            jobs,
        })

    } catch(error) {
        console.error("ERROR: ", error);
        return res.status(500).json({
            error
        })
    }
})

jobPostingRouter.get('/get/:jobId', protectedRoute, async (req: Request, res: Response) => {
    console.log(req.method, req.baseUrl + req.path);

    const userId = req.user?.id;

    if (!userId) {
        return res.status(403).json({ message: 'Unauthorized' });
    }

    try {
        const organizationId = await getOrganizationId(userId);
        if (!organizationId) {
            return res.status(403).json({ message: 'You must belong to an organization' });
        }

        const job = await prisma.job.findFirst({
            where: {
                id: req.params.jobId,
                organizationId,
            },
            include: {
                department: true,
                jobSkills: {
                    include: {
                        skill: true,
                    },
                },
            },
        });

        if (!job) {
            return res.status(404).json({ message: 'Job posting not found' });
        }

        return res.status(200).json({ job });
    } catch (error) {
        console.error("ERROR: ", error);
        return res.status(500).json({ error });
    }
});


jobPostingRouter.post('/apply', upload.single("resume"), async (req: Request, res: Response) => {
    console.log(req.method, req.baseUrl + req.path);

    if(!req.file) {
        return res.status(400).json({
            error: 'Resume is required'
        });
    }

    const resume = new File(
            [req.file.buffer],
            req.file.originalname,
            { type: req.file.mimetype }
    );

    const body = z.safeParse(applyForJobSchema, {
        ...req.body,
            resume
    });

    if (!body.success) {
        return res.status(400).json({
            error: body.error.message
        });
    }

    try {

        const { firstName, lastName }  = breakdownName(body.data.name);

        console.log('Broken down firstName: ', firstName, ' lastName: ', lastName);

        // transaction (one unit)
        const result = await prisma.$transaction(async (tx) => {
            // create a candidate record
            const candidate = await tx.candidate.create({
                data: {
                    firstName: firstName,
                    lastName: lastName,
                    email: body.data.email,
                    contactNumber: body.data.contactNumber,
                    currentCity: body.data.currentCity || "",
                }
            })

            // create application for the applied job
            const application = await tx.application.create({
                data: {
                    candidateId: candidate.id,
                    jobId: body.data.jobId
                }
            })

            await tx.jobApplicationStats.upsert({
                where: {
                    jobId: body.data.jobId
                },
                create: {
                    jobId: body.data.jobId,
                    totalApplications: 1,
                },
                update: {
                    totalApplications: {
                        increment: 1,
                    }
                }
            });

            const resume = await tx.applicationResume.create({
                data: {
                    applicationId: application.id,
                    storageKey: `${req.file?.filename}`,
                    originalFileName: req.file!.originalname,
                    mimeType: req.file!.mimetype,
                    sizeBytes: req.file!.size,
                    version: 1,
                }
            })

            const extraction = await tx.resumeExtraction.create({
                data: {
                    resumeId: resume.id,
                    runNumber: 1,
                    status: 'PENDING',
                }   
            })

            await tx.outboxEvent.create({
                data: {
                    eventType: "resume.parse.requested",
                    aggregateType: "ApplicationResume",
                    aggregateId: resume.id,
                    payload: {
                        applicationId: application.id,
                        resumeId: resume.id,
                        extractionId: extraction.id
                    },
                },
            })
            return {
                candidateId: candidate.id,
                applicationId: application.id,
                resumeId: resume.id
            };
        })

        // return the application id
        return res.status(200).json({
            result
        });
    } catch (error) {
        console.error("ERROR: ", error);

        return res.status(500).json({
            error
        });
    }
})

export default jobPostingRouter;