import { useEffect, useState, type ReactNode } from "react";
import { ArrowLeft, Building2, ExternalLink, FileText, LayoutDashboard, Mail, MapPin, Phone, Star } from "lucide-react";
import { Link, useParams } from "react-router-dom";

import { useSession } from "../../lib/auth-client";
import { api } from "@/api/api";
import { AppSidebar } from "@/components/app-sidebar";
import { Button } from "@repo/ui/components/button";
import { Input } from "@repo/ui/components/input";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@repo/ui/components/sidebar";

type JobType = "FULL_TIME" | "PART_TIME" | "CONTRACT" | "INTERNSHIP" | "TEMPORARY";
type Proficiency = "BEGINNER" | "INTERMEDIATE" | "ADVANCED" | "EXPERT";
type ResumeStatus = "Processed" | "Pending" | "Failed";

type CandidateSocial = {
    id: string;
    platform: string;
    url: string;
};

type CandidateExperience = {
    id: string;
    title: string;
    organizationName: string;
    location: string;
    startDate: string;
    endDate: string | null;
    jobType: JobType;
    description: string[];
};

type CandidateEducation = {
    id: string;
    institutionName: string;
    address: string | null;
    programmeName: string;
    major: string | null;
    minor: string | null;
    gpa: number | null;
    startDate: string | null;
    endDate: string | null;
    relevantCoursework: string[];
    awardsAndAchievement: string[];
};

type CandidateProject = {
    id: string;
    title: string;
    description: string;
    startDate: string | null;
    endDate: string | null;
    technologiesUsed: string;
    gitHubUrl: string | null;
    deployedUrl: string | null;
    otherUrls: string[];
};

type CandidateSkill = {
    id: string;
    skillName: string;
    proficiencyLevel: Proficiency | null;
    yearOfExperience: number | null;
    isPrimary: boolean;
};

type CandidateResume = {
    originalFileName: string;
    status: ResumeStatus;
    fileUrl: string;
};

type Candidate = {
    id: string;
    firstName: string;
    lastName: string | null;
    email: string;
    contactNumber: string;
    currentCity: string;
    professionalSummary: string | null;
    candidateSocials: CandidateSocial[];
    candidateExperiences: CandidateExperience[];
    candidateProjects: CandidateProject[];
    candidateEducation: CandidateEducation[];
    candidateSkills: CandidateSkill[];
    resume: CandidateResume | null;
};

// TODO: not in the listed models yet (certifications, scorecard, notes, application details).
const certifications = [{ name: "AWS Certified Developer – Associate", issuer: "Amazon Web Services", issued: "May 2024" }];
const scorecard = [{ label: "Technical skills", rating: 5 }, { label: "Problem solving", rating: 4 }, { label: "Communication", rating: 4 }, { label: "Role fit", rating: 4 }];
const initialNotes = [{ id: "n1", author: "Sara Thomas", text: "Notice period is 60 days, possibly negotiable." }];
const details = [["Source", "Employee referral"], ["Notice period", "60 days"], ["Expected salary", "₹38 LPA"], ["Work preference", "Hybrid"]];

const jobTypeLabels: Record<JobType, string> = { FULL_TIME: "Full-time", PART_TIME: "Part-time", CONTRACT: "Contract", INTERNSHIP: "Internship", TEMPORARY: "Temporary" };
const levels: Proficiency[] = ["BEGINNER", "INTERMEDIATE", "ADVANCED", "EXPERT"];
const resumeStatusStyles: Record<ResumeStatus, string> = {
    Processed: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    Pending: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
    Failed: "bg-destructive/10 text-destructive",
};

const month = (value: string) => new Date(value).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
const range = (start: string | null, end: string | null) => (start ? `${month(start)} – ${end ? month(end) : "Present"}` : end ? month(end) : "");

function splitTechnologies(value: string): string[] {
    return value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
}

function buildResumeUrl(path: string): string {
    const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");
    return `${baseUrl}${path.startsWith("/") ? path : `/${path}`}`;
}

function Section({ id, title, children }: { id?: string; title: string; children: ReactNode }) {
    return (
        <section id={id} className="scroll-mt-4 space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
            <h2 className="font-heading text-lg font-semibold">{title}</h2>
            {children}
        </section>
    );
}

function Row({ title, meta }: { title: string; meta: string }) {
    return (
        <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-medium">{title}</h3>
            <span className="text-xs text-muted-foreground">{meta}</span>
        </div>
    );
}

