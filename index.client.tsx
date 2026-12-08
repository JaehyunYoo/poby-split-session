import type {
  PluginButtonRegistration,
  PluginClientContext,
} from "@getpaseo/plugin/client";
import type { SplitSide } from "./shared/settings";
import { SplitSessionSettingsScreen } from "./client/settings-screen";
import {
  openAgentInSplit,
  openPickerInSplit,
} from "./client/split-actions";
import {
  sessionPanelParamsSchema,
  SplitAgentSessionPanel,
} from "./client/split-session-panel";

function parseSplitArgs(rawArgs: string): { side: SplitSide; query: string } {
  const trimmed = rawArgs.trim();
  if (!trimmed) return { side: "right", query: "" };
  const parts = trimmed.split(/\s+/);
  const first = parts[0].toLowerCase();
  if (first === "down" || first === "bottom") {
    return { side: "bottom", query: parts.slice(1).join(" ").trim().toLowerCase() };
  }
  if (first === "right") {
    return { side: "right", query: parts.slice(1).join(" ").trim().toLowerCase() };
  }
  return { side: "right", query: trimmed.toLowerCase() };
}

export default function contribute(client: PluginClientContext) {
  let disposed = false;
  const headerButtons = new Map<
    string,
    { right: PluginButtonRegistration; bottom: PluginButtonRegistration }
  >();

  function attachHeaderButtons(workspaceId: string) {
    if (disposed || headerButtons.has(workspaceId)) return;

    const right = client.addHeaderButton({
      id: "split-session-right",
      workspaceId,
      button: {
        title: "Split session right",
        icon: "Columns2",
        label: "Split",
        behavior: {
          kind: "action",
          onPress() {
            openPickerInSplit(client.workspaceLayout(workspaceId), { side: "right" });
          },
        },
      },
    });

    const bottom = client.addHeaderButton({
      id: "split-session-bottom",
      workspaceId,
      button: {
        title: "Split session down",
        icon: "Rows2",
        behavior: {
          kind: "action",
          onPress() {
            openPickerInSplit(client.workspaceLayout(workspaceId), { side: "bottom" });
          },
        },
      },
    });

    headerButtons.set(workspaceId, { right, bottom });
  }

  function detachHeaderButtons(workspaceId: string) {
    const existing = headerButtons.get(workspaceId);
    if (!existing) return;
    existing.right.remove();
    existing.bottom.remove();
    headerButtons.delete(workspaceId);
  }

  // Register workspace panel with typed params and per-agent identity.
  const removeSessionPanel = client.addWorkspacePanel({
    id: "session",
    title: "Split Session",
    icon: "Columns2",
    locations: ["workspace", "explorer"],
    params: sessionPanelParamsSchema,
    identity: (params) => (params.agentId ? `agent:${params.agentId}` : "picker"),
    Component: SplitAgentSessionPanel,
  });

  // Register actions, keybindings (customizable in Settings > Shortcuts), and Command Center items.
  const removeActionRight = client.addAction({
    id: "split.right",
    title: "Split session right",
    icon: "Columns2",
    context: "workspace",
    run({ workspaceLayout }) {
      openPickerInSplit(workspaceLayout, { side: "right" });
    },
  });

  const removeActionBottom = client.addAction({
    id: "split.bottom",
    title: "Split session down",
    icon: "Rows2",
    context: "workspace",
    run({ workspaceLayout }) {
      openPickerInSplit(workspaceLayout, { side: "bottom" });
    },
  });

  const removeKeyRight = client.addKeybinding({
    action: "split.right",
    combo: "Mod+Alt+S",
  });

  const removeKeyBottom = client.addKeybinding({
    action: "split.bottom",
    combo: "Mod+Alt+B",
  });

  const removeCommandRight = client.addCommandCenterItem({
    id: "split-right-session",
    action: "split.right",
    keywords: ["split", "right", "session", "workspace", "pane", "cross-workspace"],
  });

  const removeCommandBottom = client.addCommandCenterItem({
    id: "split-bottom-session",
    action: "split.bottom",
    keywords: ["split", "bottom", "down", "session", "workspace", "pane", "cross-workspace"],
  });

  // Slash command: `/split [right|bottom] [query]`
  const removeSlash = client.addSlashCommand({
    name: "split",
    description: "Open a session from another workspace in a right or bottom split pane",
    argumentHint: "[right|bottom] [workspace or session query]",
    context: "workspace",
    async onSubmit({ args, paseo, workspace, workspaceLayout }) {
      const { side, query } = parseSplitArgs(args);
      if (!query) {
        openPickerInSplit(workspaceLayout, { side });
        return;
      }

      try {
        const [{ entries: workspaces }, { entries: agents }] = await Promise.all([
          paseo.workspaces.list(),
          paseo.agents.list(),
        ]);

        const workspaceMap = new Map(workspaces.map((w) => [w.id, w]));
        const matches = agents.filter((entry) => {
          const agent = entry.agent;
          if (agent.background || agent.status === "closed") return false;
          if (agent.workspaceId === workspace.id) return false;
          const ws = agent.workspaceId ? workspaceMap.get(agent.workspaceId) : undefined;
          const haystack = [
            agent.title ?? "",
            agent.provider,
            agent.cwd,
            ws?.projectDisplayName ?? "",
            ws?.title ?? "",
            ws?.name ?? "",
            ws?.workspaceDirectory ?? "",
          ]
            .join(" ")
            .toLowerCase();
          return haystack.includes(query);
        });

        if (matches.length === 1) {
          openAgentInSplit(workspaceLayout, matches[0].agent.id, { side });
          return;
        }
      } catch {
        // Fall through to interactive picker.
      }

      openPickerInSplit(workspaceLayout, { side });
    },
  });

  // Register plugin settings screen under Settings > Plugins > Poby Split Session.
  const removeSettings = client.addSettingsScreen({
    id: "settings",
    title: "Poby Split Session",
    icon: "Columns2",
    Component: SplitSessionSettingsScreen,
  });

  // Attach Split Right & Split Down header buttons to every active workspace.
  const unsubscribeWorkspaces = client.paseo.workspaces.subscribe((update) => {
    if (update.kind === "upsert") {
      if (!update.workspace.background) {
        attachHeaderButtons(update.workspace.id);
      }
    } else if (update.kind === "remove") {
      detachHeaderButtons(update.id);
    }
  });

  let workspaceListSubscription: { release(): Promise<void> } | null = null;
  void client.paseo.workspaces
    .list({ subscribe: {} })
    .then((result) => {
      if (disposed) {
        void result.subscription.release();
        return;
      }
      workspaceListSubscription = result.subscription;
      for (const ws of result.entries) {
        if (!ws.background) {
          attachHeaderButtons(ws.id);
        }
      }
    })
    .catch((error) => {
      console.warn("[poby-split-session] Failed to list workspaces:", error);
    });

  return async () => {
    disposed = true;
    unsubscribeWorkspaces();
    if (workspaceListSubscription) {
      await workspaceListSubscription.release().catch(() => {});
    }
    for (const pair of headerButtons.values()) {
      pair.right.remove();
      pair.bottom.remove();
    }
    headerButtons.clear();
    removeSettings();
    removeSlash();
    removeCommandBottom();
    removeCommandRight();
    removeKeyBottom();
    removeKeyRight();
    removeActionBottom();
    removeActionRight();
    removeSessionPanel();
  };
}
