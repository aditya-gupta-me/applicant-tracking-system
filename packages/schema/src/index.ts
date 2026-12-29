import { z } from "zod";


enum UserRole {
    Recruiter = "RECRUITER",
    Hiring_Manager = "HIRING_MANAGER"
}

enum JobType {
    FullTime = "FULL_TIME",
    Internship = "INTERNSHIP",
    Contract = "CONTRACT",
    PartTime = "PART_TIME",
    Temporary = "TEMPORARY",
}

enum ProficiencyLevel {
    Beginner = "BEGINNER",
    Intermediate = "INTERMEDIATE",
    Advanced = "ADVANCED",
    Expert = "EXPERT",
}


type SkillOption = {
    id: string;
    name: string;
    categoryName: string;
};

type SelectedSkill = SkillOption & {
    isRequired: boolean;
    importance: number;
    minimumYearsExperience: number;
};

export const jobTypeSchema = z.enum(JobType);
export type JobTypeValue = z.infer<typeof jobTypeSchema>;

export type JobPostingCardData = {
    id: string;
    title: string;
    description: string;
    location: string | null;
    type: JobTypeValue;
    applyBy: string | null;
    departmentName: string;
    skills: Array<{
        id: string;
        name: string;
        isRequired: boolean;
    }>;
};

export const loginSchema = z.object({
    email: z.email("Please enter a valid email address"),
    password: z.string().refine(
        (value) => value.trim().length > 0,
        "Password is required"
    )
});

export const signUpSchema = z.object({
    fullName: z.string().trim().min(1, "Name is required"),
    email: z.email("Please enter a valid email address"),
    password: z.string().min(8, "Password must be at least 8 characters long"),
    confirmPassword: z.string().min(8, "Confirm Password must be at least 8 characters long")
}).refine((data) => data.password === data.confirmPassword, {
    error: "Passwords do not match",
    path: ["confirmPassword"],
})

export const createOrganizationSchema = z.object({
    name: z.string().trim().min(1, "Organization name is required"),
    website: z.url("Invalid URL layout"),
    email: z.email("Please enter a valid email address"),
    image: z.string().optional(),
    establishedDate: z.coerce.date()
    .refine((date) => date <= new Date(), {
        error: "Established date cannot be in the future"
    })
});

export const inviteUserInOrganizationSchema = z.object({
    email: z.email("Please enter a valid email address"),
    role: z.enum(UserRole)
});

export const updateOrganizationSchema = z.object({
    name: z.string().trim().min(1, "Organization name is required"),
    image: z.url().optional(),
    email: z.email("Please enter a valid email address"),
    website: z.url("Invalid URL layout"),
    establishedDate: z.coerce.date()
});

export const createDepartmentSchema = z.object({
    name: z.string().trim().min(1, "Department name is required")
});

export const getDepartmentsSchema = z.object({
    orgId: z.string().min(1, "Organization Id is required")
});

const SelectedSkillSchema: z.ZodType<SelectedSkill> = z.object({
    id: z.string().trim().min(1, "Skill Id is required"),
    name: z.string().trim().min(1, "Skill name is is required"),
    categoryName: z.string().trim().min(1, "Category name is required"),
    isRequired: z.boolean(),
    importance: z.number().int().min(1).max(5),
    minimumYearsExperience: z.number().int().min(0).max(5)
});

export const createJobPostingSchema = z.object({
    title: z.string().trim().min(1, 'Job title is required'),
    description: z.string().trim().min(1, "Job description is required"),
    applyBy: z.coerce.date()
    .refine((date) => date >= new Date(), {
        error: "Apply-by date cannot be set in the past"
    }),
    location: z.string().trim().min(1, "Job location is required"),
    startDate: z.coerce.date()
    .refine((date) => date >= new Date(), {
        error: "Job starting date cannot be set in the past."
    }),
    type: jobTypeSchema,
    departmentId: z.string().trim().min(1, "Department ID is required"),
    selectedSkill: SelectedSkillSchema.array(),
});

export const createSkillCategorySchema = z.object({
    categoryName: z.string().trim().min(1, "Skill category name is required"),
    description: z.string().trim().min(1, "Skill category description is missing").or(z.literal("")).optional(),
    createdAt: z.coerce.date()
});

export const createSkillsSchema = z.object({
    name: z.string().trim().min(1, "Skill name is required"),
    isActive: z.boolean(),
    createdAt: z.coerce.date(),
    categoryId: z.string().trim().min(1, "Category ID is required")
});

