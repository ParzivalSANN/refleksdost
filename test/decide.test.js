// node test/decide.test.js  — karar katmanının deterministik olduğunu doğrular
const fs = require("fs"), vm = require("vm"), assert = require("assert");
const noop = { addListener() {} };
const ctx = { chrome: { tabs: { onActivated: noop }, runtime: { onMessage: noop } }, self: {}, URL };
vm.runInNewContext(fs.readFileSync(__dirname + "/../extension/background.js", "utf8"), ctx);
const decide = ctx.self.decide;

const base = { idle_seconds: 0, same_spot_seconds: 0, mouse_circles_30s: 0, back_scrolls_30s: 0,
  fast_scroll: false, media_playing: false, read_progress: 0.3, focus_seconds: 30, tab_switches_10s: 0 };
const k = (o) => decide({ ...base, ...o }).etiket;

assert.strictEqual(k({}), null, "normal okuma -> sus");
assert.strictEqual(k({ idle_seconds: 60 }), "uyukluyor_sikildi");
assert.strictEqual(k({ idle_seconds: 60, media_playing: true }), null, "video izliyorsa sıkılmamıştır");
assert.strictEqual(k({ tab_switches_10s: 4 }), "panik_odak_kaybi");
assert.strictEqual(k({ fast_scroll: true }), "panik_odak_kaybi");
assert.strictEqual(k({ same_spot_seconds: 30, mouse_circles_30s: 1 }), "beyin_yandi_anlamadi");
assert.strictEqual(k({ same_spot_seconds: 30, back_scrolls_30s: 2 }), "beyin_yandi_anlamadi");
assert.strictEqual(k({ same_spot_seconds: 5, mouse_circles_30s: 1 }), null, "tek jest yetmez");
assert.strictEqual(k({ read_progress: 0.97, focus_seconds: 120 }), "harika_gidiyor_tebrik");
assert.strictEqual(k({ read_progress: 0.97, focus_seconds: 10 }), null, "hızlıca sona atlamak tebrik değil");
assert.deepStrictEqual(decide({ ...base, idle_seconds: 50 }), decide({ ...base, idle_seconds: 50 }), "deterministik");
console.log("decide: tüm testler geçti ✓");
