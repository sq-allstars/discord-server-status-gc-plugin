# DiscordServerStatusGc

A SquadJS plugin that posts a live server status message to Discord for servers running the **Galactic Contention** mod.

Vanilla SquadJS only knows its own layers, so a GC server shows raw class names like `GC_BespinPlatforms_RINV_V1` and no factions. This plugin resolves modded layers itself by pulling the [Galactic Contention layer scrape](https://github.com/Buff-oG/Galactic-Contention-Layer-Scrape), so **no changes to the SquadJS base are needed**. Vanilla layers keep working.

````text
# My Squad Server

> **👥 Players:** ```77/100```
> **🗺️ Current Layer:** ```Bespin Platforms RINV V1```
> **⚔️ Factions:** ```Galactic Republic (GARP1) vs CIS Navy (CIS1)```

────────────────────────────────

> **⏳ Public Queue:** `3`
> **⏳ Whitelist Queue:** `1`
> **⏱️ Playtime:** `30 Minutes`
> **🚩 Capture Points:** `5`

────────────────────────────────

           [ map image ]

           [ 🎮 Join Server ]
````

## Requirements

- SquadJS v4 with a `discord` connector and a `sequelize` connector (`sqlite` or `mysql`)
- A `discord.js` version that ships the Components V2 builders
- Outbound HTTPS to `raw.githubusercontent.com` and to the map image API

## Installation

Copy `discord-server-status-gc.js` into `squad-server/plugins/`, add the plugin to your config and restart SquadJS. Plugins are auto-discovered, no registration needed.

## Commands

`!status-gc` below is whatever you set as `command` (default `!status`). The message must match exactly, nothing before or after it.

| Command | Description |
| --- | --- |
| `!status-gc` | Post a one-off status message. |
| `!status-gc subscribe` | Post a message and keep it updated every `updateInterval`. |
| `!status-gc unsubscribe <channelID> <messageID>` | Stop updating a subscribed message. |

Subscriptions survive restarts and are stored per SquadJS server id, so several servers can share one bot and database. Deleting the message in Discord also removes the subscription on the next update run.

For the two IDs, enable *Settings → Advanced → Developer Mode*, then right click the channel and the message → **Copy Channel ID** / **Copy Message ID**:

```
!status-gc unsubscribe 1532699013118427258 1532700124981923841
```

## Configuration

```json
{
  "plugin": "DiscordServerStatusGc",
  "enabled": true,
  "discordClient": "discord",
  "messageStore": "sqlite",
  "command": "!status-gc",
  "disableSubscriptions": false,
  "updateInterval": 60000,
  "setBotStatus": true,
  "joinUrl": null,
  "joinButtonLabel": "Join Server",
  "gcImageApiUrl": "https://squad-api.helmm.dev/galactic-contention/layer",
  "fallbackImage": null,
  "emojis": {}
}
```

| Option | Default | Description |
| --- | --- | --- |
| `discordClient` | `"discord"` | Discord connector name. |
| `messageStore` | `"sqlite"` | Sequelize connector used to remember subscribed messages. |
| `command` | `"!status"` | Command that posts the status message. |
| `disableSubscriptions` | `false` | Only allow one-off messages, no automatic updates. |
| `updateInterval` | `60000` | How often (ms) messages and the bot status are refreshed. |
| `setBotStatus` | `true` | Show `(players/slots) Current Layer` as bot presence. |
| `joinUrl` | `null` | Join link shown as a button, e.g. from [squadbrowser.app](https://squadbrowser.app). `null` hides the button. |
| `joinButtonLabel` | `"Join Server"` | Label of the join button. |
| `gcImageApiUrl` | GC map image API | Base url of the map image API, requested as `<base>/<MapName>.webp`. `null` disables map images. |
| `fallbackImage` | `null` | Image for layers that are neither GC nor a known vanilla map. `null` shows no image. |
| `emojis` | `{}` | Emoji overrides, see below. |

### Emoji

Emoji default to unicode so the message renders in every Discord server. Override any subset with your own custom emoji — keys you leave out keep their default, an empty string hides the emoji.

| Key | Default | Used for |
| --- | --- | --- |
| `players` | 👥 | Players line |
| `layer` | 🗺️ | Current Layer line |
| `factions` | ⚔️ | Factions line |
| `queue` | ⏳ | Public and Whitelist Queue lines |
| `playtime` | ⏱️ | Playtime line |
| `capturePoints` | 🚩 | Capture Points line |
| `joinButton` | 🎮 | Join button |

```json
"emojis": {
  "players": "<:players:1532396007374061649>",
  "playtime": "<a:playtime:1532397000082067457>"
}
```

To get the id, send `\:youremoji:` in Discord.

## How it works

The GC layer scrape is pulled on mount and every 6 hours, and indexed by `rawName`, `levelName` and `fName` (RCON reports one of them). If the download fails, the previous data is kept and the message falls back to the raw layer name — the plugin keeps running.

The current layer comes from RCON, falling back to `server.currentLayer`. Factions are resolved from the layer's default faction units. Capture points are derived from the distinct objective positions excluding both mains, and the line is hidden when the count is zero. Playtime uses `server.PLAYTIME_I`, falling back to `server.matchStartTime`.

Images are picked in this order: the map image API → the generic GC image for any GC layer → the matching vanilla minimap → `fallbackImage`. The API only covers part of the maps, so availability is probed once per map with a `HEAD` request and cached until the next refresh.

## Credits

- Layer data: [Galactic-Contention-Layer-Scrape](https://github.com/Buff-oG/Galactic-Contention-Layer-Scrape) by Buff-oG
- Map images: `squad-api.helmm.dev`
- Vanilla minimaps: [Squad Wiki](https://squad.fandom.com/)
- Built for [SquadJS](https://github.com/Team-Silver-Sphere/SquadJS)

## License

[MIT](LICENSE) © 2026 Squad Allstars Germany.
