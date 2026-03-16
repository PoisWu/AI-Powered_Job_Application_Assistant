import { useState, useEffect, useCallback } from "react";
import { JobForm, JobFormData } from "./components/JobForm";
import { AddJobByLink } from "./components/AddJobByLink";
import { AddJobByFile } from "./components/AddJobByFile";
import { DatabaseJobsList, Job } from "./components/DatabaseJobsList";
import { Toaster } from "./components/ui/sonner";
import { toast } from "sonner";
import { Briefcase, FileDown, Loader2 } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./components/ui/card";
import { Separator } from "./components/ui/separator";
import { Button } from "./components/ui/button";

// ---------------------------------------------------------------------------
// Polling helper
// ---------------------------------------------------------------------------

interface TaskResult {
  status: "pending" | "running" | "done" | "error";
  result: Record<string, unknown> | null;
  error: string | null;
}

async function pollTask(taskId: string): Promise<TaskResult> {
  for (;;) {
    const res = await fetch(`/api/tasks/${taskId}`);
    if (!res.ok) throw new Error(`Task poll failed: ${res.status}`);
    const data: TaskResult = await res.json();
    if (data.status === "done") return data;
    if (data.status === "error") throw new Error(data.error ?? "Task failed");
    await new Promise((r) => setTimeout(r, 2000));
  }
}

export default function App() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [generatingBase, setGeneratingBase] = useState(false);

  const loadJobs = useCallback(async () => {
    try {
      const res = await fetch("/api/jobs");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setJobs(await res.json());
    } catch (err) {
      console.error("Failed to load jobs", err);
      toast.error("Could not load jobs from the database");
    }
  }, []);

  useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  // Add job by URL — Selenium fetch in background, poll until done
  const handleAddByLink = async (link: string): Promise<void> => {
    const res = await fetch("/api/jobs/from-url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: link }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { task_id } = await res.json();
    await pollTask(task_id);
    await loadJobs();
    toast.success("Job fetched and stored!");
  };

  // Add job by file upload — LLM parse in background, poll until done
  const handleAddByFile = async (file: File): Promise<void> => {
    const form = new FormData();
    form.append("file", file);
    const res = await fetch("/api/jobs/from-file", { method: "POST", body: form });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { task_id } = await res.json();
    await pollTask(task_id);
    await loadJobs();
    toast.success("Job parsed and stored!");
  };

  // Add job manually — synchronous
  const handleManualAdd = async (formData: JobFormData): Promise<void> => {
    const res = await fetch("/api/jobs/manual", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(formData),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    await loadJobs();
    toast.success(`Job "${formData.role}" at ${formData.company} added!`);
  };

  // Refresh job list
  const handleRefreshJobs = async (): Promise<void> => {
    await loadJobs();
  };

  // Generate tailored resume
  const handleGenerateResume = async (id: string, force = false): Promise<void> => {
    const url = force
      ? `/api/jobs/${id}/generate-resume?force=true`
      : `/api/jobs/${id}/generate-resume`;
    const res = await fetch(url, { method: "POST" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { task_id } = await res.json();
    await pollTask(task_id);
    await loadJobs();
  };

  // Generate tailored cover letter
  const handleGenerateCoverLetter = async (id: string, force = false): Promise<void> => {
    const url = force
      ? `/api/jobs/${id}/generate-cover-letter?force=true`
      : `/api/jobs/${id}/generate-cover-letter`;
    const res = await fetch(url, { method: "POST" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { task_id } = await res.json();
    await pollTask(task_id);
    await loadJobs();
  };

  // Delete a job
  const handleDeleteJob = async (id: string): Promise<void> => {
    const res = await fetch(`/api/jobs/${id}`, { method: "DELETE" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    setJobs((prev) => prev.filter((j) => j.id !== id));
  };

  // Toggle applied status
  const handleToggleApplied = async (id: string, applied: boolean): Promise<void> => {
    const res = await fetch(`/api/jobs/${id}/applied`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ applied }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const updated = await res.json();
    setJobs((prev) => prev.map((j) => (j.id === id ? { ...j, applied: updated.applied } : j)));
  };

  // Generate base (un-tailored) resume
  const handleGenerateBaseResume = async () => {
    setGeneratingBase(true);
    try {
      const res = await fetch("/api/resume/base", { method: "POST" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const { task_id } = await res.json();
      const taskResult = await pollTask(task_id);
      const fileUrl = (taskResult.result?.file_url as string) ?? "/files/resume_base.pdf";
      toast.success(
        <span>
          Base resume ready!{" "}
          <a className="underline" href={fileUrl} target="_blank" rel="noopener noreferrer">
            Download
          </a>
        </span>
      );
    } catch (err) {
      toast.error(`Failed to generate base resume: ${err}`);
    } finally {
      setGeneratingBase(false);
    }
  };

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="flex items-center justify-center gap-2">
            <Briefcase className="h-8 w-8" />
            <h1 className="text-3xl">Job Application Manager</h1>
          </div>
          <p className="text-muted-foreground">
            Add job descriptions and generate tailored resumes and cover letters
          </p>
          <div className="flex justify-center pt-2">
            <Button variant="outline" onClick={handleGenerateBaseResume} disabled={generatingBase}>
              {generatingBase ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Generating…
                </>
              ) : (
                <>
                  <FileDown className="mr-2 h-4 w-4" />
                  Generate Base Resume
                </>
              )}
            </Button>
          </div>
        </div>

        {/* Add Job Section */}
        <Card>
          <CardHeader>
            <CardTitle>Add Job Description</CardTitle>
            <CardDescription>
              Choose how you want to add a job description to the database
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="link" className="w-full">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="link">By Link</TabsTrigger>
                <TabsTrigger value="file">By File</TabsTrigger>
                <TabsTrigger value="manual">Manual Entry</TabsTrigger>
              </TabsList>

              <TabsContent value="link" className="mt-6">
                <AddJobByLink onSubmit={handleAddByLink} />
              </TabsContent>

              <TabsContent value="file" className="mt-6">
                <AddJobByFile onSubmit={handleAddByFile} />
              </TabsContent>

              <TabsContent value="manual" className="mt-6">
                <JobForm onSubmit={(data) => { handleManualAdd(data); }} />
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        <Separator />

        {/* Database Jobs Section */}
        <div className="space-y-4">
          <div>
            <h2 className="text-2xl mb-2">Manage Jobs</h2>
            <p className="text-muted-foreground">
              View and interact with job descriptions stored in your database. Click "Generate" to create tailored resumes and cover letters.
            </p>
          </div>

          <DatabaseJobsList
            jobs={jobs}
            onRefresh={handleRefreshJobs}
            onGenerateResume={handleGenerateResume}
            onGenerateCoverLetter={handleGenerateCoverLetter}
            onDelete={handleDeleteJob}
            onToggleApplied={handleToggleApplied}
          />
        </div>
      </div>

      <Toaster />
    </div>
  );
}
