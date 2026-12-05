import type { AgentStatus } from "../types.ts";

export const STATUS_ICON: Record<AgentStatus, string> = {
  running: "●",
  complete: "✓",
  error: "✗",
  stopped: "■",
};

export const STATUS_COLOR: Record<AgentStatus, string> = {
  running: "#22c55e",
  complete: "#22c55e",
  error: "#ef4444",
  stopped: "#eab308",
};

export const STATUS_LABEL: Record<AgentStatus, string> = {
  running: "Running",
  complete: "Complete",
  error: "Error",
  stopped: "Stopped",
};
