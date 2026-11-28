# ZHA Device Table Card

A sortable table of your ZHA (Zigbee) devices on a dashboard: name, online or offline, manufacturer, model, link quality (LQI), signal strength (RSSI), last seen and power source. Click a column header to sort, optionally filter by text, click a row to open that device's page. One JavaScript file, no dependencies, a visual editor included.

It is written as a maintained replacement for `dmulcahey/zha-network-card`, whose last commit was in November 2023 and which has no release, so HACS cannot install it ([issue #35 "ZHA Network Card download issue"](https://github.com/dmulcahey/zha-network-card/issues/35), open since 2024 with reports through 2026). This card is a separate, independent implementation with its own configuration; it does not use that card's code.

![ZHA Device Table Card](https://raw.githubusercontent.com/JUDESTRAHM/lovelace-zha-device-table-card/main/screenshot.png)

_The screenshot is rendered from a mocked `hass` object in a test page (see `test/`). This card has not been tested in a real Home Assistant install yet, and not against a real ZHA network; please report anything that differs._

## How it works

The card sends the ZHA websocket command `zha/devices` through Home Assistant's `hass.callWS` and shows what comes back. It asks once when the card loads and then every `refresh_seconds` (default 60, minimum 10); only one request is in flight at a time, and if an update fails the last good table stays visible with a short notice. This is an internal Home Assistant command, so it could change between releases. You need the ZHA integration set up (Zigbee2MQTT and other integrations are not supported).

## Install

HACS: open HACS, search for "ZHA Device Table Card" under Frontend, download, reload the browser.

Manual: copy `zha-device-table-card.js` to `config/www/`, then add a dashboard resource `/local/zha-device-table-card.js` of type `JavaScript module`.

## Use

Add the card from the card picker ("ZHA Device Table Card") or in YAML:

```yaml
type: custom:zha-device-table-card
title: Zigbee devices
sort_by: lqi
show_search: true
```

| Option | Default | Description |
| --- | --- | --- |
| `title` | `ZHA devices` | Card heading. |
| `columns` | name, available, manufacturer, model, lqi, rssi, last_seen, power_source | List of column keys, or `{key: ieee, name: Address}` to rename one. |
| `sort_by` | `name` | Column key to sort by at start. Empty values sort last. |
| `sort_dir` | `asc` | `asc` or `desc`. |
| `show_search` | `false` | Show a filter box (matches name, manufacturer, model, IEEE, quirk). |
| `clickable` | `true` | Clicking a row opens the device page. Devices without a registry id are not clickable. |
| `refresh_seconds` | `60` | How often to ask ZHA again. |
| `max_height` | none | Maximum table height in pixels; scrolls beyond that. |
| `lqi_warn` / `lqi_bad` | `100` / `50` | LQI below these is shown orange / red. |

Column keys: `name`, `available`, `manufacturer`, `model`, `ieee`, `nwk`, `lqi`, `rssi`, `last_seen`, `power_source`, `quirk_class`, `area_id`.

## Example dashboard

A free sample view: a Zigbee health page with the table sorted worst signal first.

```yaml
title: Zigbee
path: zigbee
cards:
  - type: vertical-stack
    cards:
      - type: markdown
        content: >
          Devices with an LQI under 50 or marked Offline are the ones to check:
          move a router closer, or re-pair the device.
      - type: custom:zha-device-table-card
        title: Zigbee health
        sort_by: lqi
        sort_dir: asc
        show_search: true
        max_height: 480
        columns:
          - name
          - available
          - lqi
          - rssi
          - last_seen
          - power_source
          - model
```

8 more ready-made views (living room, bedroom, kitchen, cameras, security, energy, mobile) are in the Home Dashboard Layout Pack ($9): https://dashpack.judestrahm.workers.dev/

## Migrating from `custom:zha-network-card`

Change the type to `custom:zha-device-table-card` and the resource URL to this card's file. The old card's `columns` used `attr`/`prop`/`modify` and templated cell contents; this card uses fixed column keys (listed above) instead, so rewrite `columns` as a list of keys. `clickable` carries over. `sort_by` takes a column key.

## More cards by the same author

- [activity-feed-card](https://github.com/JUDESTRAHM/activity-feed-card): Activity feed card for Home Assistant: entity changes, calendar events and notifications in one timeline (maintained replacement for home-feed-card) (in HACS default)
- [lovelace-room-banner-card](https://github.com/JUDESTRAHM/lovelace-room-banner-card): Home Assistant Lovelace card: a linkable room banner with a heading and live entity glances. Dependency-free, with a visual editor (in HACS default)
- [lovelace-glance-weather-card](https://github.com/JUDESTRAHM/lovelace-glance-weather-card): A compact Home Assistant weather card: condition, temperature, high/low and a few details, with a visual editor (in HACS default)
- [lovelace-round-sensor-card](https://github.com/JUDESTRAHM/lovelace-round-sensor-card): Circular gauge card for Home Assistant: one sensor as a ring with color stops. Maintained replacement for circle-sensor-card (in HACS default)
- [lovelace-camera-wall-card](https://github.com/JUDESTRAHM/lovelace-camera-wall-card): Lovelace camera card: one big camera plus thumbnails, jumps to the camera with motion. Visual editor, no dependencies (in HACS default)
- [lovelace-board-monitor-card](https://github.com/JUDESTRAHM/lovelace-board-monitor-card): Status card for single-board computers reporting over MQTT: temperature, CPU, memory, disk, OS, updates (in HACS default)
- [lovelace-entity-panel-card](https://github.com/JUDESTRAHM/lovelace-entity-panel-card): Shows the controls of an entity's more-info dialog inline as a Home Assistant card (in HACS default)
- [lovelace-desk-height-card](https://github.com/JUDESTRAHM/lovelace-desk-height-card): Sit/stand desk card for Home Assistant: live height, animated desk drawing, up/down/stop and height presets. Replaces the unmaintained linak-desk-card (in HACS default)
- [lovelace-energy-wheel-card](https://github.com/JUDESTRAHM/lovelace-energy-wheel-card): Home Assistant card: solar, grid, home and battery as a wheel of animated arrows, with power, energy and money views (HACS custom repository; default listing pending)
- [lovelace-light-controls-row](https://github.com/JUDESTRAHM/lovelace-light-controls-row): Home Assistant entities-card row for lights: toggle, brightness, color temperature, color sliders, picker and buttons (HACS custom repository; default listing pending)
- [lovelace-media-shelf-card](https://github.com/JUDESTRAHM/lovelace-media-shelf-card): Home Assistant card: browse playlists or albums of a media player as a cover grid, pick the speaker, tap to play (HACS custom repository; default listing pending)
- [lovelace-light-popup-sheet-card](https://github.com/JUDESTRAHM/lovelace-light-popup-sheet-card): Home Assistant light tile that opens a full-screen sheet with a big brightness slider and action buttons. Replaces the unmaintained light-popup-card (HACS custom repository; default listing pending)

## Development

```
npm install
npm test
```

Tests run in jsdom against a mocked `hass`. `npm run screenshot` renders `test/page.html` with Playwright.

## License

MIT
