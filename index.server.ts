import type { PluginServerContext } from "@getpaseo/plugin/server";
import { splitSessionSettings } from "./shared/settings";

export default function contribute(server: PluginServerContext) {
  server.registerSettings(splitSessionSettings);
  return () => {};
}