function Chips({ items }: { items: string[] }) {
    return (
        <ul className="flex flex-wrap gap-2">
            {items.map((item) => <li key={item} className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium">{item}</li>)}
        </ul>
    );
}

function ExternalAnchor({ href, label }: { href: string; label: string }) {
    return (
        <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
            {label}<ExternalLink className="size-3.5" aria-hidden="true" />
        </a>
    );
}

export default function CandidateProfile() {
    const { data: session } = useSession();
    const user = session?.user;
    const { jobId, candidateId } = useParams<{ jobId: string; candidateId: string }>();
    const [loadResult, setLoadResult] = useState<{
        key: string;
        candidate?: Candidate;
        error?: string;
    } | null>(null);
    const [notes, setNotes] = useState(initialNotes);
    const [draft, setDraft] = useState("");

    const requestKey = jobId && candidateId ? `${jobId}:${candidateId}` : null;

    useEffect(() => {
        if (!jobId || !candidateId || !requestKey) {
            return;
        }

        let isMounted = true;
        api.get<{ data: Candidate }>(`api/applications/${jobId}/candidates/${candidateId}`)
            .then((response) => {
                if (isMounted) {
                    setLoadResult({ key: requestKey, candidate: response.data.data });
                }
            })
            .catch((requestError) => {
                console.error("Unable to load candidate profile:", requestError);
                const status = requestError?.response?.status;
                const message = status === 403
                    ? "You don't have permission to view this candidate."
                    : status === 404
                        ? "This candidate application could not be found."
                        : "We couldn't load this candidate profile.";
                if (isMounted) {
                    setLoadResult({ key: requestKey, error: message });
                }
            });

        return () => {
            isMounted = false;
        };
    }, [jobId, candidateId, requestKey]);

    if (!user) {
        return null;
    }

    const currentResult = loadResult?.key === requestKey ? loadResult : null;
    const candidate = currentResult?.candidate ?? null;
    const isLoading = Boolean(requestKey) && !currentResult;
    const error = !requestKey ? "This candidate application could not be found." : currentResult?.error ?? null;

    const name = candidate ? [candidate.firstName, candidate.lastName].filter(Boolean).join(" ") : "";
    const current = candidate?.candidateExperiences.find((item) => !item.endDate);
    const resumeUrl = candidate?.resume ? buildResumeUrl(candidate.resume.fileUrl) : null;
    const score = scorecard.reduce((sum, item) => sum + item.rating, 0) / scorecard.length;

    return (
        <SidebarProvider>
            <AppSidebar
                user={{ name: user.name, email: user.email }}
                organizationName="Your workspace"
                items={[
                    { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
                    { label: "Organization", href: "/organization", icon: Building2 },
                ]}
            />
            <SidebarInset>
                <header className="flex h-16 items-center gap-3 border-b border-border/70 px-5 md:px-8">
                    <SidebarTrigger />
                    <div className="h-5 w-px bg-border" />
                    <span className="text-sm text-muted-foreground">Candidate profile</span>
                </header>

                <main className="flex-1 bg-muted/30 px-5 py-8 md:px-8 md:py-12">
                    <div className="mx-auto max-w-5xl">
                        <Button variant="ghost" render={<Link to={jobId ? `/job-posting/${jobId}/applications` : "/job-posting"} />} nativeButton={false}>
                            <ArrowLeft aria-hidden="true" />
                            Back to applications
                        </Button>

                        {isLoading ? (
                            <p className="mt-8 text-sm text-muted-foreground">Loading candidate profile...</p>
                        ) : error ? (
                            <p className="mt-8 text-sm text-destructive" role="alert">{error}</p>
                        ) : candidate ? (
                            <>
                                <section className="mt-6 flex flex-wrap items-center gap-5 border-b border-border pb-6">
                                    <div aria-hidden="true" className="grid size-20 place-items-center rounded-full bg-primary/10 text-2xl font-semibold text-primary">
                                        {candidate.firstName[0]}{candidate.lastName?.[0]}
                                    </div>
                                    <div className="min-w-60 flex-1 space-y-2">
                                        <h1 className="font-heading text-3xl font-semibold tracking-tight md:text-4xl">{name}</h1>
                                        {current && <p className="text-sm font-medium">{current.title} at {current.organizationName}</p>}
                                        <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
                                            <a href={`mailto:${candidate.email}`} className="inline-flex items-center gap-1.5 hover:text-foreground"><Mail className="size-4" aria-hidden="true" />{candidate.email}</a>
                                            {candidate.contactNumber && <span className="inline-flex items-center gap-1.5"><Phone className="size-4" aria-hidden="true" />{candidate.contactNumber}</span>}
                                            {candidate.currentCity && <span className="inline-flex items-center gap-1.5"><MapPin className="size-4" aria-hidden="true" />{candidate.currentCity}</span>}
                                        </div>
                                        {candidate.candidateSocials.length > 0 && (
                                            <div className="flex flex-wrap gap-4">
                                                {candidate.candidateSocials.map((social) => <ExternalAnchor key={social.id} href={social.url} label={social.platform} />)}
                                            </div>
                                        )}
                                    </div>
                                    {/* TODO: enable once the backend has an application status field. */}
                                    <div className="flex flex-wrap gap-2">
                                        <Button variant="outline" disabled>Reject</Button>
                                        <Button variant="outline" disabled>Schedule interview</Button>
                                        <Button disabled>Move to next stage</Button>
                                    </div>
                                </section>

                                <nav aria-label="Profile sections" className="mt-4 flex flex-wrap gap-5 text-sm font-medium text-muted-foreground">
                                    {["Skills", "Experience", "Projects", "Education", "Certifications"].map((label) => (
                                        <a key={label} href={`#${label.toLowerCase()}`} className="hover:text-primary">{label}</a>
                                    ))}
                                </nav>

                                <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
                                    <div className="min-w-0 space-y-6">
                                        <Section title="Professional summary">
                                            <p className="text-sm">{candidate.professionalSummary ?? "No summary provided."}</p>
                                        </Section>

                                        <Section id="skills" title="Skills">
                                            {candidate.candidateSkills.length > 0 ? (
                                                <ul className="space-y-3">
                                                    {candidate.candidateSkills.map((skill) => (
                                                        <li key={skill.id} className="grid grid-cols-[1fr_6rem_auto] items-center gap-3 text-sm">
                                                            <span className="inline-flex items-center gap-1.5 font-medium">
                                                                {skill.skillName}
                                                                {skill.isPrimary && <Star className="size-3.5 fill-primary text-primary" aria-label="Primary skill" />}
                                                            </span>
                                                            <span role="img" aria-label={skill.proficiencyLevel?.toLowerCase() ?? "Not rated"} title={skill.proficiencyLevel?.toLowerCase() ?? "Not rated"} className="flex gap-1">
                                                                {levels.map((level, index) => (
                                                                    <span key={level} className={`h-1.5 flex-1 rounded-full ${skill.proficiencyLevel && index <= levels.indexOf(skill.proficiencyLevel) ? "bg-primary" : "bg-muted"}`} />
                                                                ))}
                                                            </span>
                                                            <span className="text-xs text-muted-foreground">{skill.yearOfExperience != null ? `${skill.yearOfExperience} yrs` : "—"}</span>
                                                        </li>
                                                    ))}
                                                </ul>
                                            ) : (
                                                <p className="text-sm text-muted-foreground">No skills extracted yet.</p>
                                            )}
                                        </Section>

                                        <Section id="experience" title="Work experience">
                                            {candidate.candidateExperiences.length > 0 ? (
                                                candidate.candidateExperiences.map((item) => (
                                                    <article key={item.id} className="space-y-1">
                                                        <Row title={item.title} meta={range(item.startDate, item.endDate)} />
                                                        <p className="text-sm text-primary">{[item.organizationName, item.location, jobTypeLabels[item.jobType]].filter(Boolean).join(" · ")}</p>
                                                        {item.description.length > 0 && (
                                                            <ul className="list-disc pl-5 text-sm">{item.description.map((line) => <li key={line}>{line}</li>)}</ul>
                                                        )}
                                                    </article>
                                                ))
                                            ) : (
                                                <p className="text-sm text-muted-foreground">No work experience extracted yet.</p>
                                            )}
                                        </Section>

                                        <Section id="projects" title="Projects">
                                            {candidate.candidateProjects.length > 0 ? (
                                                candidate.candidateProjects.map((project) => {
                                                    const technologies = splitTechnologies(project.technologiesUsed);
                                                    return (
                                                        <article key={project.id} className="space-y-3 rounded-xl border border-border p-4">
                                                            <Row title={project.title} meta={range(project.startDate, project.endDate)} />
                                                            <p className="text-sm">{project.description}</p>
                                                            {technologies.length > 0 && <Chips items={technologies} />}
                                                            <div className="flex flex-wrap gap-4">
                                                                {project.gitHubUrl && <ExternalAnchor href={project.gitHubUrl} label="GitHub" />}
                                                                {project.deployedUrl && <ExternalAnchor href={project.deployedUrl} label="Live demo" />}
                                                                {project.otherUrls.map((url) => <ExternalAnchor key={url} href={url} label="More" />)}
                                                            </div>
                                                        </article>
                                                    );
                                                })
                                            ) : (
                                                <p className="text-sm text-muted-foreground">No projects extracted yet.</p>
                                            )}
                                        </Section>

                                        <Section id="education" title="Education">
                                            {candidate.candidateEducation.length > 0 ? (
                                                candidate.candidateEducation.map((item) => (
                                                    <article key={item.id} className="space-y-2">
                                                        <Row title={[item.programmeName, item.major].filter(Boolean).join(" · ")} meta={range(item.startDate, item.endDate)} />
                                                        <p className="text-sm text-muted-foreground">{[item.institutionName, item.address, item.gpa != null && `GPA ${item.gpa}`, item.minor && `Minor: ${item.minor}`].filter(Boolean).join(" · ")}</p>
                                                        {item.relevantCoursework.length > 0 && <Chips items={item.relevantCoursework} />}
                                                        {item.awardsAndAchievement.length > 0 && (
                                                            <ul className="list-disc pl-5 text-sm">{item.awardsAndAchievement.map((award) => <li key={award}>{award}</li>)}</ul>
                                                        )}
                                                    </article>
                                                ))
                                            ) : (
                                                <p className="text-sm text-muted-foreground">No education extracted yet.</p>
                                            )}
                                        </Section>

                                        <Section id="certifications" title="Certifications and licences">
                                            {certifications.map((item) => (
                                                <article key={item.name}>
                                                    <Row title={item.name} meta={`Issued ${item.issued}`} />
                                                    <p className="text-sm text-muted-foreground">{item.issuer}</p>
                                                </article>
                                            ))}
                                        </Section>
                                    </div>

                                    <aside className="min-w-0 space-y-6">
                                        <Section title="Resume">
                                            {candidate.resume ? (
                                                <>
                                                    <p className="flex items-center gap-2 text-sm break-all"><FileText className="size-4 shrink-0" aria-hidden="true" />{candidate.resume.originalFileName}</p>
                                                    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${resumeStatusStyles[candidate.resume.status]}`}>{candidate.resume.status}</span>
                                                    {resumeUrl ? (
                                                        <>
                                                            <iframe src={resumeUrl} title={`Resume of ${name}`} className="h-96 w-full rounded-lg border border-border" />
                                                            <ExternalAnchor href={resumeUrl} label="Open full view" />
                                                        </>
                                                    ) : <p className="rounded-lg bg-muted p-6 text-center text-sm text-muted-foreground">Preview not available.</p>}
                                                </>
                                            ) : <p className="text-sm text-muted-foreground">No resume uploaded.</p>}
                                        </Section>

                                        <Section title="Scorecard">
                                            <p className="text-3xl font-semibold tracking-tight">{score.toFixed(1)} / 5</p>
                                            {scorecard.map((item) => <Row key={item.label} title={item.label} meta={`${item.rating} / 5`} />)}
                                        </Section>

                                        <Section title="Notes">
                                            {/* TODO: persist notes once an endpoint exists. */}
                                            <form
                                                className="flex gap-2"
                                                onSubmit={(event) => {
                                                    event.preventDefault();
                                                    if (!draft.trim()) return;
                                                    setNotes([{ id: crypto.randomUUID(), author: user.name, text: draft.trim() }, ...notes]);
                                                    setDraft("");
                                                }}
                                            >
                                                <Input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Add a note..." aria-label="New note" />
                                                <Button type="submit" disabled={!draft.trim()}>Post</Button>
                                            </form>
                                            {notes.map((note) => (
                                                <article key={note.id} className="border-t border-border pt-3 text-sm">
                                                    <p className="font-medium">{note.author}</p>
                                                    <p className="text-muted-foreground">{note.text}</p>
                                                </article>
                                            ))}
                                        </Section>

                                        <Section title="Additional information">
                                            <dl className="space-y-2 text-sm">
                                                {details.map(([label, value]) => (
                                                    <div key={label} className="flex justify-between gap-3">
                                                        <dt className="text-muted-foreground">{label}</dt>
                                                        <dd className="text-right font-medium">{value}</dd>
                                                    </div>
                                                ))}
                                            </dl>
                                        </Section>
                                    </aside>
                                </div>
                            </>
                        ) : null}
                    </div>
                </main>
            </SidebarInset>
        </SidebarProvider>
    );
}
