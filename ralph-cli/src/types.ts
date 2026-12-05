/** A PRD discovered in the PRD directory (a subdirectory containing project.md). */
export interface Prd {
  /** Directory name, used as the display name. */
  name: string;
  /** Absolute path to the PRD directory. */
  dir: string;
  /** Absolute path to project.md. */
  projectFile: string;
  /** Absolute path to progress.md (may not exist yet). */
  progressFile: string;
}
