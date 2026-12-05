import { RGBA, TabSelectRenderable, type OptimizedBuffer } from "@opentui/core";
import { extend, type TabSelectProps } from "@opentui/react";
import type { AgentStatus } from "../types.ts";
import { STATUS_COLOR } from "../lib/status.ts";

const STATUS_RGBA = Object.fromEntries(
  Object.entries(STATUS_COLOR).map(([status, hex]) => [status, RGBA.fromHex(hex)]),
) as Record<AgentStatus, RGBA>;

function isStatus(value: unknown): value is AgentStatus {
  return typeof value === "string" && value in STATUS_RGBA;
}

/**
 * <tab-select> that colors each tab's status icon. The stock renderable draws every label in a
 * single color, so after it paints we overdraw the label's first glyph (the status icon — labels
 * are "<icon> <name>", see tabLabel) using the color for the status stored in option.description.
 * Putting the icon first means it survives ellipsis truncation of long names.
 */
export class StatusTabSelectRenderable extends TabSelectRenderable {
  protected override renderSelf(buffer: OptimizedBuffer, deltaTime: number): void {
    super.renderSelf(buffer, deltaTime);
    // scrollOffset / maxVisibleTabs are private in the typings but plain fields at runtime.
    const { scrollOffset, maxVisibleTabs } = this as unknown as { scrollOffset: number; maxVisibleTabs: number };
    const [x, y] = this._paintOrigin(buffer);
    const width = this._paintWidth;
    const tabWidth = this.getTabWidth();
    const visible = this.options.slice(scrollOffset, scrollOffset + maxVisibleTabs);
    for (let i = 0; i < visible.length; i++) {
      const option = visible[i]!;
      const offset = i * tabWidth;
      // Need room for padding + icon inside the tab, and the tab must be on screen.
      if (offset + 2 > width || tabWidth < 3) break;
      if (!isStatus(option.description)) continue;
      const icon = option.name.charAt(0);
      if (!icon) continue;
      buffer.drawText(icon, x + offset + 1, y, STATUS_RGBA[option.description]);
    }
  }
}

// Same props as the built-in <tab-select>: the reconciler wires onChange/onSelect/focused via
// `instanceof TabSelectRenderable`, which this subclass satisfies.
declare module "@opentui/react/jsx-runtime" {
  namespace JSX {
    interface IntrinsicElements {
      "status-tab-select": TabSelectProps;
    }
  }
}

extend({ "status-tab-select": StatusTabSelectRenderable });
