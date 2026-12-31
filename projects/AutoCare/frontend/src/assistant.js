// Local intent classifier. Match character trigrams to examples with TF-IDF cosine
// similarity. Distinctive corroborating phrases win over short fuzzy matches.
// Responses and questions are constrained to reviewed workshop categories.
const topics = {
  start: {
    service: 5,
    samples:
      "battery|start niteche na|start nicche na|start nicchena|start hocchena|start hoyna|start nei na|start ney nah|start nicche nah|start hochhe na|start hoitese na|স্টার্ট নেয় না|স্টার্ট নিচ্ছে না|cannot start|car won't start|bike not starting|slow crank|dead battery|battery draining|battery check|no power|dim lights|clicking on start|starter clicks|start hocche na|start ney na|start nicche na|start hoy na|battery down|self mare na|ব্যাটারি|চার্জ হচ্ছে না|স্টার্ট হচ্ছে না|স্টার্ট নিচ্ছে না|স্টার্ট হয় না",
    answer: [
      "A weak battery or a poor connection could explain this. If the engine turns normally but never starts, an electrical or fuel issue is also possible.",
      "ব্যাটারির চার্জ কম বা সংযোগ ঢিলা হতে পারে। ইঞ্জিন স্বাভাবিকভাবে ঘুরেও চালু না হলে বিদ্যুৎ বা জ্বালানি সরবরাহেও সমস্যা থাকতে পারে।",
    ],
    ask: ["What happens when you try to start it?", "স্টার্ট দেওয়ার সময় কী হয়?"],
    choices: [
      ["It clicks", "ক্লিক শব্দ হয়", "click"],
      ["Engine turns normally", "ইঞ্জিন স্বাভাবিকভাবে ঘোরে", "crank"],
      ["Lights dim", "লাইট ম্লান হয়", "click"],
    ],
  },
  click: {
    service: 5,
    samples:
      "battery clicks|click click|dashboard dims|dim headlights|click er shobdo|ক্লিক শব্দ|লাইট ম্লান",
    answer: [
      "Clicking or dim lights make a weak battery or loose terminal a reasonable first check. A load test can distinguish those from a starter fault.",
      "ক্লিক শব্দ বা লাইট ম্লান হলে আগে ব্যাটারির চার্জ ও টার্মিনালের সংযোগ দেখা দরকার। লোড টেস্টে ব্যাটারি আর স্টার্টারের সমস্যা আলাদা করতে সুবিধা হয়।",
    ],
  },
  crank: {
    service: 4,
    samples:
      "cranks normally|turns but no start|engine turns|engine ghure|ইঞ্জিন ঘোরে",
    answer: [
      "If it cranks normally, the starter is turning the engine. The workshop can check ignition, fuel delivery and stored faults before quoting for parts.",
      "ইঞ্জিন স্বাভাবিকভাবে ঘুরলে শুধু ব্যাটারির সমস্যা ধরে নেওয়া ঠিক হবে না। মেকানিক ইগনিশন, জ্বালানি সরবরাহ ও ফল্ট কোড পরীক্ষা করতে পারবেন।",
    ],
  },
  brakes: {
    service: 2,
    samples:
      "brake problem|brake korle garita kape|brake er awaj|ব্রেক করার সময় শব্দ|brake e awaj|brake check|brake service|brakes squeak|brakes squealing|brake noise|when braking|brake inspection|brake pad|braking noise|ব্রেকে আওয়াজ|brake korle awaj hoy|brake korle shobdo hoy|break chaple|brek korle|ব্রেকে শব্দ|ব্রেক করলে শব্দ|ব্রেক চাপলে",
    answer: [
      "Noise or vibration when braking may involve worn pads, debris or an uneven disc. An inspection checks the pads and discs before any parts are replaced.",
      "ব্রেকের প্যাড ক্ষয়ে গেলে বা ডিস্কে ময়লা জমলে শব্দ হতে পারে। ডিস্ক অসমান হলে কাঁপুনিও হতে পারে। পার্টস বদলানোর আগে প্যাড আর ডিস্ক পরীক্ষা করা দরকার।",
    ],
    ask: [
      "Is it a squeak, grinding, or reduced stopping power?",
      "চিঁ চিঁ শব্দ, ধাতব ঘষা নাকি ব্রেক কম ধরছে?",
    ],
    choices: [
      ["High squeak", "চিঁ চিঁ শব্দ", "squeak"],
      ["Grinding", "ধাতব ঘষা", "danger"],
      ["Weak brakes", "ব্রেক কম ধরে", "danger"],
    ],
  },
  squeak: {
    service: 2,
    samples: "squeaking under braking|squeal|চিঁ চিঁ শব্দ",
    answer: [
      "A high squeak can be a pad wear indicator or vibration at the pad. Ask for pad thickness and disc condition to be checked. Do not continue if braking changes.",
      "প্যাড ক্ষয়ের সংকেত বা প্যাড কাঁপার কারণে এমন শব্দ হতে পারে। মেকানিককে প্যাডের পুরুত্ব ও ডিস্ক দেখতে বলো। ব্রেকের কার্যকারিতা বদলে গেলে চালাবে না।",
    ],
  },
  wheel: {
    service: 3,
    samples:
      "চাকা কাপছে|wheel vibration|car shakes at speed|steering wheel shakes|tyre wear|wheel alignment|wheel care|tire balance|steering vibrates|pulls to one side|speed e kape|chaka kape|steering kape|চাকা কাঁপে|স্টিয়ারিং কাঁপে|গাড়ি একদিকে টানে|টায়ার ক্ষয়",
    answer: [
      "Uneven tyre wear or wheel imbalance can cause vibration. A pull to one side can also point to alignment. Have the wheel and tyres inspected.",
      "চাকার ভারসাম্য নষ্ট হলে বা টায়ার অসমভাবে ক্ষয় হলে কাঁপতে পারে। একদিকে টানলে অ্যালাইনমেন্টও পরীক্ষা করা দরকার।",
    ],
    ask: ["When is it most noticeable?", "কখন বেশি হয়?"],
    choices: [
      ["At speed", "গতি বাড়লে", "balance"],
      ["When braking", "ব্রেক করলে", "brakes"],
      ["Over bumps", "গর্তে পড়লে", "bump"],
    ],
  },
  balance: {
    service: 3,
    samples: "at highway speed|at speed|গতি বাড়লে",
    answer: [
      "Speed-related vibration can be linked to wheel balance or tyre condition. A wheel check is a starting point. Severe shaking needs roadside help.",
      "গতির সঙ্গে কাঁপুনি বাড়লে টায়ার ও হুইল ব্যালান্স পরীক্ষা করা দরকার। তীব্র কাঁপুনি হলে চালানো বন্ধ করে সহায়তা নাও।",
    ],
  },
  engine: {
    service: 4,
    samples:
      "fuel consumption|low mileage|mileage kome gese|mileage kom|মাইলেজ কম|check engine|check engine light|warning light|fault code|engine stalls|engine misfire|losing power|diagnostics|rough idle|engine noise|engine light jole|pickup kom|ইঞ্জিন লাইট|ইঞ্জিনে শব্দ|পিকআপ কম|ইঞ্জিন বন্ধ হয়ে যায়",
    answer: [
      "A sensor, ignition or fuel-system issue could produce these symptoms. A fault-code scan can narrow the search. A warning light alone cannot identify a failed part.",
      "সেন্সর, ইগনিশন বা জ্বালানি সরবরাহে সমস্যা হতে পারে। ফল্ট কোড স্ক্যান করলে কারণ খুঁজতে সুবিধা হয়। শুধু বাতি দেখে কোন পার্টস নষ্ট বলা যায় না।",
    ],
    ask: ["What does the warning light look like?", "সতর্কবাতি কেমন দেখাচ্ছে?"],
    choices: [
      ["Steady amber", "হলুদ আলো স্থির", "amber"],
      ["Flashing or red", "লাল বা ঝলকাচ্ছে", "danger"],
      ["No light", "বাতি নেই", "idle"],
    ],
  },
  amber: {
    service: 4,
    samples: "solid amber light|steady amber|হলুদ আলো",
    answer: [
      "An amber engine light needs prompt diagnosis. The workshop can read stored codes and check ignition and sensors. If it flashes or performance changes, stop safely and get assistance.",
      "হলুদ ইঞ্জিন লাইট জ্বললে দ্রুত স্ক্যান করানো দরকার। মেকানিক কোড, ইগনিশন ও সেন্সর দেখবেন। আলো ঝলকালে বা চলার ধরন বদলে গেলে নিরাপদে থেমে সাহায্য নাও।",
    ],
  },
  idle: {
    service: 4,
    samples:
      "rough idle|stalls at idle|jerks on acceleration|accelerate korle jhakuni|ঝাঁকুনি দেয়",
    answer: [
      "Intermittent misfires or air and fuel delivery problems can occur without a light. Tell the mechanic whether the engine was warm and whether the problem repeats.",
      "বাতি না জ্বললেও ইগনিশন বা বাতাস ও জ্বালানির মিশ্রণে সমস্যা থাকতে পারে। ইঞ্জিন গরম ছিল কি না আর কতবার এমন হয় তা মেকানিককে জানাও।",
    ],
  },
  oil: {
    service: 1,
    samples:
      "oil change|routine service|oil filter|engine oil|regular servicing|maintenance service|oil change kora|mobil change|মবিল পরিবর্তন|ইঞ্জিন অয়েল|তেল বদল|রুটিন সার্ভিস",
    answer: [
      "Routine service covers an oil change, filter checks and fluid levels. The correct interval and oil grade depend on your vehicle manual.",
      "রুটিন সার্ভিসে ইঞ্জিন অয়েল বদলানো, ফিল্টার ও ফ্লুইডের মাত্রা পরীক্ষা করা হয়। সঠিক সময় ও তেলের গ্রেড গাড়ির ম্যানুয়াল অনুযায়ী ঠিক করতে হবে।",
    ],
  },
  cooling: {
    service: 7,
    samples:
      "cooling system|coolant change|radiator service|coolant check|cooling fan|কুল্যান্ট বদল|রেডিয়েটর সার্ভিস",
    answer: [
      "A cooling-system check looks for leaks, radiator problems and coolant level. If it is overheating now, stop safely, switch off and arrange roadside help.",
      "কুলিং সিস্টেম পরীক্ষায় লিক, রেডিয়েটর ও কুল্যান্টের মাত্রা দেখা হয়। এখন অতিরিক্ত গরম হলে নিরাপদে থেমে ইঞ্জিন বন্ধ করে রাস্তার সহায়তা নাও।",
    ],
  },
  wash: {
    service: 6,
    samples:
      "wash|clean interior|detailing|polish|dirty seat|gari wash|ধোয়া|পালিশ|পরিষ্কার",
    answer: [
      "Detailing covers exterior washing, polishing and interior cleaning. Mention stains or delicate surfaces when booking.",
      "ডিটেইলিংয়ে বাইরের অংশ ধোয়া, পালিশ আর ভেতর পরিষ্কার করা হয়। দাগ বা সংবেদনশীল কোনো অংশ থাকলে নোটে লিখে দাও।",
    ],
  },
  inspect: {
    service: 8,
    samples:
      "full inspection|used car inspection|pre trip|full checkup|before a trip|long drive|পুরো গাড়ি চেক|লং ড্রাইভ|পুরাতন গাড়ি",
    answer: [
      "A full inspection is available for a general check. It is optional. You can ask the workshop for advice before spending anything.",
      "পুরো গাড়ি পরীক্ষা করার জন্য Full inspection আছে। চাইলে খরচের আগে ওয়ার্কশপের মতামতও নিতে পারো।",
    ],
  },
  bump: {
    samples:
      "over bumps|suspension noise|shock absorber|speed breaker|গর্তে পড়লে|সাসপেনশন",
    answer: [
      "A knock over bumps could involve a suspension mount or a worn bush. This menu has no dedicated suspension repair. Send the symptoms to the workshop for a recommendation.",
      "গর্তে পড়লে শব্দের কারণ সাসপেনশন মাউন্ট বা বুশ ক্ষয় হতে পারে। এটির জন্য আলাদা সার্ভিস তালিকায় নেই। আগে ওয়ার্কশপকে জিজ্ঞেস করো।",
    ],
  },
  ac: {
    samples:
      "ac not cooling|air conditioner|air conditioning|ac thanda hoy na|ac kaj kore na|এসি ঠান্ডা|এসি কাজ করে না",
    answer: [
      "Weak cabin cooling may involve airflow, the compressor or refrigerant loss. Engine cooling is a different system. Ask the workshop if they can inspect the AC before booking.",
      "এসি ঠান্ডা না হলে বাতাস চলাচল, কম্প্রেসর বা রেফ্রিজারেন্ট লিকের সমস্যা হতে পারে। ইঞ্জিনের কুলিং সার্ভিস আলাদা। আগে ওয়ার্কশপে এসির কাজ হয় কি না জেনে নাও।",
    ],
  },
  chain: {
    samples: "bike chain|sprocket|chain noise|chain e awaj|চেইনে শব্দ|চেইন ঢিলা",
    answer: [
      "Chain or sprocket wear can cause a rattle. There is no listed chain service, so ask a mechanic to confirm the correct inspection.",
      "চেইন বা স্প্রকেট ক্ষয় হলে শব্দ হতে পারে। চেইনের জন্য আলাদা প্যাকেজ নেই। কোন পরীক্ষা দরকার মেকানিকের কাছে জেনে নাও।",
    ],
  },
  noise: {
    samples:
      "strange noise|weird sound|sound|noise|vibration|shaking|shobdo|awaj|shobdo hoy|শব্দ|আওয়াজ|কাঁপছে|কাঁপে|কাঁপুনি|কাপছে",
    answer: [
      "The timing of a sound or vibration helps separate wheel, engine and brake problems.",
      "কখন শব্দ বা কাঁপুনি হয় জানলে চাকা, ইঞ্জিন আর ব্রেকের সমস্যা আলাদা করতে সুবিধা হয়।",
    ],
    ask: ["When does it happen?", "কখন হয়?"],
    choices: [
      ["When braking", "ব্রেক করলে", "brakes"],
      ["At speed", "গতি বাড়লে", "balance"],
      ["Over bumps", "গর্তে পড়লে", "bump"],
      ["At startup", "স্টার্ট দিলে", "start"],
    ],
  },
};
const norm = (s) =>
  s
    .normalize("NFC")
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
const tok = (s) => norm(s).split(" ").filter(Boolean);
const features = (s) =>
  tok(s).flatMap((w) =>
    w.length < 3
      ? [w]
      : [
          w,
          w,
          ...Array.from({ length: w.length }, (_, i) =>
            ("^" + w + "$").slice(i, i + 3),
          ),
        ],
  );
