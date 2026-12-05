import type { AgentStatus } from "../types.ts";
import { COLORS } from "./theme.ts";

export const STATUS_ICON: Record<AgentStatus, string> = {
  running: "●",
  complete: "✓",
  error: "✗",
  stopped: "■",
};

export const STATUS_COLOR: Record<AgentStatus, string> = {
  running: COLORS.success,
  complete: COLORS.success,
  error: COLORS.error,
  stopped: COLORS.warning,
};

export const STATUS_LABEL: Record<AgentStatus, string> = {
  running: "Running",
  complete: "Complete",
  error: "Error",
  stopped: "Stopped",
};
