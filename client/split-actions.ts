import type {
  PluginTabLocation,
  PluginTabPlacement,
  PluginWorkspaceLayout,
} from "@getpaseo/plugin/client";
import {
  DEFAULT_SPLIT_SESSION_SETTINGS,
  parseSplitSize,
  type SplitSessionSettingsValues,
  type SplitSide,
} from "../shared/settings";

const SESSION_PANEL_ID = "session";

let cachedSettings: SplitSessionSettingsValues = DEFAULT_SPLIT_SESSION_SETTINGS;

export function syncCachedSplitSettings(values: SplitSessionSettingsValues): void {
  cachedSettings = values;
}

export function getCachedSplitSettings(): SplitSessionSettingsValues {
  return cachedSettings;
}

export interface OpenSplitOptions {
  side: SplitSide;
  size?: number;
}

/**
 * Opens a specific agent session (from any workspace) inside a right or bottom split pane.
 * Because `session` defines `identity: (p) => p.agentId ? "agent:" + p.agentId : "picker"`,
 * opening the same agent twice focuses its existing split tab cleanly.
 */
export function openAgentInSplit(
  layout: PluginWorkspaceLayout,
  agentId: string,
  options: OpenSplitOptions,
): PluginTabLocation {
  const size = options.size ?? parseSplitSize(cachedSettings.defaultSplitSize);
  const placements = buildSplitPlacements(layout, options.side, size);
  const opened = openWithFallbacks(
    layout,
    { agentId, side: options.side },
    placements,
    "reveal",
  );
  layout.focus(opened.tabId);
  return opened;
}

/**
 * Opens a fresh right or bottom split pane showing the cross-workspace session picker.
 */
export function openPickerInSplit(
  layout: PluginWorkspaceLayout,
  options: OpenSplitOptions,
): PluginTabLocation {
  const size = options.size ?? parseSplitSize(cachedSettings.defaultSplitSize);
  const placements = buildSplitPlacements(layout, options.side, size);
  const opened = openWithFallbacks(
    layout,
    { side: options.side },
    placements,
    "new",
  );
  layout.focus(opened.tabId);
  return opened;
}

function buildSplitPlacements(
  layout: PluginWorkspaceLayout,
  side: SplitSide,
  size: number,
): PluginTabPlacement[] {
  const state = layout.get();
  const mainPanes = state.panes.filter((pane) => pane.kind === "main");
  const anchorPane =
    (state.focusedPaneId ? mainPanes.find((pane) => pane.id === state.focusedPaneId) : null) ??
    mainPanes[mainPanes.length - 1] ??
    null;

  if (!anchorPane) {
    return [{ type: "beside" }, { type: "focused" }];
  }

  return [
    { type: "split", paneId: anchorPane.id, side, size },
    { type: "beside" },
    { type: "focused" },
  ];
}

function openWithFallbacks(
  layout: PluginWorkspaceLayout,
  params: Record<string, string>,
  placements: readonly PluginTabPlacement[],
  intent: "reveal" | "new",
): PluginTabLocation {
  let lastError: unknown;
  for (const placement of placements) {
    try {
      return layout.open(
        { panelId: SESSION_PANEL_ID, params },
        { placement, intent },
      );
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error("Could not open split pane.");
}
