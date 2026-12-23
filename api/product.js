"use strict";
const {catalogue,template,respond}=require("../lib/catalogue.js");
const {escape:e,head,highlightLines,web}=require("../seo.js");

const {related,choices}=require("../catalogue-view.js");
function render({p,meta,code,category,color,facts,priceLabel,products,links,view}){
  // Populate the same modal the browser uses. Its controls and admin lifecycle stay client-side.
  const image=p.photos[0];
  const stage=image?'<img src="'+e(image)+'" alt="'+e(meta.alt)+'" fetchpriority="high" decoding="async" draggable="false">':"";
  const price=p.vat?e(p.vat)+' ₫ <small>đã gồm VAT 8%</small>':"Chưa cập nhật giá";
  const rows=Object.entries(facts).map(([k,v])=>"<dt>"+e(k)+"</dt><dd>"+e(v)+"</dd>").join("");
  const factsHTML='<div class="mainPrice">'+price+'</div>'+(p.noVat?'<small>Trước VAT '+e(p.noVat)+' ₫</small>':"")+choices(p,products,view,links)+(rows?"<dl>"+rows+"</dl>":"");
  const lines=highlightLines(p).map(line=>"<li>"+e(line)+"</li>").join("");
  const notes=lines?'<div class="highlight-box"><div class="highlight-header"><h3>★ Điểm nổi bật của sản phẩm</h3></div><ul class="highlight-list">'+lines+'</ul></div>':"";
  const docs=[[p.manualUrl,"Sách hướng dẫn"],[p.videoUrl,"Video hướng dẫn"]]
    .filter(([url])=>web(url)).map(([url,name])=>'<a class="btn btn-sm btn-ghost" href="'+e(web(url))+'" rel="noopener noreferrer">'+name+"</a>").join(" ");
  const slots={mTitle:e(p.name),mMeta:e([category,code,color].join(" · ")),mPrices:e(priceLabel),
    relatedLinks:related(p,products,view,links),
    stageArea:stage,factBox:factsHTML,highlightContainer:notes,docsContainer:docs};
  return template
    .replace(/<!--seo:start-->[\s\S]*?<!--seo:end-->/,()=>head(meta))
    .replace('class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="mTitle"','class="modal-backdrop open" role="dialog" aria-modal="true" aria-labelledby="mTitle"')
    .replace(/id="(mTitle|mMeta|relatedLinks|mPrices|stageArea|factBox|highlightContainer|docsContainer)">/g,(match,id)=>match+slots[id])
    .replace('<div class="modal-title-group">','<div class="modal-title-group"><noscript><a href="/">Thư viện sản phẩm Tiger</a></noscript>');
}
function notFound(res){
  return respond(res,"text/html",'<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Không tìm thấy sản phẩm | Tiger Việt Nam</title><link rel="stylesheet" href="/library.css"><main class="container"><h1>Không tìm thấy sản phẩm</h1><p>Đường dẫn này không có trong danh mục hiện tại.</p><a href="/">Xem thư viện sản phẩm Tiger</a></main></html>',404);
}
module.exports=async function product(req,res){
  const url=new URL(req.url,"https://tigerproduct.vercel.app");
  const path=url.pathname.replace(/\/$/,"");
  const slug=path.startsWith("/san-pham/")?path.slice(10):req.query?.slug||url.searchParams.get("slug");
  if(typeof slug!=="string"||!/^tiger-[a-z0-9-]{1,225}$/.test(slug))return notFound(res);
  try{
    const data=await catalogue();
    const entry=data.byPath.get("/san-pham/"+slug);
    if(!entry)return notFound(res);
    return respond(res,"text/html",render(data.page(entry)));
  }catch{
    // An outage must not turn a valid URL into a permanent 404. Keep the browser fallback.
    return respond(res,"text/html",template,503);
  }
};
