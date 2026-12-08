import type { PluginAgentSnapshot, PluginTheme } from "@getpaseo/plugin";
import {
  type AgentRef,
  useAgent,
  useAgents,
  useSettings,
  useWorkspace,
} from "@getpaseo/plugin/client";
import { Icon, ProviderIcon, ScrollView, TextInput } from "@getpaseo/plugin/client/ui";
import { useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import {
  DEFAULT_SPLIT_SESSION_SETTINGS,
  splitSessionSettings,
} from "../shared/settings";
import { syncCachedSplitSettings } from "./split-actions";

export interface SessionPickerViewProps {
  theme: PluginTheme;
  compact: boolean;
  hostId: string;
  workspaceId: string;
  onSelectAgent: (agentId: string) => void;
  onCancel?: () => void;
}

function statusPriority(agent: PluginAgentSnapshot): number {
  if (agent.requiresAttention) return 0;
  if (agent.status === "running" || agent.status === "initializing") return 1;
  if (agent.status === "error") return 2;
  if (agent.status === "idle") return 3;
  return 4;
}

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - Date.parse(iso);
  if (!Number.isFinite(diffMs) || diffMs < 0) return "";
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  return `${days}d`;
}

function statusMeta(
  agent: Pick<PluginAgentSnapshot, "status" | "requiresAttention" | "attentionReason">,
  theme: PluginTheme,
): { label: string; color: string } {
  if (agent.requiresAttention) {
    if (agent.attentionReason === "permission") {
      return { label: "Needs approval", color: theme.colors.statusWarning };
    }
    if (agent.attentionReason === "error") {
      return { label: "Error", color: theme.colors.statusDanger };
    }
    return { label: "Needs attention", color: theme.colors.statusWarning };
  }
  switch (agent.status) {
    case "running":
    case "initializing":
      return { label: "Running", color: theme.colors.statusSuccess };
    case "error":
      return { label: "Error", color: theme.colors.statusDanger };
    case "idle":
      return { label: "Idle", color: theme.colors.foregroundMuted };
    case "closed":
      return { label: "Closed", color: theme.colors.foregroundMuted };
    default:
      return { label: "Idle", color: theme.colors.foregroundMuted };
  }
}

interface AgentRowProps {
  agentRef: AgentRef;
  theme: PluginTheme;
  onSelect: (agentId: string) => void;
}