const docs = Object.entries(topics).flatMap(([intent, a]) =>
  a.samples.split("|").map((x) => ({ intent, x: norm(x), f: features(x) })),
);
const count = new Map();
for (const { f } of docs)
  for (const k of new Set(f)) count.set(k, (count.get(k) || 0) + 1);
function vector(f) {
  const v = new Map();
  for (const w of f)
    if (count.has(w))
      v.set(w, (v.get(w) || 0) + Math.log(1 + docs.length / count.get(w)));
  let length = Math.hypot(...v.values()) || 1;
  return new Map(Array.from(v, ([w, x]) => [w, x / length]));
}
for (const d of docs) d.v = vector(d.f);
function classify(q) {
  const v = vector(features(q)),
    scores = {};
  for (const { x, intent, v: y } of docs) {
    const match = (" " + q + " ").includes(" " + x + " ");
    let score = 0;
    for (const [w, n] of y) score += n * (v.get(w) || 0);
    if (match) score += 0.43 + Math.min(0.6, x.length / 32);
    scores[intent] = Math.max(scores[intent] || 0, score);
  }
  const [[best, n], [next, m]] = Object.entries(scores).sort(
    (a, b) => b[1] - a[1],
  );
  if (n < 0.64) return "";
  const common =
    /^(amar|ami|amr|ki|gari|gaari|garite|garir|bike|biker|car|hoise|er|te|problem|somossa|somossha|my|the|is|it|a|and|to|when|does|i|on|na|hoy|hocche|hoina|kaj|korle|kore|চালু|হয়|হয়|করে|করলে|না|হচ্ছে|আমার|বাইক|গাড়ি|গাড়ি|হয়েছে|কি|কী|সমস্যা)$/;
  const words = tok(q).filter((w) => w.length >= 3 && !common.test(w));
  if (!words.length) return "";
  if (
    !words.some((w) =>
      docs.some((d) => d.intent === best && tok(d.x).includes(w)),
    ) &&
    n < 0.85
  )
    return "";
  if (!words.some((w) => count.has(w)) && n < 0.93) return "";
  if (
    n - m < 0.08 &&
    topics[best].service !== topics[next].service &&
    next !== "noise" &&
    best !== "noise"
  )
    return "";
  return best;
}
const fire =
  /\b(fire|smoke|smoking|flame|agun|dhua|dhoa|burning|fuel leak|petrol leak|gasoline smell|smell of (gas|petrol|gasoline|fuel)|fuel smell|petrol smell|gas leak)\b|ধোঁ|ধোয়া (বের|উঠ)|ধুয়া|ধুয়া|আগুন|পোড়া গন্ধ|পেট্রোল লিক/;
