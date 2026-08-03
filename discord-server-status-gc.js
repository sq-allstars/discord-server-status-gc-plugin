import axios from 'axios';

import {
    ActionRowBuilder,
    ActivityType,
    ButtonBuilder,
    ButtonStyle,
    ContainerBuilder,
    MediaGalleryBuilder,
    MediaGalleryItemBuilder,
    MessageFlags,
    SeparatorBuilder,
    SeparatorSpacingSize,
    TextDisplayBuilder
} from 'discord.js';

import { COPYRIGHT_MESSAGE } from '../utils/constants.js';

import DiscordBaseMessageUpdater from './discord-base-message-updater.js';

const GC_LAYER_DATA_URL = 'https://raw.githubusercontent.com/Buff-oG/Galactic-Contention-Layer-Scrape/refs/heads/main/Scrape/gc.json';
const GC_LAYER_DATA_UPDATE_INTERVAL = 6 * 60 * 60 * 1000;

const GC_IMAGE_API_URL = 'https://squad-api.helmm.dev/galactic-contention/layer';
const GC_IMAGE_API_TIMEOUT = 10 * 1000;

// Map ids of the layer scrape that the image API names differently. Keys are lowercased
// because the scrape is not consistent about casing.
const MAP_IMAGE_ALIASES = new Map([
    ['corvetteassaultv2', 'Corvette'],
    ['morak', 'MorakCanyon'],
    ['moraklegacy', 'MorakCanyonLegacy']
]);

// fallback gc image
const GC_IMAGE = 'https://i.ytimg.com/vi/c8vOd9uHTMk/hq720.jpg?sqp=-oaymwEhCK4FEIIDSFryq4qpAxMIARUAAAAAGAElAADIQj0AgKJD&rs=AOn4CLCD_hdarpg2E_lmWQ9cFzLgo8BvHA';

const VANILLA_MAP_IMAGES = {
    BLACK: 'https://static.wikia.nocookie.net/squad_gamepedia/images/5/56/Black_Coast_Minimap.webp',
    MESTIA: 'https://static.wikia.nocookie.net/squad_gamepedia/images/2/2c/Minimap_Mestia.jpg',
    KOKAN: 'https://static.wikia.nocookie.net/squad_gamepedia/images/6/6d/Kokan_minimap_8.jpg',
    SUMARI: 'https://static.wikia.nocookie.net/squad_gamepedia/images/b/b0/Sumari_minimap_V6.jpeg',
    LOGAR: 'https://static.wikia.nocookie.net/squad_gamepedia/images/d/d7/Logarvalley_minimap_V6.jpeg',
    KOHAT: 'https://static.wikia.nocookie.net/squad_gamepedia/images/9/93/Kohat_minimap_V6.jpeg',
    KAMDESH: 'https://static.wikia.nocookie.net/squad_gamepedia/images/5/57/Kamdesh_Minimap_Final.jpg',
    CHORA: 'https://static.wikia.nocookie.net/squad_gamepedia/images/3/3c/Chora1_Minimap_V6.jpeg',
    HARJU: 'https://static.wikia.nocookie.net/squad_gamepedia/images/7/73/Harju_Minimap_New.jpg',
    BELAYA: 'https://static.wikia.nocookie.net/squad_gamepedia/images/f/f4/Belaya_HighRes.jpg',
    GORODOK: 'https://static.wikia.nocookie.net/squad_gamepedia/images/4/4e/Alpha_v9_Gorodok_Map.jpg',
    NARVA: 'https://static.wikia.nocookie.net/squad_gamepedia/images/0/04/Narva_Minimap_Alpha_V10.jpg',
    LASHKAR: 'https://static.wikia.nocookie.net/squad_gamepedia/images/6/65/Lashkar_Minimap.jpg',
    SKORPO: 'https://static.wikia.nocookie.net/squad_gamepedia/images/3/32/Skorpo_minimap.jpg',
    YEHORIVKA: 'https://static.wikia.nocookie.net/squad_gamepedia/images/2/2b/Alpha_v9_Yehorivka_Map.jpg',
    FOOLS: 'https://static.wikia.nocookie.net/squad_gamepedia/images/b/b6/Fools_Road_v1_Minimap_V6.jpeg',
    SANXIAN: 'https://static.wikia.nocookie.net/squad_gamepedia/images/f/f7/Sanxian_Islands_Minimap.jpg',
    BASRAH: 'https://static.wikia.nocookie.net/squad_gamepedia/images/2/20/Squad_Al_Basrah_2.jpg',
    FALLUJAH: 'https://static.wikia.nocookie.net/squad_gamepedia/images/3/37/Fallujah_Minimap_New_Terrain_Full.webp',
    MUTAHA: 'https://static.wikia.nocookie.net/squad_gamepedia/images/1/15/Mutaha.jpg',
    TALLIL: 'https://static.wikia.nocookie.net/squad_gamepedia/images/9/9d/Tallil_Outskirts_Minimap.jpg',
    GOOSE: 'https://static.wikia.nocookie.net/squad_gamepedia/images/d/d9/GooseBay_Minimap.jpg',
    MANICOUAGAN: 'https://static.wikia.nocookie.net/squad_gamepedia/images/5/59/Manicouagan_Map.png',
    ANVIL: 'https://static.wikia.nocookie.net/squad_gamepedia/images/5/5c/Anvil_Minimap.jpg'
};

