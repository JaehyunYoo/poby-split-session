import type { PluginAgentSnapshot, PluginTheme } from "@getpaseo/plugin";
import {
  type PluginPanelProps,
  useAgent,
  useSettings,
  useTabState,
  useWorkspace,
} from "@getpaseo/plugin/client";
import {
  AgentChat,
  type AgentChatComposer,
  Icon,
  ProviderIcon,
} from "@getpaseo/plugin/client/ui";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { z } from "zod";
import {
  type ComposerMode,
  composerModeSchema,
  DEFAULT_SPLIT_SESSION_SETTINGS,
  splitSessionSettings,
  splitSideSchema,
} from "../shared/settings";
import { SessionPickerView } from "./session-picker";
import { syncCachedSplitSettings } from "./split-actions";

export const sessionPanelParamsSchema = z.object({
  agentId: z.string().optional(),
  side: splitSideSchema.optional(),
});

export type SessionPanelParams = z.infer<typeof sessionPanelParamsSchema>;

const tabStateSchema = z.object({
  agentId: z.string().nullable(),
  composerMode: composerModeSchema.nullable(),
});

const DEFAULT_TAB_STATE: z.infer<typeof tabStateSchema> = {
  agentId: null,
  composerMode: null,
};

const COMPOSER_OPTIONS: readonly { id: ComposerMode; label: string }[] = [
  { id: "full", label: "Full" },
  { id: "simple", label: "Simple" },
  { id: "readonly", label: "Watch" },
];

function toAgentChatComposer(mode: ComposerMode): false | AgentChatComposer {
  switch (mode) {
    case "full":
      return { controls: "all" };
    case "simple":
      return { controls: "none", placeholder: "Message this session..." };
    case "readonly":
      return false;
  }
}