const danger =
  /br(e|a|ea|ae)k(e|es)? (fel|fail|kaj (kore|korche|kortese|korte|korena|korchena) ?na|kore na|dhorche na|dore na|nis na)|puncture|পাংচার|পাঙ্কচার|t[iy]re.{0,8}flat|চাকা ফেটে|battery (warning|light)|steering stuck|overheat|very hot|engine (is )?(too )?hot|temperature (light|warning|high|red)|boiling|steam|gorom|garom|গরম|বাষ্প|br[ae]+k(e|es)? .{0,20}(fail|weak|not work|not stop|doesnt work|dont work|wont work|wont stop|kaj kore na|kaj korena|kaj kortese na|kaj kore nah|kaj kortesena|kom dhore|kom dore|kaj korche na|dhore na|dhorena|ges(e|he)|dead|soft|lost)|\b(no|weak|lost|bad|soft|spongy|failed|failing) brakes?\b|cant stop|ধরছে না|ব্রেক.{0,17}(ফেল|ফেইল|কাজ কর.{0,6}না|কম ধর|দুর্বল|ধরে না|নষ্ট|হয় না|হচ্ছে না)|grind|blowout|flat (tyre|tire)|oil pressure|oil (warning|light)|steering .{0,10}(lock|fail)|severe shak|flashing|red (light|lamp|warning|battery)|লাল বাতি|ঝলক|ব্রেক নেই|ব্রেক ধরেনা|ব্রেক ধরছে না|ব্রেক পাচ্ছি না|তীব্র কাঁপুনি|তেল লিক|লাল আলো|brake fluid leak|brake pedal.{0,18}floor|leaking fuel|brake nai|brake dhortese na|brake dhortese nah|break nai|engine temp.{0,10}(high|red)|\b(flat tyre|flat tire|brake failure|brakes out|no braking|braking power lost)\b/;
