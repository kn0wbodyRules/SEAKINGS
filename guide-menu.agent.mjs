import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const context = vm.createContext({});
for (const file of ["shared.js", "menu.js", "guide-menu.js", "guide-memory.js"]) {
  vm.runInContext(
    fs.readFileSync(new URL("./public/" + file, import.meta.url), "utf8"),
    context,
  );
}
const lookup = vm.runInContext(
  "(text, unavailable) => matchGuideMenu(text, menu.map(item => item.name === unavailable ? {...item, status:'sold_out'} : item))",
  context,
);
const names = (result) => Array.from(result.items, ({ name }) => name);

test("Tanglish and Tamil chocolate plus vanilla falooda have no exact match", () => {
  for (const query of [
    "enauku chocolateum vanillavum sentha maari falooda venum",
    "சாக்லேட் மற்றும் வெண்ணிலா சேர்ந்து பலூடா வேணும்",
  ]) {
    assert.equal(lookup(query).kind, "noMatch");
    assert.deepEqual(names(lookup(query)), []);
  }
});

test("listed combinations contain every flavour in one item", () => {
  assert.deepEqual(names(lookup("vanilla and chocolate specials")), [
    "Nut Corner",
    "Cloud 9",
    "Colour Plus",
  ]);
  assert.deepEqual(names(lookup("vanilla + chocolate + raspberry together")), [
    "Cloud 9",
  ]);
  assert.deepEqual(names(lookup("rocky road and butterscotch falooda")), [
    "Falooda Fiesta",
  ]);
  assert.deepEqual(names(lookup("Chocolate Falooda")), ["Chocolate Falooda"]);
});

test("sold-out matches and ambiguous requests don't return unrelated items", () => {
  assert.equal(
    lookup("rocky road and butterscotch falooda", "Falooda Fiesta").kind,
    "soldOut",
  );
  assert.equal(lookup("vanilla or chocolate falooda").kind, "clarify");
  assert.equal(lookup("vanilla falooda without chocolate").kind, "clarify");
  assert.equal(lookup("vanilla and ginger falooda").kind, "clarify");
});