function statusMeta(
  agent: Pick<PluginAgentSnapshot, "status" | "requiresAttention" | "attentionReason">,
  theme: PluginTheme,
): { label: string; color: string } {
  if (agent.requiresAttention) {
    if (agent.attentionReason === "permission") {
      return { label: "Approval", color: theme.colors.statusWarning };
    }
    if (agent.attentionReason === "error") {
      return { label: "Error", color: theme.colors.statusDanger };
    }
    return { label: "Attention", color: theme.colors.statusWarning };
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

export function SplitAgentSessionPanel({
  theme,
  host,
  layout,
  navigation,
  workspaceId,
  params,
  revision,
  tab,
}: PluginPanelProps<SessionPanelParams>) {
  const settingsState = useSettings(splitSessionSettings);
  const settings =
    settingsState.status === "ready" ? settingsState.values : DEFAULT_SPLIT_SESSION_SETTINGS;

  useEffect(() => {
    if (settingsState.status === "ready") {
      syncCachedSplitSettings(settingsState.values);
    }
  }, [settingsState]);

  const [tabState, setTabState] = useTabState(tab, tabStateSchema, DEFAULT_TAB_STATE);
  const [showSwitcher, setShowSwitcher] = useState(false);

  const activeAgentId = tabState.agentId ?? params.agentId ?? null;
  const composerMode: ComposerMode = tabState.composerMode ?? settings.defaultComposerMode;

  // Apply explicit params.agentId whenever the tab is opened or retargeted.
  useEffect(() => {
    if (params.agentId && params.agentId !== tabState.agentId) {
      setTabState({ ...tabState, agentId: params.agentId });
      setShowSwitcher(false);
    }
  }, [params.agentId, revision]);

  const targetAgent = useAgent(activeAgentId ?? "", (a) => ({
    id: a.id,
    title: a.title,
    provider: a.provider,
    workspaceId: a.workspaceId,
    status: a.status,
    requiresAttention: a.requiresAttention,
    attentionReason: a.attentionReason,
  }));

  const targetWorkspace = useWorkspace(targetAgent?.workspaceId ?? "", (w) => ({
    projectDisplayName: w.projectDisplayName,
    title: w.title,
    name: w.name,
  }));

  const wsName =
    targetWorkspace?.projectDisplayName ||
    targetWorkspace?.title ||
    targetWorkspace?.name ||
    null;
  const sessionTitle =
    targetAgent?.title?.trim() ||
    (targetAgent
      ? `${targetAgent.provider} · ${targetAgent.id.slice(0, 8)}`
      : activeAgentId
        ? activeAgentId.slice(0, 8)
        : null);

  // Dynamically update Paseo's tab header with `[workspace] session title`.
  const { setTitle } = tab;
  useEffect(() => {
    if (!activeAgentId || showSwitcher) {
      setTitle("Split Session");
      return;
    }
    const label = wsName && sessionTitle
      ? `[${wsName}] ${sessionTitle}`
      : sessionTitle ?? "Split Session";
    setTitle(label);
  }, [activeAgentId, sessionTitle, setTitle, showSwitcher, wsName]);

  function handleSelectAgent(selectedAgentId: string) {
    setTabState({ ...tabState, agentId: selectedAgentId });
    setShowSwitcher(false);
  }

  function handleSelectComposerMode(nextMode: ComposerMode) {
    setTabState({ ...tabState, composerMode: nextMode });
  }

  if (!activeAgentId || showSwitcher) {
    return (
      <SessionPickerView
        theme={theme}
        compact={layout.compact}
        hostId={host.id}
        workspaceId={workspaceId}
        onSelectAgent={handleSelectAgent}
        onCancel={activeAgentId ? () => setShowSwitcher(false) : undefined}
      />
    );
  }

  const badge = targetAgent ? statusMeta(targetAgent, theme) : null;

  return (
    <View style={{ flex: 1, minHeight: 0, backgroundColor: theme.colors.surface0 }}>
      {/* Compact split-session header bar */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          paddingHorizontal: 10,
          paddingVertical: 7,
          borderBottomWidth: 1,
          borderColor: theme.colors.border,
          backgroundColor: theme.colors.surface1,
        }}
      >
        {targetAgent?.provider ? <ProviderIcon provider={targetAgent.provider} size={15} /> : null}

        {wsName ? (
          <View
            style={{
              paddingHorizontal: 6,
              paddingVertical: 2,
              borderRadius: 5,
              backgroundColor: theme.colors.surface2,
              borderWidth: 1,
              borderColor: theme.colors.border,
            }}
          >
            <Text style={{ color: theme.colors.foreground, fontSize: 11, fontWeight: "600" }}>
              {wsName}
            </Text>
          </View>
        ) : null}

        <Text
          numberOfLines={1}
          style={{
            flex: 1,
            minWidth: 0,
            color: theme.colors.foreground,
            fontSize: 12,
            fontWeight: "600",
          }}
        >
          {sessionTitle}
        </Text>

        {badge ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <View
              style={{
                width: 7,
                height: 7,
                borderRadius: 4,
                backgroundColor: badge.color,
              }}
            />
            {!layout.compact ? (
              <Text style={{ color: badge.color, fontSize: 11, fontWeight: "500" }}>
                {badge.label}
              </Text>
            ) : null}
          </View>
        ) : null}

        {/* Composer mode selector: Full / Simple / Watch */}
        {!layout.compact ? (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              padding: 2,
              borderRadius: 6,
              backgroundColor: theme.colors.surface0,
              borderWidth: 1,
              borderColor: theme.colors.border,
            }}
          >
            {COMPOSER_OPTIONS.map((opt) => {
              const active = composerMode === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Composer mode: ${opt.label}`}
                  onPress={() => handleSelectComposerMode(opt.id)}
                  style={{
                    paddingHorizontal: 6,
                    paddingVertical: 2,
                    borderRadius: 4,
                    backgroundColor: active ? theme.colors.surface2 : "transparent",
                  }}
                >
                  <Text
                    style={{
                      color: active ? theme.colors.foreground : theme.colors.foregroundMuted,
                      fontSize: 10,
                      fontWeight: active ? "600" : "400",
                    }}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        {/* Switch session */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Switch session"
          onPress={() => setShowSwitcher(true)}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 4,
            paddingHorizontal: 7,
            paddingVertical: 4,
            borderRadius: 6,
            backgroundColor: theme.colors.surface2,
            borderWidth: 1,
            borderColor: theme.colors.border,
          }}
        >
          <Icon name="ArrowLeftRight" size={12} color={theme.colors.foregroundMuted} />
          {!layout.compact ? (
            <Text style={{ color: theme.colors.foregroundMuted, fontSize: 11 }}>Switch</Text>
          ) : null}
        </Pressable>

        {/* Jump to source workspace */}
        {navigation ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open in original workspace"
            onPress={() => navigation.openAgent({ agentId: activeAgentId })}
            style={{
              padding: 5,
              borderRadius: 6,
              backgroundColor: theme.colors.surface2,
              borderWidth: 1,
              borderColor: theme.colors.border,
            }}
          >
            <Icon name="ArrowUpRight" size={12} color={theme.colors.foregroundMuted} />
          </Pressable>
        ) : null}
      </View>

      {/* Native Paseo AgentChat */}
      <View style={{ flex: 1, minHeight: 0 }}>
        {typeof AgentChat === "function" ? (
          <AgentChat
            agentId={activeAgentId}
            hostId={host.id}
            composer={toAgentChatComposer(composerMode)}
          />
        ) : (
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 8 }}>
            <Icon name="AlertCircle" size={20} color={theme.colors.foregroundMuted} />
            <Text style={{ color: theme.colors.foreground, fontSize: 13, fontWeight: "600" }}>
              Paseo 0.20.0 or later is required
            </Text>
            <Text style={{ color: theme.colors.foregroundMuted, fontSize: 12, textAlign: "center" }}>
              Update the Paseo app to render embedded agent sessions inside split panes.
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}