// Unicode by default so the message renders in every Discord server.
// Override single entries with the `emojis` option to use your own custom emoji, e.g. "<:players:1532396007374061649>" or "<a:...>" for animated ones.
const DEFAULT_EMOJIS = {
    players: '👥',
    layer: '🗺️',
    factions: '⚔️',
    queue: '⏳',
    playtime: '⏱️',
    capturePoints: '🚩',
    joinButton: '🎮'
};

const UNKNOWN = 'Unknown';

export default class DiscordServerStatusGc extends DiscordBaseMessageUpdater {
    static get description() {
        return (
            'The <code>DiscordServerStatusGc</code> plugin can be used to get the server status in Discord ' +
            'for the Galactic Contention mod. The plugin resolves modded layers itself by pulling the ' +
            'Galactic Contention layer scrape, so no changes to the SquadJS base (layers.js/layer.js) are needed.'
        );
    }

    static get defaultEnabled() {
        return true;
    }

    static get optionsSpecification() {
        return {
            ...DiscordBaseMessageUpdater.optionsSpecification,
            command: {
                required: false,
                description: 'Command name to get message.',
                default: '!status'
            },
            updateInterval: {
                required: false,
                description: 'How frequently to update the time in Discord.',
                default: 60 * 1000
            },
            setBotStatus: {
                required: false,
                description: "Whether to update the bot's status with server information.",
                default: true
            },
            joinUrl: {
                required: false,
                description:
                    'Join url for the squad server, shown as a button below the status message. For example ' +
                    'use the API from squadbrowser.app. Set to null to hide the button.',
                default: null,
                example: 'https://squadbrowser.app/api/join/<server>'
            },
            joinButtonLabel: {
                required: false,
                description: 'Label of the join button.',
                default: 'Join Server'
            },
            gcImageApiUrl: {
                required: false,
                description:
                    'Base url of the Galactic Contention map image API. The plugin requests <base>/<MapName>.webp ' +
                    'and falls back to a generic image for maps the API does not cover. Set to null to disable.',
                default: GC_IMAGE_API_URL
            },
            fallbackImage: {
                required: false,
                description:
                    'Image used when the current layer is neither a Galactic Contention layer nor a known ' +
                    'vanilla map. Set to null to show no image at all.',
                default: null,
                example: 'https://example.com/server-banner.png'
            },
            emojis: {
                required: false,
                description:
                    'Emoji used in the status message. Accepts any subset of <code>players</code>, ' +
                    '<code>layer</code>, <code>factions</code>, <code>queue</code>, <code>playtime</code>, ' +
                    '<code>capturePoints</code> and <code>joinButton</code>. Entries that are not set keep ' +
                    'their unicode default. Custom emoji must use the full Discord format.',
                default: {},
                example: { players: '<:players:1532396007374061649>' }
            }
        };
    }

