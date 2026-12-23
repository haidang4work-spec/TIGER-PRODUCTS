"use strict";
// The browser and the public read-only endpoints use the same display rules.
const TigerSEO=(()=>{
const origin="https://tigerproduct.vercel.app";
const homeTitle="Thư viện sản phẩm | Tiger Việt Nam";
const homeDescription="Tra cứu sản phẩm Tiger Việt Nam theo mã, dung tích và công nghệ. So sánh thông số, xem hình ảnh, giá tham khảo và hướng dẫn sử dụng.";
function alnum(str) {
  return String(str || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}
function highlightLines(p) {
  return (p.highlights || "")
    .split(/\r?\n/)
    .map(l => l.replace(/^[-*•✓]+\s*/, "").trim())
    .filter(Boolean);
}
function createView(getCatalog,findProduct,references,swatches){
const modelKey=p=>"m_"+alnum(p.code);
const model=p=>getCatalog().models[modelKey(p)]||{};
const variant=p=>getCatalog().variants[p.id]||{};
function catName(k){return getCatalog().cats.find(c=>c.key===k)?.name||k}
// Parse pasted text only for the viewer. Preserve the stored version in edit, import and backups.
function manualLink(value){
  const text=String(value||"").trim().replace(/[\u200B-\u200D\uFEFF]/g,"");
  const link=text.match(/https?:\/\/[^\s<>"']+/i)?.[0]||
    (text.match(/(?:^|[^\w.-])((?:drive\.google\.com|docs\.google\.com|www\.tiger-forest\.com)\/[^\s<>"']+)/i)?.[1]||"");
  if(!link)return "";
  try{
    const url=new URL(/^https?:/i.test(link)?link:"https://"+link);
    return url.username||url.password?"":url.href;
  }catch{return ""}
}
// Some old JNP entries have a feature list in the manual field. Derive a view, never update on load.
function legacyNote(p){
  if(!p||!/^JNP-(1000|1800)$/.test(p.code))return "";
  const note=(p.manualUrl||"").trim();
  return /^-?\s*Nấu cơm\s*-\s*Nấu cháo\s*-\s*Hấp\s*-\s*Giữ ấm tự động\s*$/iu.test(note)?note:"";
}
function ownContent(p){
  const note=legacyNote(p);
  return note?{...p,highlights:p.highlights||note.replace(/\s+-\s+/g,"\n- "),manualUrl:""}:p;
}
function shown(p){
  if(!p)return null;
  const m=model(p),o={...ownContent(p)};
  const shared=ownContent(findProduct(m.source));
  if(shared && shared.code===p.code && p.id!==shared.id){
    for(let k of m.share||[])if(["manualUrl","videoUrl","highlights"].includes(k)&&!o[k]&&!variant(p).na?.includes(k))o[k]=shared[k];
  }
  o.originalManual=o.manualUrl;
  o.manualUrl=manualLink(o.originalManual);
  return o;
}
// These two sizes have one legacy product ID per colour. Never send a display ID to Supabase.
const combined=p=>p?.code==="JNV-A10V/18V";
const familyCode=n=>"JNV-A"+n+"V";
function edition(p,n){
  if(!combined(p)||![10,18].includes(n))return p;
  const text=highlightLines(p);
  const start=text.findIndex(x=>/^JNV-A10V\s*:/i.test(x));
  const split=text.findIndex(x=>/^JNV-A18V\s*:/i.test(x));
  const highlights=start===0&&split>0?(n===10?text.slice(0,split):text.slice(split)).join("\n"):p.highlights;
  return {...p,size:n,name:p.name.replace(p.code,familyCode(n)),highlights};
}
const viewCode=p=>p.size?familyCode(p.size):p.code;
function specs(p){
  const s={...references[p.code]?.spec};
  if(/^Nồi cơm cao tần/.test(p.cat))s["Công nghệ"]=p.cat.includes("áp suất")?"IH áp suất":"IH";
  if(p.code==="JNV-A10V/18V"){
    s["JNV-A10V"]="1 L · 500 W · 2,4 kg";
    s["JNV-A18V"]="1,8 L · 670 W · 3,1 kg";
  }
  Object.assign(s,model(p).spec||{});
  if(combined(p)&&p.size){
    const [capacity,power,weight]=s[viewCode(p)].split("·").map(x=>x.trim());
    delete s["JNV-A10V"];delete s["JNV-A18V"];
    Object.assign(s,{"Dung tích":capacity,"Công suất":power,"Khối lượng":weight});
  }
  return Object.fromEntries(Object.entries(s).filter(([,v])=>v));
}
function colorInfo(p){
  const preset=swatches[p.color]||[];
  const item=variant(p);
  return [item.label||preset[0]||"",item.hex||preset[1]||""];
}
function colorText(p){return [p.color,colorInfo(p)[0]].filter(Boolean).join(" · ")||"—"}
return {modelKey,model,variant,catName,manualLink,legacyNote,ownContent,shown,combined,familyCode,edition,viewCode,specs,colorInfo,colorText};
}
const escape=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const slug=value=>String(value||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"d").replace(/[^a-z0-9]+/g,"-").replace(/(^-|-$)/g,"").slice(0,95);
const compact=value=>String(value||"").replace(/\s+/g," ").trim();
const shorten=(s,len)=>s.length<=len?s:s.slice(0,len-1).replace(/\s+\S*$/,"")+"…";
function web(url){
  try{ const u=new URL(url);return /^https?:$/.test(u.protocol)&&!u.username&&!u.password?u.href:"" }catch{return ""}
}
function localPhoto(p){
  const key=alnum(p.code)+(alnum(p.color)?"_"+alnum(p.color):"");
  return "/images/products/"+key+".jpg";
}
// The original variant keeps the shortest model link; extra colours use their code.
// IDs are only used as a tie-breaker. Never allocate synthetic database IDs.
// Category keys remain the administrator's original keys. Labels can change independently.
const categorySlugs=new Map([["Máy xay","may-xay-sinh-to"],["Hộp đựng cơm","hop-com-giu-nhiet"]]);
const thermalGroup="@all:binh-giu-nhiet";
function groups(rows,catName){
  const categories=new Map(),byCategoryPath=new Map();
  const keys=[...new Set(rows.map(p=>p.cat).filter(Boolean))].sort();
  const thermals=keys.filter(k=>/^Bình giữ nhiệt\s/i.test(k));
  function add(key,name,path,members,parent){
    const base=path;
    for(let n=2;byCategoryPath.has(path);n++)path=base+"-"+n;
    const group={key,name,path,members:new Set(members),parent};
    categories.set(key,group);
    byCategoryPath.set(path,group);
    return group;
  }
  // A landing page, never a new category in the database or the admin editor.
  const parent=thermals.length>1&&!keys.includes(thermalGroup)&&!keys.some(k=>slug(k)==="binh-giu-nhiet")
    ?add(thermalGroup,"Bình giữ nhiệt","/binh-giu-nhiet",thermals):null;
  for(const key of keys){
    let name=catName(key)||key;
    if(name==="Máy xay")name="Máy xay sinh tố";
    const part=categorySlugs.get(key)||slug(key)||"khac";
    const safe=/^(api|san-pham|images|lib|admin|index|_vercel)$/.test(part)?"danh-muc-"+part:part;
    add(key,name,"/"+safe,[key],thermals.includes(key)?parent:null);
  }
  return {categories,byCategoryPath};
}
function breadcrumb(url,items){
  return {"@type":"BreadcrumbList","@id":url+"#breadcrumb",itemListElement:
    [{name:"Thư viện sản phẩm Tiger",path:"/"},...items].filter(Boolean).map((x,i)=>({
      "@type":"ListItem",position:i+1,name:x.name,item:origin+x.path
    }))};
}
function collection(group,rows,links){
  const home=metadata();
  if(!group)return home;
  const url=origin+group.path;
  const name=group.name+" Tiger";
  const title=shorten(name,85)+" | Thư viện sản phẩm";
  const ids=new Set(rows.filter(p=>group.members.has(p.cat)).map(p=>p.id));
  const entries=[...links.byPath.values()].filter(e=>ids.has(e.id));
  const codes=[...new Set(entries.map(e=>e.code))].filter(Boolean);
  const examples=codes.slice(0,4).join(", ");
  const description=shorten("Tra cứu "+name+" theo mã sản phẩm"+(examples?" ("+examples+")":"")+". Xem hình ảnh, thông số, tài liệu hướng dẫn và giá tham khảo.",159);
  const list={"@type":"ItemList",numberOfItems:entries.length,itemListElement:entries.map((e,i)=>({
    "@type":"ListItem",position:i+1,url:origin+e.path,name:[e.code,e.color].filter(Boolean).join(" ")
  }))};
  const schema={"@context":"https://schema.org","@graph":[
    {"@type":"CollectionPage",name,url,description,inLanguage:"vi-VN",mainEntity:list,breadcrumb:{"@id":url+"#breadcrumb"}},
    breadcrumb(url,[group.parent,group])
  ]};
  return {...home,title,description,url,schema};
}

function routes(rows,catName=k=>k){
  const groupIndex=groups(rows,catName);
  const byPath=new Map(),byKey=new Map();
  const key=(id,size)=>id+":"+(size||0);
  for(const row of [...rows].sort((a,b)=>a.id-b.id)){
    for(const size of (row.code==="JNV-A10V/18V"?[10,18]:[0])){
      const code=size?"JNV-A"+size+"V":row.code;
      const base="/san-pham/tiger-"+(slug(code)||"sp-"+row.id);
      let path=base;
      if(byPath.has(path))path+="-"+(slug(row.color)||row.id);
      while(byPath.has(path))path+="-"+row.id;
      const entry={path,id:row.id,size,code,color:row.color,group:groupIndex.categories.get(row.cat)};
      byPath.set(path,entry);byKey.set(key(row.id,size),entry);
    }
  }
  return {...groupIndex,byPath,get(id,size){return byKey.get(key(id,size))||byKey.get(key(id,0))||byKey.get(key(id,10))}};
}
function metadata(p,entry,facts,color,category,photos){
  const url=origin+(entry?.path||"/");
  if(!p)return {url,title:homeTitle,description:homeDescription,image:origin+"/tiger-logo.png",alt:"Tiger Việt Nam",type:"website",
    schema:{"@context":"https://schema.org","@type":"CollectionPage",name:homeTitle,description:homeDescription,url,inLanguage:"vi-VN"}};
  const code=p.size?"JNV-A"+p.size+"V":p.code;
  let name=compact(p.name)||("Tiger "+code);
  if(!alnum(name).includes(alnum(code)))name+=" "+code;
  if(p.color&&!name.toUpperCase().endsWith(" "+String(p.color).toUpperCase()))name+=" "+p.color;
  const title=shorten(name,90)+" | Tiger Việt Nam";
  const images=[...new Set(photos.map(web).filter(Boolean))];
  const fields=Object.entries(facts).filter(([k,v])=>k&&v);
  const note=highlightLines(p).filter(line=>!/^JNV-A(10|18)V\s*:/i.test(line))[0]||"";
  const body=[color&&color!=="—"?"Màu "+color:"",...fields.slice(0,3).map(([k,v])=>k+" "+v)].filter(Boolean).join(", ");
  const details=[images.length?"hình ảnh":"",p.manualUrl?"sách hướng dẫn":"",web(p.videoUrl)?"video hướng dẫn":"","các mẫu liên quan"].filter(Boolean);
  const fallback="Xem "+details.join(", ")+" trong nhóm "+category+".";
  const info=[name,body,note||fallback].filter(Boolean).join(". ");
  const description=shorten(compact(info),160);
  const product={"@type":"Product","@id":url+"#product",url,name,description,model:code,
    brand:{"@type":"Brand",name:"Tiger"},sku:[code,p.color].filter(Boolean).join(" "),category};
  if(images.length)product.image=images;
  if(color&&color!=="—")product.color=color;
  if(fields.length)product.additionalProperty=fields.map(([name,value])=>({"@type":"PropertyValue",name,value}));
  const amount=Number(String(p.vat||"").replace(/[.,\s]/g,""));
  // No purchase, rating or stock claims. Only show the published VAT-inclusive price.
  if(Number.isSafeInteger(amount)&&amount>0)product.offers={"@type":"Offer",url,price:amount,priceCurrency:"VND",name:"Giá tham khảo đã gồm VAT"};
  const group=entry?.group;
  const crumbs=breadcrumb(url,[group?.parent,group,{name,path:entry.path}]);
  return {url,title,description,image:images[0]||origin+"/tiger-logo.png",alt:images.length?name:"Tiger Việt Nam",type:"product",schema:{"@context":"https://schema.org","@graph":[product,crumbs]}};
}
function head(m){
  const pairs={"og:locale":"vi_VN","og:site_name":"Tiger Việt Nam","og:type":m.type,"og:title":m.title,
    "og:description":m.description,"og:url":m.url,"og:image":m.image,"og:image:alt":m.alt,
    "twitter:card":"summary_large_image","twitter:title":m.title,"twitter:description":m.description,"twitter:image":m.image,"twitter:image:alt":m.alt,description:m.description};
  return ['<title data-tiger-seo>'+escape(m.title)+'</title>',
    '<link data-tiger-seo rel="canonical" href="'+escape(m.url)+'">',
    ...Object.entries(pairs).map(([k,v])=>'<meta data-tiger-seo '+(k.startsWith("og:")?"property":"name")+'="'+k+'" content="'+escape(v)+'">'),
    '<script data-tiger-seo type="application/ld+json">'+JSON.stringify(m.schema).replace(/</g,"\\u003c")+'</script>'].join("\n");
}
return {origin,escape,web,metadata,head,localPhoto,highlightLines,routes,collection,thermalGroup,createView};
})();
if(typeof module!=="undefined"&&module.exports)module.exports=TigerSEO;
