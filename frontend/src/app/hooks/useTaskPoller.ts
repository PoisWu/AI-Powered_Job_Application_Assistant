import { useCallback, useEffect, useRef, useState } from "react";

export type TaskStatus = "pending" | "running" | "done" | "error";

export interface TaskState {
  status: TaskStatus;
  result: Record<string, unknown> | null;
  error: string | null;
}

/**
 * Polls GET /api/tasks/{taskId} every 2 s until the task reaches a
 * terminal state ("done" or "error"), then stops automatically.
 *
 * Returns `null` while no taskId is set.
 */
export function useTaskPoller(taskId: string | null): TaskState | null {
  const [state, setState] = useState<TaskState | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stop = useCallback(() => {
    if (intervalRef.current !== null) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!taskId) {
      stop();
      setState(null);
      return;
    }

    // Reset state when a new task is started
    setState({ status: "pending", result: null, error: null });

    const poll = async () => {
      try {
        const res = await fetch(`/api/tasks/${taskId}`);
        if (!res.ok) return;
        const data: TaskState = await res.json();
        setState(data);
        if (data.status === "done" || data.status === "error") {
          stop();
        }
      } catch {
        // Network error — keep polling
      }
    };

    poll(); // immediate first check
    intervalRef.current = setInterval(poll, 2000);

    return stop;
  }, [taskId, stop]);

  return state;
}
