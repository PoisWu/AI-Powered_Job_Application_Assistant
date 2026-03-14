import { useForm } from "react-hook-form";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import { Label } from "./ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { PlusCircle } from "lucide-react";

export interface JobFormData {
  role: string;
  company: string;
  location: string;
  link: string;
  apply_method: string;
  description: string;
  summarize_job_description: string;
  recruiter_link: string;
}

interface JobFormProps {
  onSubmit: (data: JobFormData) => void;
}

export function JobForm({ onSubmit }: JobFormProps) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<JobFormData>();

  const handleFormSubmit = (data: JobFormData) => {
    onSubmit(data);
    reset();
  };

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground">
          Manually enter all job details if you prefer complete control over the data.
        </p>
      </div>

      <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="role">
              Role <span className="text-red-500">*</span>
            </Label>
            <Input
              id="role"
              {...register("role", { required: "Role is required" })}
              placeholder="e.g., Senior Software Engineer"
            />
            {errors.role && (
              <p className="text-sm text-red-500">{errors.role.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="company">
              Company <span className="text-red-500">*</span>
            </Label>
            <Input
              id="company"
              {...register("company", { required: "Company is required" })}
              placeholder="e.g., Tech Corp"
            />
            {errors.company && (
              <p className="text-sm text-red-500">{errors.company.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="location">Location</Label>
            <Input
              id="location"
              {...register("location")}
              placeholder="e.g., Remote, San Francisco, CA"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="link">
              Job Link <span className="text-red-500">*</span>
            </Label>
            <Input
              id="link"
              type="url"
              {...register("link", {
                required: "Job link is required",
                pattern: {
                  value: /^https?:\/\/.+/,
                  message: "Please enter a valid URL",
                },
              })}
              placeholder="https://..."
            />
            {errors.link && (
              <p className="text-sm text-red-500">{errors.link.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="apply_method">Apply Method</Label>
            <Input
              id="apply_method"
              {...register("apply_method")}
              placeholder="e.g., LinkedIn, Company Website, Email"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="recruiter_link">Recruiter Link</Label>
            <Input
              id="recruiter_link"
              {...register("recruiter_link")}
              placeholder="LinkedIn profile or contact info"
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="description">
            Job Description <span className="text-red-500">*</span>
          </Label>
          <Textarea
            id="description"
            {...register("description", {
              required: "Job description is required",
            })}
            placeholder="Paste the full job description here..."
            rows={8}
          />
          {errors.description && (
            <p className="text-sm text-red-500">
              {errors.description.message}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="summarize_job_description">
            Summary (Optional)
          </Label>
          <Textarea
            id="summarize_job_description"
            {...register("summarize_job_description")}
            placeholder="Optional: Add a brief summary of the job"
            rows={3}
          />
        </div>

        <Button type="submit" className="w-full">
          <PlusCircle className="mr-2 h-4 w-4" />
          Add Job to Database
        </Button>
      </form>
    </div>
  );
}
