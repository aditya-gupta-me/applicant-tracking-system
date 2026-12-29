import { useEffect, useMemo, useState } from "react";
import { useSession } from "../../lib/auth-client";
import { ArrowLeft, Building2, LayoutDashboard, MapPin, Search } from "lucide-react";
import { Link, useParams } from "react-router-dom";

import { AppSidebar } from "@/components/app-sidebar";
import { api } from "@/api/api";
import { Button } from "@repo/ui/components/button";
import { Input } from "@repo/ui/components/input";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@repo/ui/components/sidebar";

type ResumeStatus = "Processed" | "Pending" | "Failed";
type JobType = "FULL_TIME" | "PART_TIME" | "CONTRACT" | "INTERNSHIP" | "TEMPORARY";

type JobSummary = {
    title: string;
    type: JobType;
    location: string | null;
    department: { name: string };
};

type ApplicationCandidate = {
    id: string;
    firstName: string;
    lastName: string | null;
    email: string;
    currentCity: string;
    createdAt: string;
    resumeStatus: ResumeStatus;
};

type ApplicationsPayload = {
    totalApplications: number;
    successful: number;
    pendingResumeExtraction: number;
    extractionFailed: number;
    candidates: ApplicationCandidate[];
};

const resumeStatusStyles: Record<ResumeStatus, string> = {
    Processed: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    Pending: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
    Failed: "bg-destructive/10 text-destructive",
};

const jobTypeLabels: Record<JobType, string> = {
    FULL_TIME: "Full-time",
    PART_TIME: "Part-time",
    CONTRACT: "Contract",
    INTERNSHIP: "Internship",
    TEMPORARY: "Temporary",
};

function formatAppliedDate(value: string) {
    const parsedDate = new Date(value);
    if (Number.isNaN(parsedDate.getTime())) {
        return value;
    }

    return parsedDate.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
    });
}