const comboScenarios = [
  [
    ["Falooda Fiesta"],
    "Rocky Road with butterscotch in a falooda",
    "ராகி ரோடும் பட்டர்ஸ்காட்சும் சேர்ந்து ஃபலூடா வேணும்",
    "rocky road um butterscotch um serndhu oru faluda venum",
  ],
  [
    ["Golden Galaxy"],
    "I'd like a caramel and Rocky Road sundae",
    "காரமல் மற்றும் ராக்கி ரோட் சண்டே",
    "caramelum rocky roadum mix panna sundae iruka",
  ],
  [
    ["Chococino"],
    "Coffee and chocolate in the same sundae",
    "காபியும் சாக்லேட்டும் உள்ள சண்டே",
    "kaapi um chocolate um sentha sundae",
  ],
  [
    ["Nut Corner", "Cloud 9", "Colour Plus"],
    "Vanilla and chocolate specials please",
    "வெண்ணிலாவும் சாக்லேட்டும் கலந்த ஸ்பெஷல்",
    "vanila chocolate rendu flavour um irukura special",
  ],
  [
    ["Cloud 9"],
    "Vanilla, chocolate and raspberry together",
    "வெண்ணிலா, சாக்லேட் மற்றும் ராஸ்பெர்ரி கலந்து",
    "vanilla chocolate raspberry moonum mix ah venum",
  ],
  [
    ["Colour Plus"],
    "Pista, mango and chocolate in one dessert",
    "பிஸ்தா மாம்பழம் சாக்லேட் மூணும் சேர்ந்து",
    "pistha maanga choco moonum setha maari",
  ],
  [
    ["Butterscotch Nutties"],
    "Rocky Road butterscotch special",
    "ராக்கி ரோட் பட்டர் ஸ்காட்ச் ஸ்பெஷல்",
    "butterscotch rocky road special sollunga",
  ],
  [
    ["Blackcurrant Nutties"],
    "Blackcurrant and raisin nut in one",
    "பிளாக் கரண்ட் மற்றும் ரெய்சின் நட் சேர்ந்து",
    "black currant um raisin nut um irukka",
  ],
  [
    ["Big Ben"],
    "Caramel and vanilla specials",
    "கேரமல் மற்றும் வெனிலா ஸ்பெஷல்",
    "caramel vanilla rendu flavour special",
  ],
  [
    ["Peach Cardinal"],
    "Kesar, chocolate and vanilla special",
    "கேசர் பாதாம், சாக்லேட், வெண்ணிலா ஸ்பெஷல்",
    "kesar badam vanilla chocolate moonu flavour special",
  ],
  [
    ["Lychee Wonder"],
    "Vanilla and lychee together",
    "லிச்சி மற்றும் வெண்ணிலா கலந்து",
    "litchi vanila serndha maari",
  ],
  [
    ["Coffee Carnival"],
    "Coffee and vanilla in one special",
    "காபி வெண்ணிலா சேர்ந்து ஸ்பெஷல்",
    "kaapi vanila mix special",
  ],
  [
    [],
    "Chocolate and vanilla falooda",
    "சாக்லேட் வெண்ணிலா சேர்ந்து ஃபலூடா",
    "enauku chocolateum vanillavum sentha maari falooda venum",
  ],
  [
    [],
    "Mango, pista and chocolate milkshake",
    "மாம்பழம் பிஸ்தா சாக்லேட் மில்க்ஷேக்",
    "maanga pista choco moonum shake ah",
  ],
  [
    [],
    "Raspberry and vanilla sundae",
    "ராஸ்பெர்ரியும் வெண்ணிலாவும் கலந்து சண்டே",
    "raspberry vanilla serndha sundae",
  ],
  [
    [],
    "Coffee and mango together",
    "காபி மற்றும் மாம்பழம் சேர்ந்து",
    "kaapi maanga mix ah edhachu",
  ],
  [
    [],
    "Butterscotch, Rocky Road and strawberry falooda",
    "பட்டர்ஸ்காட்ச் ராக்கி ரோட் ஸ்ட்ராபெர்ரி பலூடா",
    "butterscotch rocky road strawberry moonum faluda",
  ],
  [
    [],
    "Coconut and chocolate shake",
    "தேங்காய் சாக்லேட் ஷேக்",
    "coconut um chocolate um shake la",
  ],
];
for (const [index, [expected, ...queries]] of comboScenarios.entries()) {
  for (const [language, query] of queries.entries()) {
    test(`combo ${index + 1} · ${["English", "Tamil", "Tanglish"][language]}`, () => {
      const result = lookup(query);
      assert.deepEqual(names(result), expected, query);
      assert.equal(result.kind, expected.length ? "match" : "noMatch", query);
    });
  }
}

test("a menu title alone cannot establish a multi-flavour recipe", () => {
  const inferred = vm.runInContext(
    'matchGuideMenu("vanilla and mango", [{ name: "Vanilla Mango", c: { id: 1 } }])',
    context,
  );
  assert.equal(inferred.kind, "noMatch");
  assert.deepEqual(names(inferred), []);
});

