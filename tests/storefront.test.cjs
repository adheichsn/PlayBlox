const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const ts=require("typescript");
const modules=new Map();
function load(rel) {
  const file=path.resolve(__dirname,"..",rel);
  if(modules.has(file))return modules.get(file).exports;
  const m={exports:{}};modules.set(file,m);
  const {outputText}=ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}});
  new Function("module","exports","require",outputText)(m,m.exports,id=>id.startsWith(".")?load(path.join(path.dirname(file),id+".ts")):require(id));
  return m.exports;
}
const {catalogTables}=load("lib/catalog-schema.ts");
const {fetchCatalog,getConfig}=load("lib/server/catalog-fetch.ts");
const {mapCatalog,quoteCustom}=load("lib/catalog-view.ts");
const env={SUPABASE_URL:"https://testing.supabase.co",SUPABASE_PUBLISHABLE_KEY:"sb_publishable_mock12345678"};
const config=getConfig(env);
const empty=()=>Object.fromEntries(catalogTables.map(t=>[t,[]]));
const base=(id,extra={})=>({id,sort_order:0,is_published:true,...extra});
const art={art_source:"local",art_path:"/art/qa.webp"};
const game=base("g",{slug:"qa-game",name:"QA Game",genre:"Test",description:"Test",featured_rank:1,...art});
const cat=base("c",{slug:"qa-cat",name:"QA Category",kind:"game_item",storefront_group:"gamepass"});
const rc=base("rc",{slug:"qa-robux",name:"QA Robux",kind:"robux",storefront_group:"robux"});
const method=base("m",{code:"qa-method",name:"QA Method",description:"Test",recipient_type:"username",sla_min_days:5,sla_max_days:8,custom_amount_enabled:true,custom_min_amount:100,custom_max_amount:1000,custom_step:100,custom_unit_price_idr:124});
const product=base("p",{slug:"qa-item",name:"QA Item",kind:"game_item",category_id:"c",game_id:"g",robux_method_id:null,robux_amount:null,description:"test",price_idr:29999,availability:"preview",...art});
const sku=base("s",{...product,id:"s",slug:"qa-sku",name:"QA 100 Robux",kind:"robux",category_id:"rc",game_id:null,robux_method_id:"m",robux_amount:100,price_idr:12001});
const banner=base("b",{slug:"qa-banner",label:"QA",title:"QA Banner",description:"Test",cta:"Lihat",target_type:"game",game_id:"g",background_color:"#123456",starts_at:null,ends_at:null,...art});
const ann=base("a",{slug:"qa-ann",message:"QA announcement",starts_at:null,ends_at:null});
const populated=()=>({...empty(),playblox_games:[game],playblox_catalog_categories:[cat,rc],playblox_robux_methods:[method],playblox_products:[product,sku],playblox_homepage_banners:[banner],playblox_announcements:[ann]});
function mock(rows,override) {
  const calls=[];
  const fetcher=async(url,options)=>{
    calls.push({url,options});
    assert.equal(url.origin,config.origin);assert.equal(options.headers.apikey,config.key);
    assert.equal(options.method,"GET");assert.equal(options.redirect,"error");assert.equal(options.cache,"no-store");assert.ok(options.signal);
    assert.equal(url.searchParams.get("is_published"),"eq.true");
    const table=url.pathname.split("/").at(-1);
    const off=Number(url.searchParams.get("offset"));
    assert.equal(url.searchParams.get("order"),"sort_order.asc,id.asc");
    const result=override?.(table,off);if(result)return result;
    const all=rows[table]; const batch=all.slice(off,off+200);
    return new Response(JSON.stringify(batch),{headers:{"Content-Range":batch.length?`${off}-${off+batch.length-1}/${all.length}`:"*/0"}});
  };
  return {fetcher,calls};
}
test("empty database returns an empty successful snapshot; six GETs only",async()=>{
  const {fetcher,calls}=mock(empty());const view=await fetchCatalog(config,fetcher);
  assert.equal(view.state,"ready");assert.equal(view.mode,"supabase");
  for(const k of ["games","products","categories","methods","skus","banners","announcements"])assert.deepEqual(view[k],[]);
  assert.equal(calls.length,6);
});
test("all published content mapped from the six actual tables",async()=>{
  const result=await fetchCatalog(config,mock(populated()).fetcher);
  assert.equal(result.games[0].count,1);assert.equal(result.products[0].price,29999);
  assert.equal(result.products[0].id,"p");assert.equal(result.products[0].gameName,"QA Game");
  assert.equal(result.categories[1].slug,"qa-robux");
  assert.equal(result.skus[0].price,12001);assert.equal(result.banners[0].href,"/games/qa-game");
  assert.deepEqual(result.announcements,["QA announcement"]);
  assert.equal(quoteCustom(result.methods[0],200),24800);
  for(const amt of [99,150,1100,100.5,NaN,Infinity])assert.equal(quoteCustom(result.methods[0],amt),null);
});
test("mapper rejects drafts/orphans, expired and future messages, unsafe artwork",()=>{
  const rows=populated();
  rows.playblox_games.push(base("draft",{...game,id:"draft",slug:"draft",is_published:false}));
  rows.playblox_games[0]={...game,art_path:"//example.net/qa.webp"};
  rows.playblox_products.push({...product,id:"orphan",game_id:"draft"},{...product,id:"hidden-cat",category_id:"missing"},{...sku,id:"hidden-method",robux_method_id:"missing"},{...product,id:"draft-product",is_published:false});
  rows.playblox_homepage_banners.push({...banner,id:"future",starts_at:"2027-01-01T00:00:00Z"},{...banner,id:"orphan",game_id:"draft"});
  rows.playblox_announcements.push({...ann,id:"old",ends_at:"2026-12-22T00:00:00Z"});
  const v=mapCatalog(rows,Date.parse("2026-12-23T00:00:00Z"));
  assert.equal(v.games.length,1);assert.equal(v.games[0].art,"");assert.equal(v.products.length,1);assert.equal(v.skus.length,1);
  assert.equal(v.banners.length,1);assert.equal(v.announcements.length,1);
  rows.playblox_products[0]={...product,art_source:"storage",art_path:"test.webp"};assert.equal(mapCatalog(rows).products[0].art,"");
});
test("pagination loads all rows without silently truncating",async()=>{
  const rows=populated();rows.playblox_games=Array.from({length:201},(_,i)=>({...game,id:String(i),slug:"qa-"+i,sort_order:i}));
  const {fetcher,calls}=mock(rows);assert.equal((await fetchCatalog(config,fetcher)).games.length,201);assert.equal(calls.length,7);
});
test("fail closed on HTTP error, missing exact count, malformed row and truncated pages",async()=>{
  for(const res of [()=>new Response("{}",{status:403}),()=>new Response("[]"),()=>new Response("[{}]",{headers:{"Content-Range":"0-0/1"}}),()=>new Response("[]",{headers:{"Content-Range":"*/2"}})]) {
    await assert.rejects(fetchCatalog(config,mock(empty(),t=>t==="playblox_games"?res():null).fetcher));
  }
});
test("config does not accept arbitrary origins or secret credentials",()=>{
  for(const SUPABASE_URL of ["http://testing.supabase.co","https://evil.example","https://testing.supabase.co/path","https://testing.supabase.co:8443","https://x@testing.supabase.co"])assert.throws(()=>getConfig({...env,SUPABASE_URL}));
  assert.throws(()=>getConfig({...env,SUPABASE_PUBLISHABLE_KEY:"sb_secret_nope123456789"}));
});
