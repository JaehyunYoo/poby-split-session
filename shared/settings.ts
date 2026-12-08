import { defineSettings } from "@getpaseo/plugin";
import { z } from "zod";

export const splitSideSchema = z.enum(["right", "bottom"]);
export type SplitSide = z.infer<typeof splitSideSchema>;

export const splitSizeOptionSchema = z.enum(["0.4", "0.5", "0.6"]);
export type SplitSizeOption = z.infer<typeof splitSizeOptionSchema>;

export const composerModeSchema = z.enum(["full", "simple", "readonly"]);
export type ComposerMode = z.infer<typeof composerModeSchema>;

export const splitSessionSettings = defineSettings({
  id: "split-session",
  scope: "host",
  version: 1,
  schema: z.object({
    defaultSplitSize: splitSizeOptionSchema.default("0.5"),
    defaultComposerMode: composerModeSchema.default("full"),
    otherWorkspacesOnly: z.boolean().default(true),
    runningOnlyByDefault: z.boolean().default(false),
  }),
});

export type SplitSessionSettingsValues = z.infer<typeof splitSessionSettings.schema>;

export const DEFAULT_SPLIT_SESSION_SETTINGS: SplitSessionSettingsValues = {
  defaultSplitSize: "0.5",
  defaultComposerMode: "full",
  otherWorkspacesOnly: true,
  runningOnlyByDefault: false,
};

export function parseSplitSize(value: SplitSizeOption): number {
  const num = Number(value);
  return Number.isFinite(num) && num >= 0.1 && num <= 0.9 ? num : 0.5;
}