    constructor(server, options, connectors) {
        super(server, options, connectors);

        this.emojis = { ...DEFAULT_EMOJIS, ...(this.options.emojis || {}) };

        this.gcLayers = new Map();
        this.gcUnits = new Map();

        this.mapImages = new Map();

        this.updateMessages = this.updateMessages.bind(this);
        this.updateStatus = this.updateStatus.bind(this);
        this.updateLayerData = this.updateLayerData.bind(this);
    }

    async mount() {
        await super.mount();

        await this.updateLayerData();

        this.updateInterval = setInterval(this.updateMessages, this.options.updateInterval);
        this.updateStatusInterval = setInterval(this.updateStatus, this.options.updateInterval);
        this.layerDataInterval = setInterval(this.updateLayerData, GC_LAYER_DATA_UPDATE_INTERVAL);
    }

    async unmount() {
        await super.unmount();

        clearInterval(this.updateInterval);
        clearInterval(this.updateStatusInterval);
        clearInterval(this.layerDataInterval);
    }

    async updateLayerData() {
        try {
            this.verbose(1, `Pulling Galactic Contention layer data from ${GC_LAYER_DATA_URL}...`);

            const { data } = await axios.get(GC_LAYER_DATA_URL);

            const layers = this.parseLayers(data.Maps);
            if (layers.size === 0) throw new Error('the layer data contained no layers');

            this.gcLayers = layers;
            this.gcUnits = this.parseUnits(data.Units);

            this.mapImages.clear();

            this.verbose(1, `Pulled ${this.gcLayers.size} layers and ${this.gcUnits.size} units.`);
        } catch (err) {
            this.verbose(1, `Failed to pull Galactic Contention layer data: ${err.message}`);
        }
    }

    parseLayers(maps) {
        const layers = new Map();

        for (const map of maps || []) {
            const layer = this.parseLayer(map);

            for (const key of [map.rawName, map.levelName, map.fName]) {
                if (key) layers.set(key.toLowerCase(), layer);
            }
        }

        return layers;
    }

    parseLayer(map) {
        return {
            name: map.Name || map.rawName,
            classname: map.levelName || map.rawName,
            layerid: map.rawName,
            mapId: map.mapId || null,
            mapName: map.mapName || null,
            gamemode: map.gamemode || null,
            version: map.layerVersion || null,
            size: map.mapSize || null,
            capturePoints: this.countCapturePoints(map),
            teams: this.parseTeams(map)
        };
    }

    countCapturePoints(map) {
        const positions = Object.values(map.objectives || {})
            .map((objective) => objective.pointPosition)
            .filter((position) => typeof position === 'number' && position !== 0 && position !== 100);

        return new Set(positions).size;
    }

    parseTeams(map) {
        return ['team1', 'team2'].map((team, index) => {
            const config = (map.teamConfigs || {})[team] || {};

            return {
                index: config.index != null ? config.index : index + 1,
                unit: config.defaultFactionUnit || null
            };
        });
    }

    parseUnits(rawUnits) {
        const units = new Map();

        for (const [name, unit] of Object.entries(rawUnits || {})) {
            units.set(name.toLowerCase(), {
                shortName: unit.shortName || unit.factionID || null,
                displayName: unit.displayName || unit.factionName || unit.shortName || null
            });
        }

        return units;
    }

    async getLayerInfo() {
        const classname = await this.getCurrentClassname();
        const gcLayer = this.getGcLayer(classname);

        return {
            gcLayer,
            name: this.formatLayerName(gcLayer, classname),
            factions: this.formatFactions(gcLayer),
            image: await this.getLayerImage(gcLayer, classname)
        };
    }

