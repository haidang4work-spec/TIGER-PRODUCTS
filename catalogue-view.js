"use strict";
// Render the public rows, category links and product navigation identically on server and client.
const TigerList=(seo=>{
const esc=seo.escape;
const safeUrl=value=>/^https?:\/\//i.test(String(value||"").trim())?String(value).trim():"";
function categoryLink(group,label){
  const a=(g,t)=>'<a class="catalogLink" href="'+g.path+'" title="'+esc(g.name)+'">'+esc(t)+'</a>';
  if(!group)return esc(label);
  const parent=group.parent;
  return parent&&label.startsWith(parent.name+" ")
    ?a(parent,parent.name)+" "+a(group,label.slice(parent.name.length+1)):a(group,label);
}
function productLink(links,p,size,label,attrs=""){
  const entry=links.get(p.id,size);
  if(!entry)return label;
  return '<a '+attrs+' href="'+entry.path+'" onclick="return visitProduct(event,'+entry.id+','+entry.size+')">'+label+'</a>';
}
function choices(p,rows,view,links){
  const family=rows.filter(x=>x.code===p.code);
  const colors=family.length>1?'<div class="actions">'+family.map(x=>
    productLink(links,x,p.size,swatch(x,view),'class="choice" aria-current="'+(x.id===p.id)+'"')
  ).join("")+'</div>':"";
  const sizes=view.combined(p)?'<div class="actions">'+[10,18].map(n=>
    productLink(links,p,n,view.familyCode(n)+(n===10?" · 1 L":" · 1,8 L"),'class="choice" aria-current="'+(n===p.size)+'"')
  ).join("")+'</div><small>Ảnh và nội dung gốc của nhóm JNV-A10V/18V theo màu đã chọn.</small>':"";
  return colors+sizes;
}

// Prefer different models in the same series and capacity. Colours and paired JNV sizes
// have their own selectors, so don't use them up as recommendations.
function related(p,rows,view,links){
  const section=x=>/^Bình giữ nhiệt/.test(x.cat)?"bottle":
    /thương mại/.test(x.cat)?"commercial":/^Nồi cơm/.test(x.cat)?"rice":
    /^Hộp/.test(x.cat)?"food":/^Bình thủy/.test(x.cat)?"water":"kitchen";
  const sameFamily=x=>x.code.split("-")[0]===p.code.split("-")[0];
  const capacity=view.specs(p)["Dung tích"];
  const candidates=[];
  for(const x of rows){
    if(x.code===p.code||x.id===p.id)continue;
    const match=section(x)===section(p);
    // Pair the only blender with drink containers and the multi-cooker with pressure cookers.
    const pairing=p.cat==="Máy xay"?/^Bình giữ nhiệt/.test(x.cat):
      p.cat==="Nồi nấu đa năng áp suất"?x.cat.includes("áp suất"):false;
    const kitchen=["kitchen","commercial","rice","water"];
    if(!match&&!pairing&&x.cat!==p.cat&&!(kitchen.includes(section(p))&&kitchen.includes(section(x))))continue;
    const size=view.combined(x)?(capacity==="1,8 L"?18:10):0;
    const item=view.edition(x,size);
    const cap=view.specs(item)["Dung tích"];
    const score=(pairing?60:0)+(x.cat===p.cat?50:0)+(match?20:0)+(sameFamily(x)?10:0)+(capacity&&capacity===cap?8:0)+(x.color&&x.color===p.color?1:0);
    candidates.push({item,cap,score});
  }
  candidates.sort((a,b)=>b.score-a.score||a.item.id-b.item.id);
  const seen=new Set(),result=[];
  for(const {item,cap} of candidates){
    const code=view.viewCode(item);
    if(!code||seen.has(code))continue;
    seen.add(code);
    const label=[item.name||code,cap].filter(Boolean).join(" · ");
    result.push(productLink(links,item,item.size,esc(label),'class="sibling" title="'+esc(item.name)+'"'));
    if(result.length===4)break;
  }
  const group=links.categories.get(p.cat);
  return (group?'<a class="categoryJump" href="'+group.path+'">Xem '+esc(group.name)+' →</a>':"")+
    (result.length?'<strong>Sản phẩm liên quan</strong>'+result.join(""):"");
}
const plain=(t,handler,cl='btn btn-ghost btn-sm',extra='')=>`<button type="button" class="${cl}" onclick="${handler}" ${extra}>${esc(t)}</button>`;
const outLink=(url,t,cl="btn btn-ghost btn-sm")=>safeUrl(url)?`<a class="${cl}" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(t)}</a>`:"";
function swatch(p,view){
  const [label,h]=view.colorInfo(p);
  return `<span class="tone">${/^[a-f0-9]{6}$/i.test(h)?'<i style="background:#'+h+'"></i>':''}${esc(p.color||'—')}${label?'<small>'+esc(label)+'</small>':''}</span>`;
}
function renderBadges(p,isAdmin){
  return `<span class="mini-badges">${p.highlights?.trim()?plain('Điểm nổi bật','openModal('+p.id+')','tag-pill tag-hl'):''}
   ${outLink(p.manualUrl,'PDF','tag-pill tag-pdf')||(isAdmin&&p.originalManual?.trim()?plain("PDF · Kiểm tra","openModal("+p.id+")","tag-pill tag-vid"):"")}
   ${safeUrl(p.videoUrl)?plain("▶ Video","videoFor("+p.id+")","tag-pill tag-vid"):''}</span>`;
}
function itemButtons(p,view,{isAdmin=false,favorites=[],compare=[]}={}){
  const id=p.id,size=p.size||0;
  const isFav=favorites.includes(id),key=size?id+"-"+size:id,checked=compare.includes(key);
  const choose=view.combined(p)&&!size;
  return `<div class="actions">
   ${plain(isFav?'♥':'♡','fav('+id+')','heart',`aria-label="Yêu thích" title="Yêu thích" aria-pressed="${isFav}"`)}
   ${choose?plain("Chọn dung tích","openModal("+id+")","compareBtn"):plain(checked?"✓ Đã chọn":"+ So sánh","pick('"+key+"')","compareBtn",`aria-pressed="${checked}"`)}
   ${isAdmin?plain("Sửa","openProductFormModal("+id+")")+plain("Nhân bản","duplicate("+id+")"):""}</div>`;
}
const SORT_COLUMNS = {
  stt: ["default", "default"],
  name: ["name-asc", "name-desc"],
  code: ["code-asc", "code-desc"],
  price: ["price-asc", "price-desc"]
};
function sortHeader(cur,col,label,extraClass=""){
  const [asc, desc] = SORT_COLUMNS[col];
  const sorted = cur === asc || cur === desc;
  const ind = !sorted ? "⇅" : (cur === desc ? "▼" : "▲");
  return `<th class="sortable ${sorted ? "sorted" : ""} ${extraClass}" onclick="sortByColumn('${col}')" title="Bấm để sắp xếp">${label}<span class="sort-ind">${ind}</span></th>`;
}

function codeBadge(p,view) {
  return `<span class="code-badge copyable" title="Bấm để sao chép mã" data-code="${esc(view.viewCode(p))}" onclick="event.stopPropagation(); copyCode(this)">${esc(view.viewCode(p))}</span>`;
}
function imgTag(src, alt) {
  const s = safeUrl(src);
  return s ? `<img src="${esc(s)}" alt="${esc(alt)}" loading="lazy" decoding="async" />` : "";
}

function imageText(p,view,slot=0){
  const label=view.colorInfo(p)[0];
  return [p.name,label&&"màu "+label,slot>0?"ảnh "+(slot+1):""].filter(Boolean).join(" · ");
}
function listing(rows,view,links,options={}){
  const {sort="default",grid=false,small=false,isAdmin=false,
    sizeFor=()=>0,images=p=>p.photos}=options;
  const {shown,edition,catName,specs,combined}=view;
  const body=rows.map(shown).map(p=>{
    p=edition(p,sizeFor(p));
    const id=p.id,photos=images(p),n=photos.length,cat=categoryLink(links.categories.get(p.cat),catName(p.cat)),facts=specs(p);
    const preview=[facts["Dung tích"],facts["Công nghệ"],facts["Công suất"]].filter(Boolean).join(" · ");
    const thumb=`<button class="${grid?"card-img":"thumb-box"}" aria-label="Xem ${esc(p.name)}" onclick="openModal(${id})">${imgTag(photos[0],imageText(p,view))||"Chưa có ảnh"}${n>1?'<span class="img-count">'+n+' ảnh</span>':''}</button>`;
    const name=productLink(links,p,p.size,esc(p.name),'class="'+(grid?"card-title":"prod-link")+'" style="display:inline-block"');
    const prices=`<div class="vat">${p.vat?esc(p.vat)+" ₫":'Chưa cập nhật giá'}</div>`;
    const detail='<div class="keySpecs">'+(combined(p)&&!p.size?
      [10,18].map(n=>productLink(links,p,n,esc(view.familyCode(n)+(n===10?" · 1 L":" · 1,8 L")),'class="catalogLink"')).join("  /  "):esc(preview))+'</div>';
    const actions=itemButtons(p,view,options),badges=renderBadges(p,isAdmin);
    if(grid||small)return `<article class="${grid?'card':'lineItem'}">${thumb}<div class="card-body"><div class="card-cat">${cat}</div>${name}
      <div class="sku">${codeBadge(p,view)} ${swatch(p,view)}</div>${detail}${badges}
      <div class="card-prices">${prices}${p.noVat?'<small>Trước VAT '+esc(p.noVat)+' ₫</small>':''}</div>${actions}</div></article>`;
    return `<tr><td class="seq">${id}</td><td>${thumb}</td><td>${name}${detail}${badges}</td><td class="col-cat">${cat}</td>
      <td>${codeBadge(p,view)}</td><td>${swatch(p,view)}</td><td class="num preTax">${esc(p.noVat)||"—"}</td>
      <td class="num">${prices}</td><td>${actions}</td></tr>`;
  }).join("");
  return grid?`<div class="grid-wrap">${body}</div>`:small?body:`<div class="table-wrap"><table class="catalogTable"><thead><tr>
    ${sortHeader(sort,"stt","STT","seq")}<th>Ảnh</th>${sortHeader(sort,"name","Tên sản phẩm")}<th class="col-cat">Danh mục</th>${sortHeader(sort,"code","Mã SP")}<th>Màu</th><th class="num preTax">Trước VAT</th>${sortHeader(sort,"price","Giá +VAT 8%","num")}<th>Thao tác</th>
    </tr></thead><tbody>${body}</tbody></table></div>`;
}
return {SORT_COLUMNS,listing,plain,outLink,itemButtons,choices,related,imageText,imgTag};
})(typeof module!=="undefined"&&module.exports?require("./seo.js"):TigerSEO);
if(typeof module!=="undefined"&&module.exports)module.exports=TigerList;