test("the existing chat form renders the no-match reply and links real matches", async () => {
  const script = fs.readFileSync(
    new URL("./public/guide-page.js", import.meta.url),
    "utf8",
  );
  const formHandler = script.slice(
    script.indexOf("function guideMenuReply"),
    script.indexOf("\n};", script.indexOf('$("#query").onsubmit')) + 3,
  );
  const send = vm.runInContext(
    `async (value) => {
    const input = { value };
    const salesQuestion = value=>value;
    const channelRequest = ()=>null;
    const purchaseChannel=()=>"zomato";
    const AbortController = class { signal = {} };
    const messages = { lastElementChild:{ textContent:"" }, append() {}, insertAdjacentHTML(_, html) { this.html = html; } };
    const form = {};
    const choosePrices=()=>{}, waitForReply=()=>()=>{};
    const setSending=()=>{};
    messages.querySelector=()=>null;
    const $ = (selector) => ({ "#purchase":{}, "#query button": {}, "#query": form, "#query input": input, "#messages": messages })[selector];
    const document = { createElement: () => ({ remove() {} }) };
    const link = (path, name) => '<a href="#' + path + '">' + name + '</a>';
    const itemRow = (item) => link("item/" + item.id, item.name);
    const chatPick = (_, inside) => inside, chatPicks = () => "";
    const order = "Order on Zomato";
    ${fs.readFileSync(new URL("./public/guide-chat.js", import.meta.url), "utf8")}
    ${formHandler}
    await form.onsubmit({ preventDefault() {} });
    return messages.html;
  }`,
    context,
  );
  const missing = await send(comboScenarios[12][3]);
  assert.match(missing, /indha combination menu la illa/i);
  assert.doesNotMatch(missing, /#item\//);
  const match = await send(comboScenarios[4][3]);
  assert.match(match, /#item\/1-5">Cloud 9/);
  assert.doesNotMatch(match, /Vanilla Falooda|Chocolate Falooda/);
});

test("names are recognised, ordinary words are not", () => {
  const found = (text) => {
    context.said = text;
    return vm.runInContext("spokenNames(said).map((n) => n.name).join()", context);
  };
  for (const [text, name] of [
    ["I'm Ravi", "Ravi"], ["im ravi", "ravi"], ["I am Mohammed Ismail", "Mohammed Ismail"], ["I’m Priya, one mango shake", "Priya"],
    ["my name is ravi kumar", "ravi kumar"], ["my name is Ravi and I like pista", "Ravi"], ["I'm S. Ravi", "S. Ravi"],
    ["This is Divya", "Divya"], ["Karthik here", "Karthik"], ["naan Priya", "Priya"], ["en peru Selvi", "Selvi"],
    ["நான் ரவி", "ரவி"], ["என் பெயர் ரவி", "ரவி"], ["call me Anu", "Anu"],
  ])
    assert.equal(found(text), name, text);
  for (const text of [
    "I'm hungry", "i am looking for a mango shake", "I'm not sure", "im in the mood for chocolate", "I'm a chocolate person",
    "I'm vegetarian", "This is good", "it's too sweet", "It's for my son", "is anyone here", "I'm here", "call me later", "i'm very thirsty",
    "I'm from Trichy", "naan varen", "naan mango saapten", "நான் மாம்பழம் சாப்பிடணும்", "I'm allergic", "I am with 3 friends", "mango falooda",
  ])
    assert.equal(found(text), "", text);
});

function openGuideBrowser(storage = new Map(), now = () => Date.now()) {
  const browser = vm.createContext({
    Date: { now },
    localStorage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
      removeItem: (key) => storage.delete(key),
    },
  });
  for (const file of ["shared.js", "menu.js", "guide-menu.js", "guide-memory.js"]) {
    vm.runInContext(
      fs.readFileSync(new URL("./public/" + file, import.meta.url), "utf8"),
      browser,
    );
  }
  return vm.runInContext(
    "({ ask: (text, soldOut) => recommendWithGuideMemory(text, menu.map(item => item.name === soldOut ? {...item, status:'sold_out'} : item)), clear: clearGuideMemory })",
    browser,
  );
}

test("preferences are remembered automatically after reopening the guide", () => {
  const storage = new Map();
  const first = openGuideBrowser(storage);
  assert.deepEqual(names(first.ask("mango scoop")), ["Mango"]);
  const reopened = openGuideBrowser(storage);
  const reply = reopened.ask("What about a shake?");
  assert.equal(reply.reused, true);
  assert.deepEqual(names(reply), ["Mango Milkshake"]);
  assert.equal(storage.size, 1);
  const records = JSON.parse([...storage.values()][0]);
  assert.equal(records.length, 2);
  const record = records.at(-1);
  assert.deepEqual(record.flavours, ["mango"]);
  assert.deepEqual(Object.keys(record).sort(), [
    "flavours",
    "format",
    "learn",
    "productId",
    "savedAt",
  ]);
});

test("remembered requests keep all requested flavours and honour a new explicit request", () => {
  const browser = openGuideBrowser();
  assert.deepEqual(
    names(browser.ask("vanilla chocolate raspberry moonum mix ah venum")),
    ["Cloud 9"],
  );
  assert.deepEqual(names(browser.ask("Suggest something")), ["Cloud 9"]);
  assert.equal(browser.ask("Same but a shake").kind, "noMatch");
  assert.deepEqual(names(browser.ask("mango shake")), ["Mango Milkshake"]);
});

test("a separate browser starts fresh and clearing or expiry removes preferences", () => {
  const storage = new Map();
  const now = Date.now();
  const first = openGuideBrowser(storage, () => now);
  first.ask("mango scoop");
  assert.equal(openGuideBrowser().ask("Suggest something").kind, "unknown");
  assert.equal(
    openGuideBrowser(storage, () => now + 31 * 86400000).ask(
      "Suggest something",
    ).kind,
    "unknown",
  );
  first.clear();
  assert.equal(storage.size, 0);
  assert.equal(
    openGuideBrowser(storage).ask("Suggest something").kind,
    "unknown",
  );
});

test("repeat flavour and product requests outweigh the latest one-off request", () => {
  const storage = new Map();
  const browser = openGuideBrowser(storage);
  browser.ask("Falooda Fiesta");
  browser.ask("rocky road and butterscotch falooda");
  browser.ask("ராகி ரோடும் பட்டர்ஸ்காட்சும் சேர்ந்து ஃபலூடா வேணும்");
  browser.ask("Vanilla Falooda");
  const reopened = openGuideBrowser(storage);
  const reply = reopened.ask("What do you recommend?");
  assert.equal(reply.personalised, true);
  assert.equal(names(reply)[0], "Falooda Fiesta");
  assert.equal(names(reopened.ask("Suggest a falooda"))[0], "Falooda Fiesta");
  assert.equal(JSON.parse([...storage.values()][0]).length, 4);
  assert.deepEqual(names(reopened.ask("mango shake")), ["Mango Milkshake"]);
  assert.ok(
    !names(reopened.ask("Suggest something", "Falooda Fiesta")).includes(
      "Falooda Fiesta",
    ),
  );
});

test("history is bounded and each request expires individually", () => {
  const storage = new Map();
  let now = Date.now();
  const browser = openGuideBrowser(storage, () => now);
  for (let i = 0; i < 26; i++) browser.ask("Mango Falooda");
  assert.equal(JSON.parse([...storage.values()][0]).length, 24);
  now += 20 * 86400000;
  browser.ask("Nut Corner");
  now += 11 * 86400000;
  const reply = browser.ask("Suggest something");
  assert.equal(names(reply)[0], "Nut Corner");
  assert.equal(JSON.parse([...storage.values()][0]).length, 1);
});

test("older single-request memory still contributes to recommendations", () => {
  const storage = new Map([
    [
      "seakings.guide.preferences.v1",
      JSON.stringify({
        flavours: ["mango"],
        format: "6",
        savedAt: Date.now(),
      }),
    ],
  ]);
  const browser = openGuideBrowser(storage);
  assert.equal(names(browser.ask("Suggest something"))[0], "Mango Milkshake");
});

test("interleaved English, Tamil and Tanglish histories stay isolated across reloads", () => {
  const scenarios = [
    {
      requests: ["Mango falooda please", "Mango Falooda"],
      prompt: "Any picks for me today?",
      first: "Mango Falooda",
    },
    {
      requests: ["காபி சாக்லேட் சேர்ந்து சண்டே", "காபி மற்றும் சாக்லேட் கலந்த சண்டே"],
      prompt: "என்ன சாப்பிடலாம்?",
      first: "Chococino",
    },
    {
      requests: ["vanilla chocolate raspberry moonum mix ah venum", "Cloud 9"],
      prompt: "enna try panlaam?",
      first: "Cloud 9",
    },
  ].map((scenario) => {
    const storage = new Map();
    return { ...scenario, storage, browser: openGuideBrowser(storage) };
  });

  for (let i = 0; i < 2; i++) {
    for (const user of scenarios) user.browser.ask(user.requests[i]);
  }

  const snapshots = scenarios.map(({ storage }) => [...storage.entries()]);
  assert.equal(openGuideBrowser().ask("Any suggestions?").kind, "unknown");
  for (const user of scenarios) {
    user.browser = openGuideBrowser(user.storage);
    assert.equal(names(user.browser.ask(user.prompt))[0], user.first);
  }
  scenarios[1].browser.clear();
  assert.equal(scenarios[1].storage.size, 0);
  for (const i of [0, 2])
    assert.deepEqual([...scenarios[i].storage.entries()], snapshots[i]);
});

test("disliked flavours are not learned as positive preferences", () => {
  const storage = new Map();
  const browser = openGuideBrowser(storage);
  browser.ask("Mango Falooda");
  const before = [...storage.entries()];
  for (const query of [
    "I don't like chocolate shake",
    "சாக்லேட் பிடிக்காது",
    "chocolate pidikala",
  ]) {
    assert.equal(browser.ask(query).kind, "clarify");
  }
  assert.deepEqual([...storage.entries()], before);
  assert.equal(names(browser.ask("Any picks?"))[0], "Mango Falooda");
});