    async getCurrentClassname() {
        try {
            const classname = (await this.server.rcon.getCurrentMap())?.layer;
            if (classname) return classname;
        } catch (err) {
            this.verbose(1, `Failed to get the current map: ${err.message}`);
        }

        return this.server.currentLayer?.classname ?? null;
    }

    getGcLayer(classname) {
        if (!classname) return null;

        return this.gcLayers.get(String(classname).toLowerCase()) || null;
    }

    formatLayerName(gcLayer, classname) {
        if (gcLayer) return this.formatGcLayerName(gcLayer);

        // Fall back to the layer SquadJS resolved itself (vanilla layers) or a humanised classname.
        if (this.server.currentLayer?.name) return this.server.currentLayer.name;
        if (!classname) return UNKNOWN;

        return String(classname).replace(/^GC_/i, '').replace(/_/g, ' ').trim() || UNKNOWN;
    }

    formatGcLayerName(gcLayer) {
        if (!gcLayer.name) {
            return [gcLayer.mapName, gcLayer.gamemode, gcLayer.version].filter(Boolean).join(' ');
        }

        // Most entries already carry a readable name ("Bespin Platforms Fighter TDM"), some use the
        // raw map id instead ("BespinPlatforms RINV V1") - swap that prefix for the readable map name.
        if (gcLayer.mapId && gcLayer.mapName && gcLayer.name.startsWith(gcLayer.mapId)) {
            return `${gcLayer.mapName}${gcLayer.name.slice(gcLayer.mapId.length)}`;
        }

        return gcLayer.name;
    }

    formatFactions(gcLayer) {
        if (gcLayer) {
            const factions = gcLayer.teams.map((team) => this.formatUnit(team.unit)).filter(Boolean);
            if (factions.length) return factions.join(' vs ');
        }

        const teams = this.server.currentLayer?.teams;
        if (Array.isArray(teams) && teams.length) {
            return teams.map((team) => team.faction || team.name).join(' vs ');
        }

        return UNKNOWN;
    }

    formatUnit(unit) {
        if (!unit) return null;

        // defaultFactionUnit looks like "GARP1_AirAssault_Bespin" -> "GARP1".
        const rawName = unit.split('_')[0];

        const info = this.gcUnits.get(unit.toLowerCase());
        if (!info) return rawName;

        if (info.displayName && info.shortName && info.displayName !== info.shortName) {
            return `${info.displayName} (${info.shortName})`;
        }

        return info.displayName || info.shortName || rawName;
    }

    getPlaytimeMinutes() {
        if (typeof this.server.PLAYTIME_I === 'number') {
            return Math.trunc(this.server.PLAYTIME_I / 60);
        }

        if (this.server.matchStartTime) {
            const elapsed = Date.now() - new Date(this.server.matchStartTime).getTime();
            if (Number.isFinite(elapsed)) return Math.max(0, Math.trunc(elapsed / 60000));
        }

        return null;
    }

    async getLayerImage(gcLayer, classname) {
        const mapImage = await this.getMapImage(gcLayer);
        if (mapImage) return mapImage;

        if (gcLayer || /^GC[_ ]/i.test(classname || '')) return GC_IMAGE;

        return this.getVanillaMapImage(classname) || this.options.fallbackImage;
    }

    async getMapImage(gcLayer) {
        const apiUrl = this.options.gcImageApiUrl;
        const name = this.getMapImageName(gcLayer);
        if (!apiUrl || !name) return null;

        const url = `${apiUrl.replace(/\/+$/, '')}/${name}.webp`;

        // The API only covers part of the maps, so check once per map and remember the result.
        if (!this.mapImages.has(name)) {
            try {
                await axios.head(url, { timeout: GC_IMAGE_API_TIMEOUT });
                this.mapImages.set(name, true);
            } catch (err) {
                this.verbose(1, `No map image for ${name}: ${err.message}`);
                this.mapImages.set(name, false);
            }
        }

        return this.mapImages.get(name) ? url : null;
    }

