"use strict";
// Only public catalogue reads. No visitor cookies, admin sessions, or privileged keys.
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const seo = require("../seo.js");
const {references, swatches} = require("../specs.js");
const template = readFileSync(join(process.cwd(), "index.html"), "utf8");
function capture(pattern) {
  const match=template.match(pattern);
  if (!match) throw new Error("Unexpected catalogue template");
  return match[1];
}
const raw=JSON.parse(capture(/const RAW_PRODUCTS = (\[[\s\S]+?\n\]);/));
const known=new Set(JSON.parse(capture(/const LOCAL_IMAGE_KEYS = new Set\((\[.*?\])\);/)));
const service=capture(/const SUPABASE_URL = "(https:\/\/[a-z0-9]+\.supabase\.co)"/);
const publicKey=capture(/const SUPABASE_ANON_KEY = "(sb_publishable_[^"]+)"/);
const label=capture(/const PRICE_LIST_LABEL = "(.*?)"/);

async function json(path, options={}, timeout=6500) {
  const result=await fetch(service+path,{...options,headers:{apikey:publicKey,...options.headers},signal:AbortSignal.timeout(timeout)});
  if (!result.ok) throw new Error("Catalogue read failed: "+result.status);
  return result.json();
}
async function readRows(table,columns,key){
  const rows=[];
  for(;;){
    const part=await json("/rest/v1/"+table+"?select="+columns+"&order="+key+".asc&limit=500&offset="+rows.length);
    if(!Array.isArray(part))throw new Error("Invalid list");
    rows.push(...part);
    if(part.length<500)return rows;
  }
}
async function readExtra(){
  const empty={models:{},variants:{},cats:[],date:""};
  try {
    const prefix="tiger-library/catalog";
    // Supabase Storage's list operation uses POST. It never uploads an object.
    const files=await json("/storage/v1/object/list/product-manuals",{
      method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({prefix:prefix+"/",sortBy:{column:"name",order:"desc"},limit:1})
    },3500);
    const file=files[0]?.name;
    if(!/^\d{10}\.json$/.test(file))return empty;
    const obj=await json("/storage/v1/object/public/product-manuals/"+prefix+"/"+file,{},3500);
    return obj?.models&&obj.variants&&Array.isArray(obj.cats)?obj:empty;
  }catch{return empty}
}
function merge(rows,photos,extra){
  const map=new Map(raw.map(([id,cat,name,code,color,noVat,vat])=>[id,{id,cat,name,code,color,noVat,vat}]));
  for(const r of rows){
    const id=Number(r.id);
    if(!Number.isSafeInteger(id)||id<=0)continue;
    if(r.is_deleted){map.delete(id);continue}
    const b=map.get(id)||{};
    map.set(id,{id,cat:r.cat||b.cat||"",name:r.name||b.name||"",code:r.code||b.code||"",
      color:r.color??b.color??"",noVat:r.no_vat??b.noVat??"",vat:r.vat??b.vat??"",
      highlights:r.highlights||"",manualUrl:r.manual_url||"",videoUrl:r.video_url||""});
  }
  const images=new Map(photos.map(r=>[Number(r.product_id),Array.isArray(r.images)?r.images.slice(0,4):[]]));
  const products=[...map.values()];
  for(const p of products){
    const path=seo.localPhoto(p);
    const fallback=known.has(path.split("/").pop().slice(0,-4))?[seo.origin+path]:[];
    p.photos=[...new Set((images.get(p.id)||fallback).map(seo.web).filter(Boolean))];
  }
  const view=seo.createView(()=>extra,id=>map.get(id),references,swatches);
  const links=seo.routes(products,view.catName);
  const {byPath}=links;
  const priceLabel=extra.date?"Áp dụng từ "+extra.date.split("-").reverse().join("/"):label;
  function page(route) {
    const p=view.edition(view.shown(map.get(route.id)),route.size);
    const facts=view.specs(p),color=view.colorText(p),category=view.catName(p.cat);
    const meta=seo.metadata(p,route,facts,color,category,p.photos);
    return {p,meta,products,links,view,code:view.viewCode(p),category,color,facts,priceLabel};
  }
  return {byPath,map,page,products,links,view,priceLabel};
}
let cache,until=0,loading;
async function catalogue(){
  if(cache&&Date.now()<until)return cache;
  if(!loading)loading=Promise.all([
    readRows("products","id,cat,name,code,color,no_vat,vat,highlights,is_deleted,manual_url,video_url","id"),
    readRows("product_images","product_id,images","product_id"),
    readExtra()
  ]).then(values=>{cache=merge(...values);until=Date.now()+30000;return cache}).finally(()=>{loading=null});
  return loading;
}
function respond(res,type,body,status=200){
  res.statusCode=status;
  res.setHeader("Content-Type",type+"; charset=utf-8");
  res.setHeader("X-Content-Type-Options","nosniff");
  res.setHeader("Cache-Control",status===200?"public, max-age=0, must-revalidate":"no-store");
  if(status===200)res.setHeader("Vercel-CDN-Cache-Control","public, s-maxage=120, stale-while-revalidate=60");
  if(status===503)res.setHeader("Retry-After","60");
  res.end(body);
}
module.exports={template,catalogue,merge,respond};