const banglish =
  /\b(amar|ami|gari|gaari|garir|garite|bike er|korle|ken|keno|kore|koto|kivabe|ki|hoy|hoye|hoi|hocche|hoche|hoitese|hoina|hoyna|nay|kharap|kaj|bujhte|bujhtesi|parchi|jani|dhore|dhorche|kape|korbo|lagbe|awaj|shobdo|kotokkhon|jole|nai|niche|nicche|nai|amar|dile|bujhi|ache|tak[a]|kemon|bujhlam|cholbe)\b/;
const isBn = (q) => /[\u0980-\u09ff]/.test(q) || banglish.test(q);
const more = [
  ["When braking", "ব্রেক করলে", "brakes"],
  ["When starting", "স্টার্ট দিলে", "start"],
  ["At speed", "গতি বাড়লে", "balance"],
  ["Not sure", "বুঝতে পারছি না", "unknown"],
];
const bnNum = (n) => n.toLocaleString("bn-BD");
export function respond(state = {}, text, forced, kind, services) {
  const q = norm(text),
    bn = isBn(q) || state.bn === true,
    idx = bn ? 1 : 0;
  const out = (answer, data = {}) => ({ answer, bn, choices: [], ...data });
  const e = (en, bd) => (bn ? bd : en);
  const urgent =
    fire.test(q) || danger.test(q) || forced === "danger" || state.urgent;
  if (urgent) {
    const burning = fire.test(q) || state.fire;
    return out(
      burning
        ? e(
            "Possible fire or fuel hazard. Stop safely, switch off, get everyone away from the vehicle and traffic, and call local emergency services. Do not open the hood or restart.",
            "আগুন বা জ্বালানির ঝুঁকি থাকতে পারে। নিরাপদে থামো, ইঞ্জিন বন্ধ করো, সবাইকে গাড়ি ও ট্রাফিক থেকে দূরে নিয়ে স্থানীয় জরুরি সেবায় কল করো। বনেট খুলবে না বা ইঞ্জিন চালু করবে না।",
          )
        : e(
            "This could be unsafe. Stop in a safe place, switch off and arrange roadside assistance or towing. Do not keep driving or open a hot radiator. For immediate danger call local emergency services.",
            "ঝুঁকি থাকতে পারে। নিরাপদ জায়গায় থেমে ইঞ্জিন বন্ধ করো। আর চালিয়ে যেও না। রাস্তার সহায়তা বা টোইংয়ের ব্যবস্থা করো। গরম রেডিয়েটর খুলবে না। জরুরি বিপদে স্থানীয় জরুরি সেবায় কল করো।",
          ),
      { urgent: true, fire: burning },
    );
  }
  if (
    /safe to|can i drive|can i ride|chalabo|chalate|চালাতে|চালানো|চালাব/.test(q)
  )
    return out(
      e(
        "I cannot confirm whether it is safe to drive remotely. If unsure, avoid driving and arrange professional help.",
        "দূর থেকে চালানো নিরাপদ কি না নিশ্চিত করতে পারি না। সন্দেহ থাকলে গাড়ি চালিও না, পেশাদার সহায়তা নাও।",
      ),
    );
  if (
    /(mechanic|human|workshop|মেকানিক).*(talk|chat|help|ask|contact|কথা)|talk to|ask a mechanic|মানুষের সাহায্য/.test(
      q,
    )
  )
    return out(
      e(
        "Use Ask the workshop to review your note before sending it. Replies appear in Support.",
        "Ask the workshop চাপো। কী পাঠাবে তা আগে দেখে নিতে পারবে। উত্তর Support-এ পাবে।",
      ),
    );
  if (/opening hours|time slots|open time|কখন খোলে|কয়টায়|koytay/.test(q))
    return out(
      e(
        "Intake slots run from 09:00 to 17:00 Dhaka time, with a break at 13:00. Select a service and date to see available times.",
        "ঢাকার সময় সকাল ৯টা থেকে বিকেল ৫টা পর্যন্ত স্লট আছে। দুপুর ১টায় বিরতি। সার্ভিস ও তারিখ বেছে খালি সময় দেখো।",
      ),
    );
  if (/cancel|reschedule|বাতিল|সময় বদল/.test(q))
    return out(
      e(
        "Open Bookings and select the visit. You can reschedule a requested visit and cancel before the estimate is approved.",
        "Bookings থেকে ভিজিট খোলো। Requested অবস্থায় সময় বদলানো যায়। কোটেশন অনুমোদনের আগে বুকিং বাতিল করা যায়।",
      ),
    );
  if (/^(hello|hi|hey|হ্যালো|salam)$/.test(q))
    return out(
      e(
        "Tell me what you hear, see or feel, and when it happens.",
        "কী শব্দ, আলো বা সমস্যা দেখছ আর কখন হয় বলো।",
      ),
      { choices: more },
    );
  const unknown =
    /no idea|dont know|do not know|no clue|not sure|janina|নিশ্চিত নই|bujhi na|bujhte|bujhtesi|jani na|bujhlam na|জানি না|বুঝতে|বুঝি না|কোনোটাই/.test(
      q,
    );
  let key = forced || "";
  if (!key && state.choices)
    key =
      state.choices.find((c) =>
        c.slice(0, 2).some((x) => norm(x) === q),
      )?.[2] || "";
  if (key === "danger") return respond(state, text, "danger", kind, services);
  if (!key && state.key === "start" && /click|টিক|ক্লিক|tik tik|dim/.test(q))
    key = "click";
  if (!key && state.key === "start" && /crank|ghure|ঘোরে/.test(q))
    key = "crank";
  if (!key && state.key === "engine" && /red|লাল/.test(q))
    return respond(state, text, "danger", kind, services);
  if (!key && state.key === "brakes" && /squea|চিঁ|chi chi/.test(q))
    key = "squeak";
  if (
    !key &&
    /suspension|chain|air conditioner|\bac\b|এসি|সাসপেনশন|চেইন/.test(q)
  )
    key = /chain|চেইন/.test(q)
      ? "chain"
      : /সাসপেনশন|suspension/.test(q)
        ? "bump"
        : "ac";
  const price =
    /khoroch|khoroc|kotokhon|koto khon|time lagbe|price|how much|cost|koto|taka|dam|charge koto|কত|খরচ|দাম|ফি|কতক্ষণ|how long|duration|সময়|সময়/.test(
      q,
    );
  const detail =
    /why|cause|what next|why this|next step|included|keno|ki korbo|কেন|কারণ|কি করব|কী করব|কি কি/.test(
      q,
    );
  if (
    !key &&
    /(\b(brakes?|brek|braking|break)\b|ব্রেক)/.test(q) &&
    /(শব্দ|আওয়া|কাঁপ|চাপলে|করলে|kape|korle|chaple|awaj|awaz|shobdo|noise|squeak|sound|vibrat|shak)/.test(
      q,
    )
  )
    key = "brakes";
  if (
    !key &&
    /\b(start|self)\b.{0,15}\b(ney|nei|niche|nicche|nise|hochche|hocche|hoye|hoy|hoi|hoitese|hocche|niteche) ?nah?\b/.test(
      q,
    )
  )
    key = "start";
  if (!key && !unknown) key = classify(q);
  if (!forced && key === "" && state.key && (price || detail) && !unknown)
    key = state.key;
  if (!key && price && !state.key && !unknown)
    return out(
      e(
        "Which service do you want a price for? Select one below.",
        "কোন সার্ভিসের দাম জানতে চাও? নিচে বেছে নাও।",
      ),
      {
        menu: true,
        choices: services.map((s) => [
          s.title,
          s.title,
          [
            "oil",
            "brakes",
            "wheel",
            "engine",
            "start",
            "wash",
            "cooling",
            "inspect",
          ][s.id - 1],
        ]),
      },
    );
  if (!topics[key] || key === "unknown" || (unknown && !forced && state.key)) {
    const final = unknown || !!state.uncertain || key === "unknown";
    return out(
      final
        ? e(
            "I still can’t narrow this down. I won’t pick a repair. Send your description to the workshop for human review, or choose a general inspection yourself.",
            "এখনও কারণটা বোঝা যাচ্ছে না। আন্দাজ করে সার্ভিস বেছে দিচ্ছি না। ওয়ার্কশপে লিখে মতামত নিতে পারো, অথবা চাইলে নিজে সাধারণ পরীক্ষা বেছে নিতে পারো।",
          )
        : e(
            "I need one more detail. What changes when you start, brake, turn or speed up? Are there any warning lights?",
            "আরেকটু তথ্য দরকার। স্টার্ট, ব্রেক, বাঁক বা গতি বাড়ানোর সময় কী হয়? কোনো সতর্কবাতি জ্বলে কি?",
          ),
      { uncertain: true, choices: final ? [] : more },
    );
  }
  const t = topics[key],
    s = services.find((x) => x.id === t.service);
  let a = t.answer[idx];
  if (s && (price || state.menu || (detail && key === state.key))) {
    const fee = s[kind.toLowerCase()];
    const info = e(
      s.title +
        " for a " +
        kind.toLowerCase() +
        " costs ৳" +
        fee.toLocaleString("en-US") +
        " in labour and takes about " +
        s.minutes +
        " minutes. Parts need a separate quote and your approval.",
      s.title +
        " এর " +
        (kind === "Car" ? "গাড়ির" : "বাইকের") +
        " সার্ভিস চার্জ ৳" +
        bnNum(fee) +
        "। আনুমানিক " +
        bnNum(s.minutes) +
        " মিনিট লাগবে। যন্ত্রাংশের খরচ আলাদা, আগে তোমার অনুমতি লাগবে।",
    );
    a = price || state.menu ? info : a + " " + info;
  } else if (t.ask) a += " " + t.ask[idx];
  return out(a, { service: t.service, key, choices: t.choices || [] });
}
export function detectKind(text, fallback) {
  const q = norm(text);
  return /\b(bike|biker|motorcycle|scooter|motorbike)\b|বাইক|মোটরসাইকেল/.test(q)
    ? "Bike"
    : /\b(car|gari|garir|garite|gaari)\b|গাড়ি|গাড়ি/.test(q)
      ? "Car"
      : fallback;
}