function AgentRow({ agentRef, theme, onSelect }: AgentRowProps) {
  const agent = useAgent(agentRef, (a) => ({
    id: a.id,
    title: a.title,
    provider: a.provider,
    model: a.model,
    status: a.status,
    requiresAttention: a.requiresAttention,
    attentionReason: a.attentionReason,
    lastActivityAt: a.lastActivityAt,
  }));

  if (!agent) return null;

  const displayTitle = agent.title?.trim() || `${agent.provider} · ${agent.id.slice(0, 8)}`;
  const meta = statusMeta(agent, theme);
  const relTime = formatRelativeTime(agent.lastActivityAt);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Open ${displayTitle} in split pane`}
      onPress={() => onSelect(agent.id)}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingVertical: 8,
        paddingHorizontal: 10,
        borderRadius: 8,
        backgroundColor: pressed ? theme.colors.surface2 : theme.colors.surface1,
        borderWidth: 1,
        borderColor: theme.colors.border,
      })}
    >
      <View style={{ position: "relative" }}>
        <ProviderIcon provider={agent.provider} size={18} />
        <View
          style={{
            position: "absolute",
            right: -2,
            bottom: -2,
            width: 8,
            height: 8,
            borderRadius: 4,
            backgroundColor: meta.color,
            borderWidth: 1.5,
            borderColor: theme.colors.surface1,
          }}
        />
      </View>

      <View style={{ flex: 1, minWidth: 0 }}>
        <Text
          numberOfLines={1}
          style={{
            color: theme.colors.foreground,
            fontSize: 13,
            fontWeight: agent.status === "running" || agent.requiresAttention ? "600" : "500",
          }}
        >
          {displayTitle}
        </Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 }}>
          <Text style={{ color: meta.color, fontSize: 11, fontWeight: "500" }}>
            {meta.label}
          </Text>
          {agent.model ? (
            <Text
              numberOfLines={1}
              style={{ color: theme.colors.foregroundMuted, fontSize: 11, flexShrink: 1 }}
            >
              · {agent.model}
            </Text>
          ) : null}
          {relTime ? (
            <Text style={{ color: theme.colors.foregroundMuted, fontSize: 11 }}>
              · {relTime}
            </Text>
          ) : null}
        </View>
      </View>

      <Icon name="ChevronRight" size={14} color={theme.colors.foregroundMuted} />
    </Pressable>
  );
}

interface WorkspaceGroupProps {
  workspaceId: string;
  currentWorkspaceId: string;
  agentRefs: readonly AgentRef[];
  searchQuery: string;
  theme: PluginTheme;
  onSelect: (agentId: string) => void;
}

function WorkspaceGroup({
  workspaceId,
  currentWorkspaceId,
  agentRefs,
  searchQuery,
  theme,
  onSelect,
}: WorkspaceGroupProps) {
  const workspace = useWorkspace(workspaceId, (w) => ({
    projectDisplayName: w.projectDisplayName,
    title: w.title,
    name: w.name,
    branch: w.branch,
  }));

  const isCurrent = workspaceId === currentWorkspaceId;
  const projectLabel = workspace?.projectDisplayName ?? "Workspace";
  const wsTitle = workspace?.title || workspace?.name || "";
  const showWsTitle =
    wsTitle.length > 0 && wsTitle.toLowerCase() !== projectLabel.toLowerCase();

  const q = searchQuery.trim().toLowerCase();
  const workspaceMatched =
    q.length === 0 ||
    projectLabel.toLowerCase().includes(q) ||
    wsTitle.toLowerCase().includes(q) ||
    (workspace?.branch?.toLowerCase().includes(q) ?? false);

  return (
    <WorkspaceGroupAgents
      agentRefs={agentRefs}
      agentQuery={workspaceMatched ? "" : q}
      projectLabel={projectLabel}
      wsTitle={showWsTitle ? wsTitle : null}
      branch={workspace?.branch ?? null}
      isCurrent={isCurrent}
      theme={theme}
      onSelect={onSelect}
    />
  );
}

function WorkspaceGroupAgents({
  agentRefs,
  agentQuery,
  projectLabel,
  wsTitle,
  branch,
  isCurrent,
  theme,
  onSelect,
}: {
  agentRefs: readonly AgentRef[];
  agentQuery: string;
  projectLabel: string;
  wsTitle: string | null;
  branch: string | null;
  isCurrent: boolean;
  theme: PluginTheme;
  onSelect: (agentId: string) => void;
}) {
  const matchingRefs = useAgents(
    useMemo(
      () => ({
        where: (agent: PluginAgentSnapshot) => {
          if (!agentRefs.some((ref) => ref.id === agent.id)) return false;
          if (!agentQuery) return true;
          const haystack = [agent.title ?? "", agent.provider, agent.cwd, agent.model ?? ""]
            .join(" ")
            .toLowerCase();
          return haystack.includes(agentQuery);
        },
        orderBy: (a: PluginAgentSnapshot, b: PluginAgentSnapshot) => {
          const prio = statusPriority(a) - statusPriority(b);
          if (prio !== 0) return prio;
          return Date.parse(b.lastActivityAt) - Date.parse(a.lastActivityAt);
        },
      }),
      [agentRefs, agentQuery],
    ),
  );

  if (matchingRefs.length === 0) return null;

  return (
    <View style={{ marginBottom: 14 }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 6,
          paddingHorizontal: 4,
          marginBottom: 6,
        }}
      >
        <Icon name="FolderGit2" size={12} color={theme.colors.foregroundMuted} />
        <Text
          numberOfLines={1}
          style={{
            color: theme.colors.foregroundMuted,
            fontSize: 11,
            fontWeight: "600",
            flexShrink: 1,
          }}
        >
          {projectLabel}
          {wsTitle ? ` / ${wsTitle}` : ""}
        </Text>
        {branch ? (
          <Text
            numberOfLines={1}
            style={{ color: theme.colors.foregroundMuted, fontSize: 10, opacity: 0.8 }}
          >
            ({branch})
          </Text>
        ) : null}
        {isCurrent ? (
          <View
            style={{
              paddingHorizontal: 5,
              paddingVertical: 1,
              borderRadius: 4,
              backgroundColor: theme.colors.surface2,
            }}
          >
            <Text style={{ color: theme.colors.foregroundMuted, fontSize: 10 }}>Current</Text>
          </View>
        ) : null}
      </View>

      <View style={{ gap: 6 }}>
        {matchingRefs.map((ref) => (
          <AgentRow key={ref.key} agentRef={ref} theme={theme} onSelect={onSelect} />
        ))}
      </View>
    </View>
  );
}

function FilterChip({
  label,
  active,
  theme,
  onPress,
}: {
  label: string;
  active: boolean;
  theme: PluginTheme;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={{
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 999,
        backgroundColor: active ? theme.colors.accent : theme.colors.surface1,
        borderWidth: 1,
        borderColor: active ? theme.colors.accent : theme.colors.border,
      }}
    >
      <Text
        style={{
          color: active ? theme.colors.accentForeground : theme.colors.foregroundMuted,
          fontSize: 11,
          fontWeight: "600",
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function SessionPickerView({
  theme,
  compact,
  hostId,
  workspaceId,
  onSelectAgent,
  onCancel,
}: SessionPickerViewProps) {
  const settingsState = useSettings(splitSessionSettings);
  const defaults =
    settingsState.status === "ready" ? settingsState.values : DEFAULT_SPLIT_SESSION_SETTINGS;

  useEffect(() => {
    if (settingsState.status === "ready") {
      syncCachedSplitSettings(settingsState.values);
    }
  }, [settingsState]);

  const [search, setSearch] = useState("");
  const [otherOnly, setOtherOnly] = useState(defaults.otherWorkspacesOnly);
  const [runningOnly, setRunningOnly] = useState(defaults.runningOnlyByDefault);
  const [didSyncDefaults, setDidSyncDefaults] = useState(settingsState.status === "ready");

  useEffect(() => {
    if (!didSyncDefaults && settingsState.status === "ready") {
      setOtherOnly(settingsState.values.otherWorkspacesOnly);
      setRunningOnly(settingsState.values.runningOnlyByDefault);
      setDidSyncDefaults(true);
    }
  }, [didSyncDefaults, settingsState]);

  const groups = useAgents(
    useMemo(
      () => ({
        hosts: [hostId],
        where: (agent: PluginAgentSnapshot) => {
          if (agent.background || agent.status === "closed") return false;
          if (otherOnly && agent.workspaceId === workspaceId) return false;
          if (
            runningOnly &&
            agent.status !== "running" &&
            agent.status !== "initializing" &&
            !agent.requiresAttention
          ) {
            return false;
          }
          return true;
        },
        orderBy: (a: PluginAgentSnapshot, b: PluginAgentSnapshot) => {
          const prio = statusPriority(a) - statusPriority(b);
          if (prio !== 0) return prio;
          return Date.parse(b.lastActivityAt) - Date.parse(a.lastActivityAt);
        },
        groupBy: (agent: PluginAgentSnapshot) => agent.workspaceId,
      }),
      [hostId, otherOnly, runningOnly, workspaceId],
    ),
  );

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: theme.colors.surface0,
        padding: compact ? 14 : 18,
        gap: 12,
      }}
    >
      {/* Header */}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Icon name="Columns2" size={16} color={theme.colors.accent} />
          <Text style={{ color: theme.colors.foreground, fontSize: 15, fontWeight: "600" }}>
            Open session in split pane
          </Text>
        </View>
        {onCancel ? (
          <Pressable
            accessibilityRole="button"
            onPress={onCancel}
            style={{
              paddingHorizontal: 8,
              paddingVertical: 4,
              borderRadius: 6,
              backgroundColor: theme.colors.surface1,
              borderWidth: 1,
              borderColor: theme.colors.border,
            }}
          >
            <Text style={{ color: theme.colors.foregroundMuted, fontSize: 12 }}>Back</Text>
          </Pressable>
        ) : null}
      </View>

      {/* Search bar */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          paddingHorizontal: 10,
          paddingVertical: 8,
          borderRadius: 8,
          backgroundColor: theme.colors.surface1,
          borderWidth: 1,
          borderColor: theme.colors.border,
        }}
      >
        <Icon name="Search" size={14} color={theme.colors.foregroundMuted} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Filter by workspace, branch, provider, or session..."
          placeholderTextColor={theme.colors.foregroundMuted}
          autoFocus={!compact}
          style={{
            flex: 1,
            color: theme.colors.foreground,
            fontSize: 13,
            padding: 0,
          }}
        />
        {search.length > 0 ? (
          <Pressable accessibilityRole="button" onPress={() => setSearch("")}>
            <Icon name="X" size={13} color={theme.colors.foregroundMuted} />
          </Pressable>
        ) : null}
      </View>

      {/* Filter chips */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <FilterChip
          label="Other workspaces only"
          active={otherOnly}
          theme={theme}
          onPress={() => setOtherOnly((v) => !v)}
        />
        <FilterChip
          label="Active / needs attention"
          active={runningOnly}
          theme={theme}
          onPress={() => setRunningOnly((v) => !v)}
        />
      </View>

      {/* Grouped session list */}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 16 }}>
        {groups.length === 0 ? (
          <View style={{ paddingVertical: 40, alignItems: "center", gap: 8 }}>
            <Icon name="Columns2" size={24} color={theme.colors.foregroundMuted} />
            <Text style={{ color: theme.colors.foregroundMuted, fontSize: 13, fontWeight: "500" }}>
              No matching sessions
            </Text>
            <Text
              style={{
                color: theme.colors.foregroundMuted,
                fontSize: 12,
                textAlign: "center",
                opacity: 0.8,
              }}
            >
              {runningOnly
                ? "Turn off the active filter to view idle sessions."
                : "Start an agent session in another workspace to open it side by side."}
            </Text>
          </View>
        ) : (
          groups.map((group) => (
            <WorkspaceGroup
              key={group.key}
              workspaceId={group.key}
              currentWorkspaceId={workspaceId}
              agentRefs={group.items}
              searchQuery={search}
              theme={theme}
              onSelect={onSelectAgent}
            />
          ))
        )}
      </ScrollView>
    </View>
  );
}