export const applicationsStatsSchema = z.object({
    jobId: z.string(),
});

export const candidateProfileSchema = z.object({
    jobId: z.string().trim().min(1, "Job ID is required"),
    candidateId: z.string().trim().min(1, "Candidate ID is required"),
});

export const applyForJobSchema = z.object({
    name: z.string().trim().min(1, "Candidate name is required"),
    email: z.email("Please enter a valid email"),
    contactNumber: z.string().regex(/^[6-9]\d{9}$/, {
        error: "Please enter a valid Indian mobile number"
    }),
    currentCity: z.string().trim().min(1).optional(),
    resume: z.file()
                .max(5 * 1024 * 1024, "File size must be 5MB or less.")
                .mime("application/pdf", "Only PDF files are supported."),
    jobId: z.string()
});

export const messageEventSchema = z.object({
    messageId: z.string(),
    eventType: z.string(),
    payload: z.object({
        resumeId: z.string(),
        extractionId: z.string(),
        applicationId: z.string()
    })
});

export const candidateContactSchema = z.object({
    firstName: z.string(),
    lastName: z.string().nullable(),
    email: z.email(),
    contactNumber: z.string().nullable(),
    currentCity: z.string().nullable(),
    socials: z.array(z.object({
        platform: z.string(),
        url: z.url()
    })).nullable(),
    professionalSummary: z.string().nullable()
});

export const candidateWorkExperienceSchema = z.object({
    jobTitle: z.string(),
    organizationName: z.string(),
    organizationLocation: z.string(),
    startDate: z.iso.date(),
    endDate: z.iso.date().nullable(),
    jobType: jobTypeSchema.nullable(),
    jobDescription: z.array(z.string()),
});

export const candidateProjectSchema = z.object({
    projectTitle: z.string(),
    githubUrl: z.url().nullable(),
    deployedUrl: z.url().nullable(),
    startDate: z.iso.date().nullable(),
    endDate: z.iso.date().nullable(),
    projectDescription: z.string(),
    technologiesUsed: z.array(z.string()),
    otherUrls: z.array(z.url()).nullable()
});

export const candidateEducationSchema = z.object({
    institutionName: z.string(),
    institutionLocation: z.string().nullable(),
    programmeName: z.string(),
    major: z.string().nullable(),
    minor: z.string().nullable(),
    gpa: z.number().nullable(),
    startDate: z.iso.date().nullable(),
    endDate: z.iso.date().nullable(),
    relevantCoursework: z.array(z.string()),
    awardsAndAchievement: z.array(z.string())
});

export const proficiencyLevelSchema = z.enum(ProficiencyLevel);

export const candidateSkillSchema = z.object({
    skills: z.array(z.object({
        skillName: z.string(),
        proficiencyLevel: proficiencyLevelSchema.nullable(),
        yearOfExperience: z.number().nullable(),
        isPrimary: z.boolean().nullable()
    }))
});


export const candidateSchema = z.object({
    candidateContact: candidateContactSchema,
    candidateWorkExperience: z.array(candidateWorkExperienceSchema),
    candidateProject: z.array(candidateProjectSchema),
    candidateEducation: z.array(candidateEducationSchema),
    candidateSkills: candidateSkillSchema
})

export type LoginInput = z.infer<typeof loginSchema>;
export type SignUpInput = z.infer<typeof signUpSchema>;
export type OrganizationInput = z.infer<typeof createOrganizationSchema>;
export type InviteUserInput = z.infer<typeof inviteUserInOrganizationSchema>;
export type UpdateOrganizationInput = z.infer<typeof updateOrganizationSchema>;
export type CreateDepartmentInput = z.infer<typeof createDepartmentSchema>;
export type GetDepartmentInput = z.infer<typeof getDepartmentsSchema>;
export type CreateJobPostingInput = z.infer<typeof createJobPostingSchema>;
export type CreateSkillCategoryInput = z.infer<typeof createSkillCategorySchema>;
export type CreateSkillsInput = z.infer<typeof createSkillsSchema>;
export type ApplyForJobInput = z.infer<typeof applyForJobSchema>;
export type MessageEventInput = z.infer<typeof messageEventSchema>;
export type CandidateInput = z.infer<typeof candidateSchema>;
export type ApplicationsStatsInput = z.infer< typeof applicationsStatsSchema>;
export type CandidateProfileInput = z.infer<typeof candidateProfileSchema>;

export { normalizeSkillName, normalizeJobTitle } from "./normalizeName.ts";