    getMapImageName(gcLayer) {
        if (!gcLayer?.mapId) return null;

        return MAP_IMAGE_ALIASES.get(gcLayer.mapId.toLowerCase()) || gcLayer.mapId;
    }

    getVanillaMapImage(classname) {
        const upperClassname = String(classname || '').toUpperCase();

        for (const [map, image] of Object.entries(VANILLA_MAP_IMAGES)) {
            if (upperClassname.includes(map)) return image;
        }

        return null;
    }

    async generateMessage() {
        const components = [await this.buildContainer()];

        const joinButton = this.buildJoinButton();
        if (joinButton) components.push(joinButton);

        return { components, flags: MessageFlags.IsComponentsV2, embeds: [] };
    }

    buildJoinButton() {
        const { joinUrl, joinButtonLabel } = this.options;
        if (!joinUrl) return null;

        const button = new ButtonBuilder()
            .setLabel(joinButtonLabel)
            .setStyle(ButtonStyle.Link)
            .setURL(joinUrl);

        if (this.emojis.joinButton) button.setEmoji(this.emojis.joinButton);

        return new ActionRowBuilder().addComponents(button);
    }

    async buildContainer() {
        const layer = await this.getLayerInfo();
        const container = new ContainerBuilder();

        this.addText(container, `# ${this.server.serverName}`);
        this.addText(container, this.buildOverview(layer));
        this.addSeparator(container);
        this.addText(container, this.buildDetails(layer));
        this.addSeparator(container);

        if (layer.image) {
            container.addMediaGalleryComponents(
                new MediaGalleryBuilder().addItems([new MediaGalleryItemBuilder().setURL(layer.image)])
            );
        }

        this.addText(container, `> ${COPYRIGHT_MESSAGE} - ${new Date().toLocaleString()}`);

        return container;
    }

    buildOverview(layer) {
        const totalSlots = this.server.publicSlots + this.server.reserveSlots;
        const players = `${this.server.a2sPlayerCount}/${totalSlots}`;

        const lines = [
            this.buildLine(this.emojis.players, 'Players', players, { block: true }),
            this.buildLine(this.emojis.layer, 'Current Layer', layer.name, { block: true }),
            this.buildLine(this.emojis.factions, 'Factions', layer.factions, { block: true })
        ];

        return `${lines.join('\n')}\n`;
    }

    buildDetails(layer) {
        const playtime = this.getPlaytimeMinutes();

        const lines = [
            this.buildLine(this.emojis.queue, 'Public Queue', this.server.publicQueue),
            this.buildLine(this.emojis.queue, 'Whitelist Queue', this.server.reserveQueue),
            this.buildLine(
                this.emojis.playtime,
                'Playtime',
                playtime === null ? UNKNOWN : `${playtime} Minutes`
            )
        ];

        if (layer.gcLayer?.capturePoints > 0) {
            lines.push(
                this.buildLine(this.emojis.capturePoints, 'Capture Points', layer.gcLayer.capturePoints)
            );
        }

        return lines.join('\n');
    }

    buildLine(emoji, label, value, { block = false } = {}) {
        const prefix = emoji ? `${emoji} ` : '';
        const formattedValue = block ? `\`\`\`${value}\`\`\`` : `\`${value}\``;

        return `> **${prefix}${label}:** ${formattedValue}`;
    }

    addText(container, content) {
        container.addTextDisplayComponents(new TextDisplayBuilder({ content }));
    }

    addSeparator(container) {
        container.addSeparatorComponents(
            new SeparatorBuilder({ divider: true, spacing: SeparatorSpacingSize.Large })
        );
    }

    async updateStatus() {
        if (!this.options.setBotStatus) return;

        const layer = await this.getLayerInfo();

        await this.options.discordClient.user.setActivity(
            `(${this.server.a2sPlayerCount}/${this.server.publicSlots}) ${layer.name}`,
            { type: ActivityType.Custom }
        );
    }
}
