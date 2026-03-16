import { useState } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "./ui/table";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import {
  FileText,
  Mail,
  ExternalLink,
  Trash2,
  Loader2,
  CheckCircle,
  Eye,
  RefreshCw,
  AlertTriangle,
  Check,
} from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";
import { ScrollArea } from "./ui/scroll-area";

export interface Job {
  id: string;
  role: string;
  company: string;
  location: string;
  link: string;
  apply_method: string;
  description: string;
  summarize_job_description: string;
  recruiter_link: string;
  resume_path: string;
  cover_letter_path: string;
  // Source metadata (for raw-content link)
  raw_content_path: string;
  source_type: string;
  // Application tracking
  applied: boolean;
  // Document generation snapshots (stale detection)
  resume_snapshot: string;
  cover_letter_snapshot: string;
}

interface DatabaseJobsListProps {
  jobs: Job[];
  onRefresh: () => Promise<void>;
  onGenerateResume: (id: string, force?: boolean) => Promise<void>;
  onGenerateCoverLetter: (id: string, force?: boolean) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onToggleApplied: (id: string, applied: boolean) => Promise<void>;
}

export function DatabaseJobsList({
  jobs,
  onRefresh,
  onGenerateResume,
  onGenerateCoverLetter,
  onDelete,
  onToggleApplied,
}: DatabaseJobsListProps) {
  const [generatingResumeIds, setGeneratingResumeIds] = useState<Set<string>>(new Set());
  const [generatingCoverIds, setGeneratingCoverIds] = useState<Set<string>>(new Set());
  const [togglingAppliedIds, setTogglingAppliedIds] = useState<Set<string>>(new Set());
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await onRefresh();
      toast.success("Jobs refreshed from database");
    } catch (error) {
      toast.error("Failed to refresh jobs");
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleGenerateResume = async (id: string, force = false) => {
    setGeneratingResumeIds((prev) => new Set(prev).add(id));
    try {
      await onGenerateResume(id, force);
      toast.success(force ? "Tailored resume regenerated!" : "Tailored resume generated!");
    } catch (error) {
      toast.error("Failed to generate resume");
    } finally {
      setGeneratingResumeIds((prev) => { const next = new Set(prev); next.delete(id); return next; });
    }
  };

  const handleGenerateCoverLetter = async (id: string, force = false) => {
    setGeneratingCoverIds((prev) => new Set(prev).add(id));
    try {
      await onGenerateCoverLetter(id, force);
      toast.success(force ? "Tailored cover letter regenerated!" : "Tailored cover letter generated!");
    } catch (error) {
      toast.error("Failed to generate cover letter");
    } finally {
      setGeneratingCoverIds((prev) => { const next = new Set(prev); next.delete(id); return next; });
    }
  };

  const handleDelete = async (id: string) => {
    const job = jobs.find((j) => j.id === id);
    if (job && confirm(`Delete "${job.role}" at ${job.company}?`)) {
      try {
        await onDelete(id);
        toast.success(`Deleted "${job.role}" at ${job.company}`);
      } catch {
        toast.error("Failed to delete job");
      }
    }
  };

  const handleToggleApplied = async (id: string, current: boolean) => {
    setTogglingAppliedIds((prev) => new Set(prev).add(id));
    try {
      await onToggleApplied(id, !current);
      toast.success(!current ? "Marked as applied!" : "Marked as not applied");
    } catch {
      toast.error("Failed to update applied status");
    } finally {
      setTogglingAppliedIds((prev) => { const next = new Set(prev); next.delete(id); return next; });
    }
  };

  if (jobs.length === 0) {
    return (
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Jobs in Database (0)</CardTitle>
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={isRefreshing}
          >
            {isRefreshing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
          </Button>
        </CardHeader>
        <CardContent className="py-12 text-center text-muted-foreground">
          <FileText className="mx-auto h-12 w-12 mb-4 opacity-50" />
          <p>No jobs in database. Add your first job using one of the methods above!</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Jobs in Database ({jobs.length})</CardTitle>
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={isRefreshing}
          >
            {isRefreshing ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Refreshing...
              </>
            ) : (
              <>
                <RefreshCw className="mr-2 h-4 w-4" />
                Refresh
              </>
            )}
          </Button>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Role</TableHead>
                  <TableHead>Company</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Applied</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {jobs.map((job) => {
                  const isGeneratingResume = generatingResumeIds.has(job.id);
                  const isGeneratingCover = generatingCoverIds.has(job.id);
                  const isTogglingApplied = togglingAppliedIds.has(job.id);
                  const hasResume = !!job.resume_path;
                  const hasCoverLetter = !!job.cover_letter_path;
                  const hasDocuments = hasResume && hasCoverLetter;

                  // Stale detection: snapshot stored at generation time vs current company|role
                  const currentSnapshot = `${job.company}|${job.role}`;
                  const resumeStale = !!job.resume_snapshot && job.resume_snapshot !== currentSnapshot;
                  const coverStale = !!job.cover_letter_snapshot && job.cover_letter_snapshot !== currentSnapshot;

                  // Raw-content link for non-HTTP job sources
                  const isHttpLink = job.link.startsWith("http");
                  const hasRawContent = !!job.raw_content_path;

                  return (
                    <TableRow key={job.id}>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-medium">{job.role}</span>
                          {job.apply_method && (
                            <span className="text-xs text-muted-foreground">
                              via {job.apply_method}
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>{job.company}</TableCell>
                      <TableCell>
                        {job.location || (
                          <span className="text-muted-foreground text-sm">
                            Not specified
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        {hasDocuments ? (
                          <Badge variant="default" className="gap-1">
                            <CheckCircle className="h-3 w-3" />
                            Ready
                          </Badge>
                        ) : (
                          <Badge variant="secondary">No Documents</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <Button
                          size="sm"
                          variant={job.applied ? "default" : "outline"}
                          onClick={() => handleToggleApplied(job.id, job.applied)}
                          disabled={isTogglingApplied}
                          className={job.applied ? "bg-green-600 hover:bg-green-700 text-white" : ""}
                          title={job.applied ? "Click to mark as not applied" : "Click to mark as applied"}
                        >
                          {isTogglingApplied ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : job.applied ? (
                            <><Check className="h-3 w-3 mr-1" />Applied</>
                          ) : (
                            "Mark Applied"
                          )}
                        </Button>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-1 flex-wrap">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setSelectedJob(job)}
                            title="View details"
                          >
                            <Eye className="h-4 w-4" />
                          </Button>

                          {/* Resume generate / download */}
                          {hasResume ? (
                            <div className="flex items-center gap-0.5">
                              <Button
                                size="sm"
                                variant="outline"
                                asChild
                                title={resumeStale ? "⚠ Generated for a different company/role — click to download or use the refresh icon to regenerate" : "Download resume"}
                                className={resumeStale ? "border-yellow-500 text-yellow-700" : ""}
                              >
                                <a href={job.resume_path} target="_blank" rel="noopener noreferrer">
                                  {resumeStale && <AlertTriangle className="h-3 w-3 mr-1 text-yellow-500" />}
                                  <FileText className="h-4 w-4 mr-1" />
                                  Resume
                                </a>
                              </Button>
                              {resumeStale && (
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-8 w-8 text-yellow-600"
                                  onClick={() => handleGenerateResume(job.id, true)}
                                  disabled={isGeneratingResume}
                                  title="Regenerate resume (company/role has changed)"
                                >
                                  {isGeneratingResume ? (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  ) : (
                                    <RefreshCw className="h-3 w-3" />
                                  )}
                                </Button>
                              )}
                            </div>
                          ) : (
                            <Button
                              size="sm"
                              variant="default"
                              onClick={() => handleGenerateResume(job.id)}
                              disabled={isGeneratingResume}
                              title="Generate tailored resume"
                            >
                              {isGeneratingResume ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <>
                                  <FileText className="h-4 w-4 mr-1" />
                                  Resume
                                </>
                              )}
                            </Button>
                          )}

                          {/* Cover letter generate / download */}
                          {hasCoverLetter ? (
                            <div className="flex items-center gap-0.5">
                              <Button
                                size="sm"
                                variant="outline"
                                asChild
                                title={coverStale ? "⚠ Generated for a different company/role — click to download or use the refresh icon to regenerate" : "Download cover letter"}
                                className={coverStale ? "border-yellow-500 text-yellow-700" : ""}
                              >
                                <a href={job.cover_letter_path} target="_blank" rel="noopener noreferrer">
                                  {coverStale && <AlertTriangle className="h-3 w-3 mr-1 text-yellow-500" />}
                                  <Mail className="h-4 w-4 mr-1" />
                                  Cover Letter
                                </a>
                              </Button>
                              {coverStale && (
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-8 w-8 text-yellow-600"
                                  onClick={() => handleGenerateCoverLetter(job.id, true)}
                                  disabled={isGeneratingCover}
                                  title="Regenerate cover letter (company/role has changed)"
                                >
                                  {isGeneratingCover ? (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  ) : (
                                    <RefreshCw className="h-3 w-3" />
                                  )}
                                </Button>
                              )}
                            </div>
                          ) : (
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => handleGenerateCoverLetter(job.id)}
                              disabled={isGeneratingCover}
                              title="Generate tailored cover letter"
                            >
                              {isGeneratingCover ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <>
                                  <Mail className="h-4 w-4 mr-1" />
                                  Cover Letter
                                </>
                              )}
                            </Button>
                          )}

                          {isHttpLink ? (
                            <Button size="sm" variant="ghost" asChild title="Open job posting">
                              <a href={job.link} target="_blank" rel="noopener noreferrer">
                                <ExternalLink className="h-4 w-4" />
                              </a>
                            </Button>
                          ) : hasRawContent ? (
                            <Button size="sm" variant="ghost" asChild title="View original job description">
                              <a href={`/api/jobs/${job.id}/raw-content`} target="_blank" rel="noopener noreferrer">
                                <ExternalLink className="h-4 w-4" />
                              </a>
                            </Button>
                          ) : (
                            <Button size="sm" variant="ghost" disabled title="No source file available">
                              <ExternalLink className="h-4 w-4 opacity-30" />
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDelete(job.id)}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Job Details Dialog */}
      <Dialog open={!!selectedJob} onOpenChange={() => setSelectedJob(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              {selectedJob?.role} at {selectedJob?.company}
            </DialogTitle>
            <DialogDescription>
              {selectedJob?.location && `Location: ${selectedJob.location}`}
            </DialogDescription>
          </DialogHeader>

          <ScrollArea className="max-h-[60vh]">
            <div className="space-y-4">
              {selectedJob?.link && (
                <div>
                  <h4 className="font-medium mb-1">Job Link</h4>
                  <a
                    href={selectedJob.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-blue-600 hover:underline break-all"
                  >
                    {selectedJob.link}
                  </a>
                </div>
              )}

              {selectedJob?.apply_method && (
                <div>
                  <h4 className="font-medium mb-1">Apply Method</h4>
                  <p className="text-sm">{selectedJob.apply_method}</p>
                </div>
              )}

              {selectedJob?.recruiter_link && (
                <div>
                  <h4 className="font-medium mb-1">Recruiter Link</h4>
                  <a
                    href={selectedJob.recruiter_link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-blue-600 hover:underline break-all"
                  >
                    {selectedJob.recruiter_link}
                  </a>
                </div>
              )}

              {selectedJob?.summarize_job_description && (
                <div>
                  <h4 className="font-medium mb-1">Summary</h4>
                  <p className="text-sm whitespace-pre-wrap">
                    {selectedJob.summarize_job_description}
                  </p>
                </div>
              )}

              {selectedJob?.description && (
                <div>
                  <h4 className="font-medium mb-1">Full Description</h4>
                  <p className="text-sm whitespace-pre-wrap">
                    {selectedJob.description}
                  </p>
                </div>
              )}

              {(selectedJob?.resume_path || selectedJob?.cover_letter_path) && (
                <div>
                  <h4 className="font-medium mb-2">Generated Documents</h4>
                  <div className="space-y-2">
                    {selectedJob?.resume_path && (
                      <p className="text-sm">
                        <strong>Resume: </strong>
                        <a
                          href={selectedJob.resume_path}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-600 hover:underline"
                        >
                          Download PDF
                        </a>
                      </p>
                    )}
                    {selectedJob?.cover_letter_path && (
                      <p className="text-sm">
                        <strong>Cover Letter: </strong>
                        <a
                          href={selectedJob.cover_letter_path}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-600 hover:underline"
                        >
                          Download PDF
                        </a>
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </ScrollArea>
        </DialogContent>
      </Dialog>
    </>
  );
}
