import { type PluginSurfaceProps, useSettings } from "@getpaseo/plugin/client";
import {
  Loading,
  ScrollView,
  SettingsCard,
  SettingsSection,
  SettingsSelect,
  SettingsSwitch,
  useToast,
} from "@getpaseo/plugin/client/ui";
import { useEffect } from "react";
import { Text, View } from "react-native";
import {
  type ComposerMode,
  type SplitSessionSettingsValues,
  splitSessionSettings,
  type SplitSizeOption,
} from "../shared/settings";
import { syncCachedSplitSettings } from "./split-actions";

const SPLIT_SIZE_OPTIONS: readonly { label: string; value: SplitSizeOption }[] = [
  { label: "40% (compact split)", value: "0.4" },
  { label: "50% (even split)", value: "0.5" },
  { label: "60% (wide split)", value: "0.6" },
];

const COMPOSER_MODE_OPTIONS: readonly { label: string; value: ComposerMode }[] = [
  { label: "Full (native agent composer)", value: "full" },
  { label: "Simple (message input only)", value: "simple" },
  { label: "Watch (read-only, preserves attention)", value: "readonly" },
];

export function SplitSessionSettingsScreen({ theme, layout }: PluginSurfaceProps) {
  const settings = useSettings(splitSessionSettings);
  const toast = useToast();

  useEffect(() => {
    if (settings.status === "ready") {
      syncCachedSplitSettings(settings.values);
    }
  }, [settings]);

  if (settings.status === "loading") {
    return <Loading />;
  }

  if (settings.status === "error" || settings.status === "invalid") {
    return (
      <View
        style={{
          flex: 1,
          padding: layout.compact ? 16 : 24,
          backgroundColor: theme.colors.surface0,
          gap: 8,
        }}
      >
        <Text style={{ color: theme.colors.statusDanger, fontSize: 13 }}>
          {settings.error}
        </Text>
      </View>
    );
  }

  const { values, revision } = settings;

  async function savePatch(patch: Partial<SplitSessionSettingsValues>) {
    const next: SplitSessionSettingsValues = { ...values, ...patch };
    syncCachedSplitSettings(next);
    const ok = await settings.save(next, revision);
    if (!ok && settings.saveError) {
      toast.error(settings.saveError);
    }
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.colors.surface0 }}
      contentContainerStyle={{
        padding: layout.compact ? 16 : 24,
        gap: 20,
      }}
    >
      <SettingsSection title="Split layout">
        <SettingsCard>
          <SettingsSelect
            label="Default split size"
            hint="Share of space allocated to newly opened right or bottom split panes."
            value={values.defaultSplitSize}
            options={SPLIT_SIZE_OPTIONS}
            disabled={settings.saving}
            onValueChange={(value) => {
              void savePatch({ defaultSplitSize: value });
            }}
          />
          <SettingsSelect
            label="Default composer mode"
            hint="Choose Full for all model and attachment controls, Simple for a text box, or Watch to monitor without clearing attention."
            value={values.defaultComposerMode}
            options={COMPOSER_MODE_OPTIONS}
            disabled={settings.saving}
            onValueChange={(value) => {
              void savePatch({ defaultComposerMode: value });
            }}
          />
        </SettingsCard>
      </SettingsSection>

      <SettingsSection title="Session picker defaults">
        <SettingsCard>
          <SettingsSwitch
            label="Show other workspaces only"
            hint="Hide sessions from the currently active workspace by default in the picker."
            value={values.otherWorkspacesOnly}
            disabled={settings.saving}
            onValueChange={(value) => {
              void savePatch({ otherWorkspacesOnly: value });
            }}
          />
          <SettingsSwitch
            label="Filter to active sessions"
            hint="Start the picker filtered to running or attention-requiring sessions."
            value={values.runningOnlyByDefault}
            disabled={settings.saving}
            onValueChange={(value) => {
              void savePatch({ runningOnlyByDefault: value });
            }}
          />
        </SettingsCard>
      </SettingsSection>
    </ScrollView>
  );
}
