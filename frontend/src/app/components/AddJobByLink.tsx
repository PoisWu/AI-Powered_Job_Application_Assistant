import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Link, Loader2 } from "lucide-react";
import { toast } from "sonner";

interface AddJobByLinkProps {
  onSubmit: (link: string) => Promise<void>;
}

export function AddJobByLink({ onSubmit }: AddJobByLinkProps) {
  const [isLoading, setIsLoading] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<{ link: string }>();

  const handleFormSubmit = async (data: { link: string }) => {
    setIsLoading(true);
    try {
      await onSubmit(data.link);
      toast.success("Job link submitted! Backend is processing...");
      reset();
    } catch (error) {
      toast.error("Failed to submit job link");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground">
          Paste a job posting URL and the backend will automatically fetch and parse the job description.
        </p>
      </div>

      <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="job-link">
            Job Posting URL <span className="text-red-500">*</span>
          </Label>
          <Input
            id="job-link"
            type="url"
            {...register("link", {
              required: "Job link is required",
              pattern: {
                value: /^https?:\/\/.+/,
                message: "Please enter a valid URL",
              },
            })}
            placeholder="https://www.linkedin.com/jobs/view/..."
            disabled={isLoading}
          />
          {errors.link && (
            <p className="text-sm text-red-500">{errors.link.message}</p>
          )}
        </div>

        <Button type="submit" className="w-full" disabled={isLoading}>
          {isLoading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Processing...
            </>
          ) : (
            <>
              <Link className="mr-2 h-4 w-4" />
              Submit Job Link
            </>
          )}
        </Button>
      </form>

      <div className="bg-muted p-4 rounded-lg">
        <p className="text-sm">
          <strong>How it works:</strong> The backend will fetch the job posting from the URL,
          extract relevant information (role, company, location, description), and save it to the database.
        </p>
      </div>
    </div>
  );
}
