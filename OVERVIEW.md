# Poby Split Session

Poby Split Session lets you open a live agent session from another Paseo workspace directly inside a right or bottom split pane of your current workspace.

## How it works

Paseo scopes built-in split panes to the active workspace. Poby Split Session registers a workspace panel that embeds any agent on the host using Paseo's native `AgentChat` component, so you can read streaming output, answer permission prompts, and send follow-up messages across two workspaces side by side without leaving your current workspace.

Each split pane updates its Paseo tab title with the source workspace and session name, remembers its selected session across app reloads, and includes a compact bar to switch composer modes (`Full`, `Simple`, or `Watch`), switch to another session in place, or jump to the source workspace.

## Setup

Requires Paseo 0.20.0 or later. Works on desktop, web, iOS, and Android clients connected to a Paseo daemon. No external accounts, tokens, or tools are required.

Once enabled, every workspace header displays two quick-split buttons (**Split** for splitting right and a bottom-split button beside it). You can also open splits from the Command Center, with keyboard shortcuts (`Mod+Alt+S` and `Mod+Alt+B`, customizable in Settings > Shortcuts), or by typing `/split [right|bottom] [query]` in a workspace composer.

## Capabilities, settings, data access, and limitations

Configurable in Settings > Plugins > Poby Split Session:

- Default split size (`40%`, `50%`, or `60%`) for newly created right or bottom panes.
- Default composer mode (`Full` with all model and attachment controls, `Simple` with a plain message box, or `Watch` for read-only monitoring that does not clear the agent's attention state).
- Default session picker filters (`Show other workspaces only` and `Filter to active sessions`).

Data access and limitations:

- The plugin reads active workspaces and agents on the connected Paseo host through Paseo's client APIs and stores only its four preference values in host plugin settings.
- The plugin makes no external network requests, runs no shell commands, and registers no agent tools or lifecycle hooks. Messages sent inside an embedded session go directly to that agent's configured provider through Paseo.
- Consistent with Paseo's embedded `AgentChat` behavior, the composer pill track (tasks, subagents, and composer pills) is not shown in the split pane, and running `/clear` in Full composer mode opens a fresh draft in the session's original workspace.
