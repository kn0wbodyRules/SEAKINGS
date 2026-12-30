import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import worker from "./dist/server/index.js";
const sqlite = new DatabaseSync(":memory:");
for (const f of readdirSync("drizzle")
  .filter((f) => f.endsWith(".sql"))
  .sort())
  sqlite.exec(readFileSync("drizzle/" + f, "utf8"));
const token = crypto.randomUUID();
let menuReads = 0;
const env = {
  MANAGEMENT_TOKEN: token,
  DB: {
    prepare(sql) {
      if (sql.includes("FROM products LEFT JOIN")) menuReads++;
      const stmt = sqlite.prepare(sql);
      let params = [];
      return {
        bind(...a) {
          params = a;
          return this;
        },
        first() {
          return stmt.get(...params);
        },
        run() {
          return stmt.run(...params);
        },
        all() {
          return { results: stmt.all(...params) };
        },
      };
    },
  },
};
const origin = "https://example.test";
const call = (route, data, headers = {}) =>
  worker.fetch(
    new Request(origin + "/api/" + route, {
      method: data ? "POST" : "GET",
      body: data && JSON.stringify(data),
      headers: { origin, "content-type": "application/json", ...headers },
    }),
    env,
  );
const auth = { authorization: "Bearer " + token };
test("sales comparisons allow named nut products while dietary questions get a handoff",async()=>{
  let count=0;
  env.AI={run:async(_,opts)=>{
    count++;
    assert.match(opts.messages[0].content,/computedPlan/);
    return {response:"Let’s compare those two.\nTOOL|result"};
  }};
  try{
    const result=await (await call("chat",{message:"Compare Cloud 9 and Nut Corner"},{"cf-connecting-ip":"192.0.2.52"})).json();
    assert.equal(result.text,"Let’s compare those two.");
    assert.deepEqual(result.sales.ids,["1-5","1-3"]);
    assert.equal((await (await call("chat",{message:"Nut Corner nut allergy"})).json()).action,"safety");
    assert.equal(count,1);
  }finally{delete env.AI;}
});


test("conversation goes to the model and an old pick cannot override a correction",async()=>{
  const headers={"cf-connecting-ip":"192.0.2.55"};
  let response="Which flavours do you like?";
  let messages;
  env.AI={run:async(_,opts)=>{messages=opts.messages;return {response}}};
  try {
    for(const message of ["ice creams","பலூடா வேணும்","enna try pannalaam?"]){
      const answer=await (await call("chat",{message},headers)).json();
      assert.equal(answer.text,response);
      assert.equal(messages.at(-1).content,message);
    }
    const history=[["hi","Hi"],["ice cream","What flavour?"],["mango","Mango"],["?","Mango scoop"],["no mango, strawberry instead","Strawberry"],["ok","Anything else?"]];
    response="Which one did you mean?\nTOOL|price|3-28";
    const body={message:"how much is that?",history,picks:["3-28"]};
    const correction=await (await call("chat",body,headers)).json();
    assert.equal(messages.length,14);
    assert.equal(correction.sales,undefined);
    response="Here you go.\nTOOL|price|3-28";
    const result=await (await call("chat",body,headers)).json();
    assert.equal(result.rows[0].name,"Strawberry");
  } finally {delete env.AI;}
});

test("tools preserve group totals and reject off-category combinations",async()=>{
  const headers={"cf-connecting-ip":"192.0.2.56"};
  let response="Try 3-24";
  env.AI={run:async()=>({response})};
  const ask=message=>call("chat",{message},headers);
  try {
    const normalized=await (await ask("vanilla scoop")).json();
    assert.deepEqual(normalized.ids,["3-24"]);
    response="Try [1-3]";
    assert.equal((await ask("chocolateum vanillavum sentha maari falooda venum")).status,502);
    response="Here is a plan.\nTOOL|budget|300|scoop";
    // The in-memory fixture has no current delivery prices.
    const result=await (await ask("3 friends, budget ₹300 total")).json();
    assert.equal(result.sales.tool,"noMatch");
  }finally{delete env.AI;}
});

test("chat rejects personal details and untrusted output, limits requests before inference", async () => {
  await call("manage/product",{id:"0-0",status:"sold_out",price:null},auth);
  sqlite.exec("INSERT INTO printed_menu VALUES ('shop-mango','F6','falooda','Mango Falooda',190,'0-9','2026-12-19','fixture')");
  let calls=0;
  const message="Something refreshing for this heat";
  env.AI={run:async(model,options)=>{
    calls++;
    if(calls===6) return {response:"TOOL|price|1-0"};
    assert.ok(options.messages[0].content.includes("Mango Falooda"));
    assert.ok(!options.messages[0].content.includes("0-0 Strawberry Falooda"));
    return {response:["Try [0-9] for something fruity.","<script>","Try [0-0]","Try [99-99]","₹500"][calls-1]};
  }};
  try {
    assert.equal((await call("chat",{message:"phone 9876543210"})).status,400);
    assert.equal((await call("chat",{message},{origin:"https://test.invalid"})).status,403);
    assert.equal((await (await call("chat",{message:"milk allergy"})).json()).action,"safety");
    assert.equal(calls,0);
    assert.deepEqual(await (await call("chat",{message})).json(),{text:"Try [0-9] for something fruity.",ids:["0-9"]});
    for(let i=0;i<4;i++)assert.equal((await call("chat",{message})).status,502);
    assert.equal((await call("chat",{message})).status,429);
    const named=await (await call("chat",{message:"Tell me the going tariff for Chococino"},{"cf-connecting-ip":"192.0.2.11"})).json();
    assert.deepEqual(named.sales.ids,["2-5"]);
    env.AI.run=async (_,options)=>{
      assert.equal(options.messages.at(-2).content,"How about Mango Falooda?");
      return {response:"I suggested [0-9] because you like mango."};
    };
    const followUp=await call("chat",{message:"Why that one?",channel:"shop",picks:["0-9"],history:[["mango","How about Mango Falooda?"]]},{"cf-connecting-ip":"192.0.2.12"});
    assert.deepEqual(await followUp.json(),{text:"I suggested [0-9] because you like mango.",ids:["0-9"]});
    sqlite.exec("UPDATE totals SET count=80 WHERE event='chat'");
    assert.equal((await call("chat",{message},{"cf-connecting-ip":"192.0.2.10"})).status,429);
    assert.equal(calls,6);
  } finally {delete env.AI;}
});
