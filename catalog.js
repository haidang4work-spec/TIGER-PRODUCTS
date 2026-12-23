"use strict";
const el=id=>document.getElementById(id);
const option=(v,t,sel=false)=>`<option value="${esc(v)}" ${sel?'selected':''}>${esc(t)}</option>`;
const plain=(t,handler,cl='btn btn-ghost btn-sm',extra='')=>`<button type="button" class="${cl}" onclick="${handler}" ${extra}>${esc(t)}</button>`;
const outLink=(url,t,cl="btn btn-ghost btn-sm")=>safeUrl(url)?`<a class="${cl}" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(t)}</a>`:"";
const loadList=k=>{try{let list=JSON.parse(safeGet(k));if(Array.isArray(list))return list.filter(Number.isInteger)}catch{}return []};
let scope="all", favorites=loadList("tiger_saved"), recent=loadList("tiger_recent"), compare=[], focusBeforePanel;
let catalog={models:{},variants:{},cats:[],date:""};
const modelKey=p=>"m_"+alnum(p.code);
const model=p=>catalog.models[modelKey(p)]||{};
const variant=p=>catalog.variants[p.id]||{};
function categoryKeys(){
  return [...new Set([...catalog.cats.map(c=>c.key),...PRODUCTS.map(p=>p.cat)].filter(Boolean))];
}
function catName(k){return catalog.cats.find(c=>c.key===k)?.name||k}
function priceLabelText(){return catalog.date?"Áp dụng từ "+catalog.date.split("-").reverse().join("/"):PRICE_LIST_LABEL}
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
let activeSize=0;
function requestedSize(p){
  if(!combined(p))return 0;
  const q=clean(el("searchInput").value);
  for(const n of [10,18])if(alnum(q).includes(alnum(familyCode(n)))||q.split(" ").includes(n===10?"1000ml":"1800ml"))return n;
  return 0;
}
function edition(p,n){
  if(!combined(p)||![10,18].includes(n))return p;
  const text=highlightLines(p);
  const start=text.findIndex(x=>/^JNV-A10V\s*:/i.test(x));
  const split=text.findIndex(x=>/^JNV-A18V\s*:/i.test(x));
  const highlights=start===0&&split>0?(n===10?text.slice(0,split):text.slice(split)).join("\n"):p.highlights;
  return {...p,size:n,name:p.name.replace(p.code,familyCode(n)),highlights};
}
const viewCode=p=>p.size?familyCode(p.size):p.code;
const viewItem=key=>{
  const [id,size]=String(key).split("-");
  return edition(shown(findProduct(Number(id))),Number(size));
};
function selectSize(n){
  activeSize=n;
  try{history.replaceState(history.state,"",location.pathname+location.search+productHash(activeProductId))}catch{}
  renderFacts(shown(findProduct(activeProductId)));
  if(!isEditingHighlight)renderHighlightSection();
}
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
function swatch(p){
  const [label,h]=colorInfo(p);
  return `<span class="tone">${/^[a-f0-9]{6}$/i.test(h)?'<i style="background:#'+h+'"></i>':''}${esc(p.color||'—')}${label?'<small>'+esc(label)+'</small>':''}</span>`;
}
function clean(v){
  return normalizeText(String(v||"")).replace(/(\d),(\d)/g,'$1.$2')
   .replace(/(\d+(?:\.\d+)?)\s*(lit(?:er|re)?s?|l|ml)\b/g,(_,x,u)=>Number(x)*(u==='ml'?1:1000)+'ml')
   .replace(/\s+/g," ").trim();
}
function matchProduct(row,q){
  if(!q)return 1;
  const p=shown(row),s=specs(p);
  const code=alnum(p.code),packed=alnum(q);
  if(packed && (packed===code||packed===code+alnum(p.color)))return 8;
  if(packed&&/^[A-Z]{2,}/.test(packed)&&Object.keys(s).some(k=>alnum(k)===packed))return 5;
  if(packed&&code.startsWith(packed)&&!q.includes(' '))return 7;
  const name=clean([p.code,p.name,p.cat,catName(p.cat),colorText(p),code,code+alnum(p.color)].join(" "));
  const keys=clean(Object.entries(s).flat().join(' '))+(combined(p)?" jnva10v jnva18v":"");
  const words=q.split(" ");
  const hit=t=>words.every(w=>/\dml$/.test(w)?t.split(/[^a-z0-9]+/).includes(w):t.includes(w));
  if(hit(name))return 6;
  if(hit(name+" "+keys))return 4;
  const extra=clean(p.highlights);
  if(q.includes("cao tan")&&!name.includes("cao tan")&&!extra.includes("cao tan"))return 0;
  return hit(name+" "+keys+" "+extra)?2:0;
}
function remember(id){
  recent=[id,...recent.filter(n=>n!==id)].slice(0,24);
  safeSet("tiger_recent",JSON.stringify(recent));
  el("suggestions").hidden=true;
  updateTabs();
}
function fav(id){
  favorites=favorites.includes(id)?favorites.filter(n=>n!==id):[id,...favorites];
  if(!safeSet("tiger_saved",JSON.stringify(favorites)))showToast("Chỉ lưu được trong phiên này.","error");
  applyFilter();
  if(activeProductId)renderFacts(shown(findProduct(activeProductId)));
}
function scopeMatch(p){
  if(scope==='fav')return favorites.includes(p.id);
  if(scope==='recent')return recent.includes(p.id);
  return !isAdmin||scope==='all'||inSegment(p,scope);
}
function chooseScope(v){scope=v;applyFilter();window.scrollTo(0,0)}
function updateTabs(){
  if(!isAdmin&&!['all','recent','fav'].includes(scope))scope='all';
  const opts=[['all','Tất cả'],['fav','Yêu thích ('+favorites.filter(findProduct).length+')'],['recent','Đã xem']];
  if(isAdmin&&segments[scope])opts.push([scope,segments[scope]]);
  el("workspace").innerHTML=opts.map(([v,t])=>plain(t,"chooseScope('"+v+"')","tabBtn",`aria-pressed="${scope===v}"`)).join("")+
    (scope==='recent'?plain("Xóa lịch sử xem","recent=[];safeSet('tiger_recent','[]');chooseScope('all')","textBtn"):"")+
    (isAdmin?`<select aria-label="Lọc nội dung" onchange="chooseScope(this.value)">${option('all','Lọc nội dung')+Object.entries(segments).map(([v,t])=>option(v,t,v===scope)).join('')}</select>`:"");
}
function suggestions(){
  const box=el('suggestions'),field=el('searchInput');
  box.hidden=document.activeElement!==field||!field.value.trim()||!filteredProducts.length;
  if(!box.hidden)box.innerHTML=filteredProducts.slice(0,5).map(p=>edition(p,requestedSize(p))).map(p=>`<button onclick="openModal(${p.id})">${imgTag(getFirstImage(p.id),p.code)}<b>${esc(viewCode(p))}</b> ${esc(colorText(p))}<small>${esc(specs(p)['Dung tích'])}</small></button>`).join('');
}
el('searchInput').addEventListener('focus',suggestions);
el('searchInput').addEventListener('keydown',e=>{
  if(e.key==="Enter"&&!e.isComposing&&filteredProducts.length&&e.target.value.trim()){e.preventDefault();openModal(filteredProducts[0].id)}
  if(e.key==="ArrowDown"&&!el("suggestions").hidden){e.preventDefault();el("suggestions").querySelector("button")?.focus()}
});
document.addEventListener('focusin',e=>{if(!e.target.closest('.search-box'))el('suggestions').hidden=true});
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.search-box'))el('suggestions').hidden=true});
function renderBadges(p){
  return `<span class="mini-badges">${p.highlights?.trim()?plain('Điểm nổi bật','openModal('+p.id+')','tag-pill tag-hl'):''}
   ${outLink(p.manualUrl,'PDF','tag-pill tag-pdf')||(isAdmin&&p.originalManual?.trim()?plain("PDF · Kiểm tra","openModal("+p.id+")","tag-pill tag-vid"):"")}
   ${safeUrl(p.videoUrl)?plain("▶ Video","videoFor("+p.id+")","tag-pill tag-vid"):''}</span>`;
}
function videoFor(id){
  const p=shown(findProduct(id));
  if(!parseVideoEmbed(p.videoUrl))return window.open(safeUrl(p.videoUrl),"_blank","noopener,noreferrer");
  openModal(id);toggleVideoPlayer();el('docsContainer').scrollIntoView({block:"nearest"});
}
function itemButtons(id,size=0){
  const isFav=favorites.includes(id),key=size?id+"-"+size:id,checked=compare.includes(key);
  const choose=combined(findProduct(id))&&!size;
  return `<div class="actions">
   ${plain(isFav?'♥':'♡','fav('+id+')','heart',`aria-label="Yêu thích" title="Yêu thích" aria-pressed="${isFav}"`)}
   ${choose?plain("Chọn dung tích","openModal("+id+")","compareBtn"):plain(checked?"✓ Đã chọn":"+ So sánh","pick('"+key+"')","compareBtn",`aria-pressed="${checked}"`)}
   ${isAdmin?plain("Sửa","openProductFormModal("+id+")")+plain("Nhân bản","duplicate("+id+")"):""}</div>`;
}
function renderList(){
  if(!dataReady)return;
  const wrap=el("appContent");
  compare=compare.filter(viewItem);dock();
  if(!filteredProducts.length){
    const msg=scope==="fav"&&!favorites.length?"Nhấn ♡ để lưu sản phẩm vào mục yêu thích.":scope==="recent"&&!recent.length?"Các sản phẩm vừa xem sẽ xuất hiện ở đây.":"Không tìm thấy sản phẩm phù hợp.";
    wrap.innerHTML=`<div class="empty-msg">${msg}<br><br>${plain("Xem tất cả","resetFilters()")}</div>`;return;
  }
  const grid=currentView==="grid", small=isCompact();
  const routes=window.TigerSlug?TigerSlug.buildRoutes(PRODUCTS):[];
  const body=filteredProducts.map(shown).map(p=>{
    p=edition(p,requestedSize(p));
    const id=p.id,n=countImages(id),cat=esc(catName(p.cat)),facts=specs(p);
    const preview=combined(p)&&!p.size?"JNV-A10V · 1 L  /  JNV-A18V · 1,8 L":[facts["Dung tích"],facts["Công nghệ"],facts["Công suất"]].filter(Boolean).join(" · ");
    const thumb=`<button class="${grid?"card-img":"thumb-box"}" aria-label="Xem ${esc(p.name)}" onclick="openModal(${id})">${imgTag(getFirstImage(id),p.code)||"Chưa có ảnh"}${n>1?'<span class="img-count">'+n+' ảnh</span>':''}</button>`;
    const path=window.TigerSlug?TigerSlug.productPath(routes,id,p.size):"";
    const name=path?`<a class="${grid?"card-title":"prod-link"}" href="${esc(path)}" onclick="return openFromLink(event,${id})">${esc(p.name)}</a>`:plain(p.name,"openModal("+id+")",grid?"card-title":"prod-link");
    const prices=`<div class="vat">${p.vat?esc(p.vat)+" ₫":'Chưa cập nhật giá'}</div>`;
    const detail=`<div class="keySpecs">${esc(preview)}</div>`;
    const actions=itemButtons(id,p.size),badges=renderBadges(p);
    if(grid||small)return `<article class="${grid?'card':'lineItem'}">${thumb}<div class="card-body"><div class="card-cat">${cat}</div>${name}
      <div class="sku">${codeBadge(p)} ${swatch(p)}</div>${detail}${badges}
      <div class="card-prices">${prices}${p.noVat?'<small>Trước VAT '+esc(p.noVat)+' ₫</small>':''}</div>${actions}</div></article>`;
    return `<tr><td class="seq">${id}</td><td>${thumb}</td><td>${name}${detail}${badges}</td><td class="col-cat">${cat}</td>
      <td>${codeBadge(p)}</td><td>${swatch(p)}</td><td class="num preTax">${esc(p.noVat)||"—"}</td>
      <td class="num">${prices}</td><td>${actions}</td></tr>`;
  }).join("");
  wrap.innerHTML=grid?`<div class="grid-wrap">${body}</div>`:small?body:`<div class="table-wrap"><table class="catalogTable"><thead><tr>
    ${sortHeader("stt","STT","seq")}<th>Ảnh</th>${sortHeader("name","Tên sản phẩm")}<th class="col-cat">Danh mục</th>${sortHeader("code","Mã SP")}<th>Màu</th><th class="num preTax">Trước VAT</th>${sortHeader("price","Giá +VAT 8%","num")}<th>Thao tác</th>
    </tr></thead><tbody>${body}</tbody></table></div>`;
}
function pick(id){
  if(!String(id).includes("-"))id=Number(id);
  if(compare.includes(id))compare=compare.filter(x=>x!==id);
  else if(compare.length===3)return showToast("Bạn có thể chọn tối đa 3 sản phẩm.","error");
  else compare.push(id);
  renderList();if(activeProductId)renderFacts(shown(findProduct(activeProductId)));
}
function dock(){
  el("compareDock").hidden=!compare.length;
  el('compareDock').innerHTML=compare.map(id=>{const p=viewItem(id);return plain(viewCode(p)+" "+p.color+" ×","pick('"+id+"')","removePick")}).join("")+
    plain("So sánh ("+compare.length+"/3)","compareNow()","btn btn-primary",compare.length<2?"disabled":"");
}
function panel(title,body){
  if(!isOverlayOpen("panel")){
    focusBeforePanel=document.activeElement;
    openBackdrop("panelWrap","panel",()=>{el('panel').replaceChildren();focusBeforePanel?.focus?.({preventScroll:true})});
  }
  el("panelTitle").textContent=title;el("panel").innerHTML=body;el("panel").scrollTop=0;
  el("panelWrap").querySelector(".close-btn").focus({preventScroll:true});
}
function closePanel(){requestClose("panel")}
function compareNow(){
  const pp=compare.map(viewItem).filter(Boolean);
  if(pp.length<2)return;
  const arr=pp.map(specs),keys=[...new Set(arr.flatMap(s=>Object.keys(s)))];
  function line(title,values,html=false){
    return `<tr class="${new Set(values).size>1?'diff':''}"><th>${esc(title)}</th>${values.map(v=>'<td>'+(html?v:esc(v)||'—')+'</td>').join('')}</tr>`;
  }
  panel("So sánh sản phẩm",`<label><input type="checkbox" onchange="el('comparison').classList.toggle('different',this.checked)"> Chỉ hiện khác biệt</label>
    <div class="scrollTable"><table id="comparison"><thead><tr><th>Thông tin</th>${pp.map(p=>`<th>${imgTag(getFirstImage(p.id),viewCode(p))}${esc(viewCode(p))} · ${esc(p.color)}</th>`).join('')}</tr></thead><tbody>
    ${line("Danh mục",pp.map(p=>catName(p.cat)))}${line("Màu",pp.map(colorText))}
    ${keys.map(k=>line(k,arr.map(s=>s[k]))).join("")}
    ${line("Điểm nổi bật",pp.map(p=>highlightLines(p).join("\n")))}
    ${line("Giá +VAT",pp.map(p=>p.vat?p.vat+" ₫":"Chưa cập nhật giá"))}
    ${line("Tài liệu",pp.map(p=>outLink(p.manualUrl,"PDF")+" "+outLink(p.videoUrl,"Video")||"—"),true)}
    </tbody></table></div><small>${esc(priceLabelText())}. Dấu — chỉ thông tin chưa có.</small>`);
}
function shortVideo(url){
  const m=url?.match(/^https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/i);
  return m?"https://youtu.be/"+m[1]:url;
}
function copyBrief(){
  const p=edition(shown(findProduct(activeProductId)),activeSize);
  copyText([p.name,Object.values(specs(p)).slice(0,3).join(" · "),productUrl(p.id,p.size)].filter(Boolean).join("\n"),"Đã sao chép bản ngắn");
}
// Bấm thường: mở popup ngay trên trang. Ctrl/Cmd/Shift/chuột giữa: để trình duyệt mở trang sản phẩm.
function openFromLink(e,id){
  if(e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return true;
  e.preventDefault();openModal(id);return false;
}
function renderFacts(p){
  p=edition(p,activeSize);
  el("mTitle").textContent=p.name;
  const idx=filteredProducts.findIndex(x=>x.id===p.id),n=filteredProducts.length;
  el("mMeta").textContent=(idx>=0?(idx+1)+"/"+n+" · ":"")+catName(p.cat)+" · "+viewCode(p)+" · "+colorText(p);
  el("previous").hidden=el("following").hidden=n<2;
  el("mPrices").textContent=priceLabelText();
  const family=PRODUCTS.filter(x=>x.code===p.code);
  const colors=family.length>1?`<div class="actions">${family.map(x=>`<button class="choice" aria-pressed="${x.id===p.id}" onclick="openModal(${x.id})">${swatch(x)}</button>`).join("")}</div>`:"";
  const sizes=combined(p)?'<div class="actions">'+[10,18].map(n=>plain(familyCode(n)+(n===10?" · 1 L":" · 1,8 L"),"selectSize("+n+")","choice",'aria-pressed="'+(n===p.size)+'"')).join("")+'</div><small>Ảnh và nội dung gốc của nhóm JNV-A10V/18V theo màu đã chọn.</small>':"";
  const facts=Object.entries(specs(p)),ref=references[p.code]?.source;
  el("factBox").innerHTML=`<div class="mainPrice">${p.vat?esc(p.vat)+" ₫ <small>đã gồm VAT 8%</small>":"Chưa cập nhật giá"}</div>
    ${p.noVat?'<small>Trước VAT '+esc(p.noVat)+' ₫</small>':''}${colors}${sizes}
    ${facts.length?'<dl>'+facts.map(([k,v])=>'<dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd>').join("")+'</dl>':''}
    ${ref?outLink(ref,"Thông số từ Tiger ↗","textBtn"):""}
    ${isAdmin?`<div class="actions">${plain("Thông số và màu","editModel("+p.id+")")}${plain("Tài liệu dùng chung","sharing("+p.id+")")}</div>`:""}`;
  el("photoBar").innerHTML=itemButtons(p.id,p.size)+(countImages(p.id)?plain("Tải ảnh","oneImage("+p.id+",activeSlot)"):"")+(compare.length>1?plain("So sánh ngay","compareNow()","btn btn-primary btn-sm"):"");
}

function downloadBlob(blob,name){
  const a=document.createElement("a");
  a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
const assetName=p=>alnum(p.code)+"_"+alnum(p.color)+"_"+p.id;
async function readFile(url,pdf=false){
  const response=await fetch(url,{credentials:"omit",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(18000)});
  if(!response.ok)throw Error("Không tải được tệp");
  const blob=await response.blob();
  if(pdf?(await blob.slice(0,5).text())!=='%PDF-':!/^image\/(gif|png|jpeg|webp|avif|bmp)/i.test(blob.type))throw Error("Không đúng định dạng");
  return blob;
}
async function oneImage(id,slot){
  const url=safeUrl(getGallery(id)[slot]);
  if(!url)return;
  try{
    const blob=await readFile(url);
    downloadBlob(blob,assetName(findProduct(id))+"_"+(slot+1)+"."+blob.type.split('/')[1]);
  }catch{panel("Tải ảnh",outLink(url,"Mở ảnh gốc trong tab mới"))}
}
function assetPicker(){
  if(!filteredProducts.length)return showToast("Chưa có kết quả.","error");
  const manifest=filteredProducts.map(shown).filter(p=>p.manualUrl||p.videoUrl||isAdmin&&p.originalManual).map(p=>
    '<li><b>'+esc(p.code+" "+p.color)+'</b> '+(outLink(p.manualUrl,'PDF')||(isAdmin&&p.originalManual?'<span>PDF cần kiểm tra · '+esc(p.originalManual)+'</span>':""))+" "+outLink(p.videoUrl,'Video')+'</li>').join('');
  panel("Tải tài liệu theo bộ lọc",`<p>Đang chọn ${filteredProducts.length} dòng sản phẩm. Để thu hẹp phạm vi, hãy lọc danh sách trước khi tải.</p>
    ${manifest?'<details><summary>Xem danh sách tài liệu</summary><ul class="manifest">'+manifest+'</ul></details>':""}
    <label><input id="zipImages" type="checkbox" checked> Hình ảnh</label>
    <label><input id="zipManual" type="checkbox" checked> Sách hướng dẫn PDF</label>
    <label><input id="zipVideos" type="checkbox" checked> Danh sách liên kết video</label>
    <p>ZIP kèm danh sách liên kết gốc nếu trang lưu trữ bên ngoài không cho tải trực tiếp.</p>
    <button class="btn btn-primary" id="zipGo" onclick="zipAssets(this)">Tải ZIP</button>`);
}
async function zipAssets(btn){
  const pp=filteredProducts.map(shown),pics=el('zipImages').checked,pdf=el('zipManual').checked,vid=el('zipVideos').checked;
  if(!pics&&!pdf&&!vid)return showToast("Hãy chọn loại tài liệu.","error");
  btn.disabled=true;
  try{
    if(!window.JSZip)await loadScript("https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js");
    const zip=new JSZip(),jobs=[],links=[];let n=0,failed=0;
    for(const p of pp){
      const dir=assetName(p)+"/";
      if(pics)getGallery(p.id).forEach((url,i)=>{if(safeUrl(url))jobs.push({url,name:dir+"anh-"+(i+1)})});
      if(pdf&&safeUrl(p.manualUrl))jobs.push({url:p.manualUrl,name:dir+"huong-dan",pdf:true});
      if(vid&&safeUrl(p.videoUrl))links.push(dir+"video\t"+shortVideo(p.videoUrl));
    }
    for(let i=0;i<jobs.length;i+=4){
      if(!btn.isConnected)return;
      await Promise.all(jobs.slice(i,i+4).map(async item=>{
        links.push(item.name+"\t"+item.url);
        try{
          if(item.pdf&&/drive\.google\.com/.test(item.url))throw Error("Drive");
          const blob=await readFile(item.url,item.pdf);
          zip.file(item.name+"."+(item.pdf?"pdf":blob.type.split("/")[1].split(";")[0]),blob);
        }catch{failed++}
        btn.textContent="Đang lấy tệp "+(++n)+"/"+jobs.length;
      }));
    }
    if(!links.length)return showToast("Không có tài liệu phù hợp.","error");
    zip.file("Lien-ket.txt",links.join("\r\n"));
    if(btn.isConnected)downloadBlob(await zip.generateAsync({type:"blob"}),"Tiger-tai-lieu.zip");
    showToast(failed?failed+" tệp ngoài chỉ có liên kết trong ZIP.":"Đã tạo ZIP.","success");
  }catch(e){showError("Tải ZIP",e)}finally{btn.disabled=false;btn.textContent="Tải ZIP"}
}