export default function JobApplications() {
    const { data: session } = useSession();
    const user = session?.user;
    const { jobId } = useParams<{ jobId: string }>();
    const [loadResult, setLoadResult] = useState<{
        jobId: string;
        job?: JobSummary;
        applications?: ApplicationsPayload;
        error?: string;
    } | null>(null);
    const [query, setQuery] = useState("");

    useEffect(() => {
        if (!jobId) {
            return;
        }

        let isMounted = true;
        Promise.all([
            api.get<{ job: JobSummary }>(`api/job-posting/get/${jobId}`),
            api.get<{ data: ApplicationsPayload }>("api/applications/get-applications", {
                params: { jobId },
            }),
        ])
            .then(([jobResponse, applicationsResponse]) => {
                if (isMounted) {
                    setLoadResult({
                        jobId,
                        job: jobResponse.data.job,
                        applications: applicationsResponse.data.data,
                    });
                }
            })
            .catch((requestError) => {
                console.error("Unable to load job posting for applications:", requestError);
                if (isMounted) {
                    setLoadResult({ jobId, error: "We couldn't load applications for this job posting." });
                }
            });

        return () => {
            isMounted = false;
        };
    }, [jobId]);

    const currentResult = loadResult?.jobId === jobId ? loadResult : null;
    const job = currentResult?.job ?? null;
    const applications = currentResult?.applications ?? null;
    const isLoading = Boolean(jobId) && !currentResult;
    const error = !jobId ? "This job posting could not be found." : currentResult?.error ?? null;

    const summaryCards = useMemo(() => {
        if (!applications) {
            return [];
        }

        return [
            { label: "Total applications", value: String(applications.totalApplications) },
            { label: "Resumes processed", value: String(applications.successful) },
            { label: "Pending extraction", value: String(applications.pendingResumeExtraction) },
            { label: "Extraction failed", value: String(applications.extractionFailed) },
        ];
    }, [applications]);

    const visibleApplications = useMemo(() => {
        if (!applications) {
            return [];
        }

        const normalizedQuery = query.trim().toLowerCase();
        return applications.candidates.filter((candidate) => {
            const fullName = [candidate.firstName, candidate.lastName].filter(Boolean).join(" ");
            return !normalizedQuery || [
                fullName,
                candidate.email,
                candidate.currentCity,
            ].some((value) => value.toLowerCase().includes(normalizedQuery));
        });
    }, [applications, query]);

    if (!user) {
        return null;
    }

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
                    <span className="text-sm text-muted-foreground">Job applications</span>
                </header>

                <main className="flex-1 bg-muted/30 px-5 py-8 md:px-8 md:py-12">
                    <div className="mx-auto max-w-5xl">
                        <Button variant="ghost" render={<Link to={jobId ? `/job-posting/${jobId}` : "/job-posting"} />} nativeButton={false}>
                            <ArrowLeft aria-hidden="true" />
                            Back to job posting
                        </Button>

                        {isLoading ? (
                            <p className="mt-8 text-sm text-muted-foreground">Loading job applications...</p>
                        ) : error ? (
                            <p className="mt-8 text-sm text-destructive" role="alert">{error}</p>
                        ) : job && applications ? (
                            <>
                                <section className="mt-6 border-b border-border pb-6">
                                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Applications for</p>
                                    <h1 className="mt-2 font-heading text-3xl font-semibold tracking-tight md:text-4xl">{job.title}</h1>
                                    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
                                        <span>{job.department.name}</span>
                                        <span>{jobTypeLabels[job.type]}</span>
                                        {job.location && <span><MapPin className="mr-1.5 inline size-4" aria-hidden="true" />{job.location}</span>}
                                    </div>
                                </section>

                                <section className="mt-6" aria-labelledby="applications-overview">
                                    <h2 id="applications-overview" className="text-lg font-semibold">Applications overview</h2>
                                    <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                                        {summaryCards.map((card) => (
                                            <article key={card.label} className="rounded-2xl border border-border bg-card p-5 shadow-sm">
                                                <p className="text-sm text-muted-foreground">{card.label}</p>
                                                <p className="mt-2 text-3xl font-semibold tracking-tight">{card.value}</p>
                                            </article>
                                        ))}
                                    </div>
                                </section>

                                <section className="mt-8 border-t border-border pt-6" aria-labelledby="applications-list">
                                    <div>
                                        <h2 id="applications-list" className="text-lg font-semibold">Applications</h2>
                                        <p className="mt-1 text-sm text-muted-foreground">Search candidates for this role.</p>
                                    </div>

                                    <div className="relative mt-4">
                                        <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                                        <Input
                                            value={query}
                                            onChange={(event) => setQuery(event.target.value)}
                                            placeholder="Search applicants..."
                                            aria-label="Search applicants"
                                            className="h-11 pl-9"
                                        />
                                    </div>

                                    <div className="mt-3 overflow-x-auto rounded-2xl border border-border bg-card shadow-sm">
                                        <table className="w-full min-w-[680px] text-left text-sm">
                                            <thead className="border-b border-border bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                                                <tr>
                                                    <th scope="col" className="px-5 py-3 font-medium">Candidate</th>
                                                    <th scope="col" className="px-5 py-3 font-medium">Location</th>
                                                    <th scope="col" className="px-5 py-3 font-medium">Resume</th>
                                                    <th scope="col" className="px-5 py-3 font-medium">Applied</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-border">
                                                {visibleApplications.map((candidate) => {
                                                    const fullName = [candidate.firstName, candidate.lastName].filter(Boolean).join(" ");
                                                    return (
                                                        <tr key={candidate.id} className="transition-colors hover:bg-muted/30">
                                                            <td className="px-5 py-4">
                                                                <Link
                                                                    to={`/job-posting/${jobId}/applications/${candidate.id}`}
                                                                    className="font-medium hover:text-primary hover:underline"
                                                                >
                                                                    {fullName}
                                                                </Link>
                                                                <p className="mt-1 text-xs text-muted-foreground">{candidate.email}</p>
                                                            </td>
                                                            <td className="px-5 py-4 text-muted-foreground">{candidate.currentCity}</td>
                                                            <td className="px-5 py-4">
                                                                <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${resumeStatusStyles[candidate.resumeStatus]}`}>
                                                                    {candidate.resumeStatus}
                                                                </span>
                                                            </td>
                                                            <td className="px-5 py-4 text-muted-foreground">{formatAppliedDate(candidate.createdAt)}</td>
                                                        </tr>
                                                    );
                                                })}
                                                {visibleApplications.length === 0 && (
                                                    <tr>
                                                        <td colSpan={4} className="px-5 py-12 text-center text-sm text-muted-foreground">
                                                            {applications.candidates.length === 0
                                                                ? "No applications have been submitted for this role yet."
                                                                : "No applicants match your search."}
                                                        </td>
                                                    </tr>
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                </section>
                            </>
                        ) : null}
                    </div>
                </main>
            </SidebarInset>
        </SidebarProvider>
    );
}
