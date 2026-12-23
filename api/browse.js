"use strict";
const {catalogue,template,respond}=require("../lib/catalogue.js");
const {collection,head,escape:e,origin}=require("../seo.js");
const {listing}=require("../catalogue-view.js");

function render({products,view,links,priceLabel},group){
  const rows=group?products.filter(p=>group.members.has(p.cat)):products;
  const meta=collection(group,rows,links);
  const options=[...links.categories.values()].filter(g=>g.members.size===1||g===group)
    .map(g=>'<option value="'+e(g.key)+'"'+(group===g?" selected":"")+'>'+e(g.name)+'</option>').join("");
  const stats="Hiển thị "+rows.length+"/"+products.length+" sản phẩm";
  const tabs=["Tất cả","Yêu thích (0)","Đã xem"].map((t,i)=>'<button type="button" class="tabBtn" aria-pressed="'+(i===0)+'" onclick="chooseScope(\''+["all","fav","recent"][i]+'\')">'+t+'</button>').join("");
  return template
    .replace(/<!--seo:start-->[\s\S]*?<!--seo:end-->/,()=>head(meta))
    .replace('id="catalogHome" href="/">Thư viện sản phẩm</a>',()=> 'id="catalogHome" href="/">'+e(group?.name||"Thư viện sản phẩm")+'</a>')
    .replace('id="priceLabel"></span>',()=> 'id="priceLabel">'+e(priceLabel)+'</span>')
    .replace('Tất cả danh mục</option></select>',()=> 'Tất cả danh mục</option>'+options+'</select>')
    .replace('id="workspace" class="sub-bar-wrap"></div>',()=> 'id="workspace" class="sub-bar-wrap">'+tabs+'</div>')
    .replace('id="statsText">Đang tải dữ liệu...',()=> 'id="statsText">'+stats)
    .replace('<div class="empty-msg">Đang tải dữ liệu...</div>',()=>listing(rows,view,links));
}
module.exports=async function browse(req,res){
  const url=new URL(req.url,origin);
  const path=url.pathname.replace(/\/$/,"");
  const name=path==="/api/browse"?req.query?.category||url.searchParams.get("category")||"":path.slice(1);
  try{
    const data=await catalogue();
    const group=data.links.byCategoryPath.get("/"+name);
    if(name&&!group){
      return respond(res,"text/html",'<!doctype html><html lang="vi"><meta charset="utf-8"><title>Không tìm thấy danh mục | Tiger Việt Nam</title><main><h1>Không tìm thấy danh mục</h1><a href="/">Thư viện sản phẩm Tiger</a></main></html>',404);
    }
    return respond(res,"text/html",render(data,group));
  }catch{
    // Keep the original live client available during a temporary upstream outage.
    return respond(res,"text/html",template,503);
  }
};
