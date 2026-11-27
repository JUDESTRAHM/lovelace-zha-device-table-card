const NOW = Date.parse("2026-11-27T12:00:00Z");
export const devices = () => [
  { ieee: "00:15:8d:00:01:aa:bb:01", nwk: 0x1a2b, name: "IKEA TRADFRI bulb", user_given_name: "Kitchen light", manufacturer: "IKEA of Sweden", model: "TRADFRI bulb E27", lqi: 212, rssi: -48, available: true, last_seen: new Date(NOW - 30 * 1000).toISOString(), power_source: "Mains", quirk_class: "zigpy.quirks.CustomDevice", device_reg_id: "reg1", area_id: "kitchen" },
  { ieee: "00:15:8d:00:01:aa:bb:02", nwk: 0x00ff, name: "LUMI lumi.weather", user_given_name: null, manufacturer: "LUMI", model: "lumi.weather", lqi: 74, rssi: -81, available: true, last_seen: new Date(NOW - 5 * 3600 * 1000).toISOString(), power_source: "Battery or Unknown", device_reg_id: "reg2" },
  { ieee: "00:15:8d:00:01:aa:bb:03", nwk: 0x0f00, name: "Door <b>sensor</b>", user_given_name: "Back door", manufacturer: "Aqara", model: "door & window", lqi: 20, rssi: -92, available: false, last_seen: null, power_source: "Battery or Unknown", device_reg_id: "reg3" },
  { ieee: "00:15:8d:00:01:aa:bb:04", nwk: 0x0000, name: "Coordinator", user_given_name: null, manufacturer: "Nabu Casa", model: "SkyConnect", lqi: null, rssi: null, available: true, last_seen: new Date(NOW - 5000).toISOString(), power_source: "Mains" },
];
export const mockHass = (list = devices(), opts = {}) => {
  const calls = [];
  return { calls, callWS: async (msg) => { calls.push(msg); if (opts.fail) throw new Error(opts.fail); return list; } };
};
export { NOW };
