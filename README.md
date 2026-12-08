# Poby Split Session

A [Paseo](https://paseo.sh) plugin that opens any live agent session from another workspace directly inside a right or bottom split pane of your current workspace—without switching screens or leaving your active task.

![Poby Split Session preview](assets/screenshot.png)

## Features

- **One-click Split Right & Split Down**: Dedicated header buttons in every workspace open a split pane immediately on the right or bottom.
- **Native Paseo `AgentChat`**: Renders the other workspace's real Paseo conversation UI—streaming replies, tool calls, permissions, model/mode/thinking controls, file attachments, and synced drafts.
- **Composer Mode Switcher**: Toggle any split pane between **Full** (all agent controls), **Simple** (plain text box), and **Watch** (read-only monitoring that preserves unread attention badges).
- **Dynamic Tab Titles & Persistence**: Each split tab shows `[workspace] session title` in Paseo's tab bar and restores its session across reloads.
- **Keyboard Shortcuts, Command Center & `/split`**:
  - `Mod+Alt+S` — Split session right (customizable in **Settings → Shortcuts**)
  - `Mod+Alt+B` — Split session down
  - Command Center (`⌘K` / `Ctrl+K`) — *Split session right* / *Split session down*
  - Slash command — `/split [right|bottom] [workspace or session query]`
- **Host-Synced Settings**: Configure default split size (`40%` / `50%` / `60%`), default composer mode, and picker filters in **Settings → Plugins → Poby Split Session**.

## Requirements

- Paseo `>= 0.20.0`

## Installation

### From the Paseo plugin registry (after publication)

```bash
paseo plugin add JaehyunYoo/poby-split-session
```

### Direct Git installation

```bash
paseo plugin add git:JaehyunYoo/poby-split-session
```

### Local installation / development

```bash
git clone https://github.com/JaehyunYoo/poby-split-session.git
cd poby-split-session
npm install
npm run typecheck
paseo plugin install "$(pwd)"
```

After making edits:

```bash
npm run typecheck
paseo plugin reload poby-split-session
```

## License

MIT
