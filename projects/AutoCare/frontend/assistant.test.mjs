import { test } from "node:test";
import assert from "node:assert/strict";
import { respond, detectKind } from "./src/assistant.js";

const services = [
  "Routine service",
  "Brake inspection",
  "Wheel care",
  "Diagnostics",
  "Battery check",
  "Detailing",
  "Cooling system",
  "Full inspection",
].map((title, i) => ({
  id: i + 1,
  title,
  bike: [850, 500, 650, 700, 300, 900, 600, 1250][i],
  car: [2500, 1200, 1800, 1500, 600, 3200, 1400, 3500][i],
  minutes: 45,
}));
const ask = (q, state = {}, kind = "Car", forced = null) =>
  respond(state, q, forced, kind, services);

test("Car and motorcycle recognition", () => {
  assert.equal(detectKind("আমার বাইক", "Car"), "Bike");
  assert.equal(detectKind("amar gari", "Bike"), "Car");
  assert.equal(detectKind("how much?", "Bike"), "Bike");
});

test("English, Bangla and Banglish give equivalent inspections", () => {
  for (const [id, queries] of [
    [1, ["oil change", "তেল বদলাতে কত লাগবে", "mobil change"]],
    [
      2,
      [
        "Brake noise",
        "ব্রেক চাপলে শব্দ হয়",
        "brake er awaj",
        "brake korle garita kape",
        "ব্রেক কাজ করে কিন্তু শব্দ হয়",
      ],
    ],
    [3, ["steering wheel shakes", "স্টিয়ারিং কাঁপে", "Steering kape"]],
    [4, ["check engine light", "মাইলেজ কম", "pickup kom"]],
    [
      5,
      [
        "My car won’t start",
        "ব্যাটারি চার্জ হচ্ছে না",
        "amar bike ta start hocche na ki problem",
        "গাড়ি স্টার্ট হচ্ছে না",
      ],
    ],
    [6, ["গাড়ি ধোয়া", "wash"]],
    [7, ["coolant check", "কুল্যান্ট বদল"]],
    [8, ["full inspection", "লং ড্রাইভ"]],
  ])
    for (const q of queries) assert.equal(ask(q).service, id, q);
});

test("Follow-up changes proposed service and uses current vehicle labour cost", () => {
  const start = ask("amar bike start nicche na", {}, "Bike");
  assert.ok(start.bn);
  assert.equal(ask("It clicks", start, "Bike").service, 5);
  const crank = ask("ইঞ্জিন স্বাভাবিকভাবে ঘোরে", start, "Bike");
  assert.equal(crank.service, 4);
  const price = ask("koto taka lagbe", crank, "Bike");
  assert.equal(price.service, 4);
  assert.match(price.answer, /৭০০/);
  assert.match(price.answer, /৪৫/);
  const car = ask("How much?", ask("My car won't start"));
  assert.match(car.answer, /600/);
});

test("The price menu uses the selected service ID even when the list is reordered", () => {
  const price = respond(
    {},
    "How much?",
    null,
    "Car",
    services.slice().reverse(),
  );
  assert.equal(price.choices[0][0], "Full inspection");
  assert.match(ask("Full inspection", price).answer, /3,500/);
});

test("A vague report asks for detail and allows a human review without a service", () => {
  for (const q of [
    "amar gari te problem",
    "my car has a problem",
    "গাড়িতে সমস্যা হচ্ছে",
    "amar bike chole na",
    "I do not know",
    "বুঝতে পারছি না",
    "ফোন ভেঙে গেছে",
  ]) {
    const a = ask(q);
    assert.ok(a.uncertain, q);
    assert.equal(a.service, undefined, q);
  }
  const a = ask("amar gari te problem");
  assert.ok(a.choices.length);
  assert.equal(ask("ব্রেক করলে", a).service, 2);
  const b = ask("bujhte parchi na", a);
  assert.ok(b.uncertain);
  assert.equal(b.choices.length, 0);
  assert.equal(b.service, undefined);
});

test("Noise needs context and unlisted work has no booking suggestion", () => {
  for (const q of [
    "গাড়ি কাঁপছে",
    "vibration",
    "my ac is not cooling",
    "চেইন ঢিলা",
    "suspension noise",
  ]) {
    const a = ask(q);
    assert.equal(a.service, undefined, q);
    assert.ok(!a.urgent, q);
  }
  assert.equal(ask("When braking", ask("strange noise")).service, 2);
  assert.equal(ask("At speed", ask("গাড়ি কাঁপে")).service, 3);
});

test("Safety warnings take priority and remain until a new chat", () => {
  for (const q of [
    "brake kaj kore na",
    "brake fel",
    "ব্রেক কাজ করছে না",
    "My brakes don't work",
    "no brakes",
    "engine overheating",
    "oil pressure light",
    "গাড়ি অতিরিক্ত গরম",
    "ধোঁয়া",
    "fuel leak",
    "smoke",
    "flashing engine light",
    "flat tyre",
    "টায়ার পাংচার",
    "brake fluid leak",
  ]) {
    const a = ask(q);
    assert.ok(a.urgent, q);
    assert.equal(a.service, undefined, q);
    const b = ask("price of oil change?", a);
    assert.ok(b.urgent, q);
    assert.equal(b.service, undefined, q);
  }
  assert.ok(ask("Grinding", ask("Brake noise")).urgent);
  assert.ok(ask("ব্রেক কম ধরে", ask("ব্রেক চাপলে শব্দ হয়")).urgent);
  assert.equal(
    ask("Is it safe to drive?", ask("Brake noise")).service,
    undefined,
  );
});
