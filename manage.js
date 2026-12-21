"use strict";
// Extra public catalogue data is versioned separately. Existing media and rows are never migrated.
let revision=0,metaReady=false,serverProducts=new Map(),serverImages=new Map();
const storePath="tiger-library/catalog", archivePath="tiger-library/history";
const libraryStorage=()=>sb.storage.from("product-manuals");
const fail=msg=>{throw new Error(msg)};
const checked=r=>{if(r.error)throw r.error;return r.data};
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const stale="Có dữ liệu mới từ máy khác. Tải lại trang rồi kiểm tra trước khi lưu.";
function mustAdmin(){
  if(!isAdmin||!sb)fail("Hãy đăng nhập quản trị.");
  if(!synced)fail("Chưa nhận đủ dữ liệu máy chủ. Hãy thử tải lại.");
}
async function latest(){
  const list=checked(await libraryStorage().list(storePath,{sortBy:{column:'name',order:'desc'},limit:1}));
  if(!list.length)return 0;
  if(!/^\d{10}\.json$/.test(list[0].name))fail("Phiên bản danh mục không hợp lệ.");
  return parseInt(list[0].name);
}
const metaFile=n=>storePath+"/"+String(n).padStart(10,"0")+".json";
async function loadCatalog(){
  metaReady=false;
  if(!sb)return;
  try{
    const rev=await latest();
    if(rev){
      const body=checked(await libraryStorage().download(metaFile(rev)));
      const obj=JSON.parse(await body.text());
      if(!obj.models||!obj.variants||!Array.isArray(obj.cats))fail("Thiếu trường danh mục");
      catalog=obj;
    }
    revision=rev;metaReady=true;
  }catch(err){console.warn("Chưa tải được thông số bổ sung",err.message)}
  el("priceLabel").textContent=priceLabelText();
}
let writingMeta=false;
async function changeMeta(title,fn){
  if(writingMeta)return;
  writingMeta=true;
  try{
    mustAdmin();
    if(!metaReady)fail("Không đọc được danh mục mở rộng. Thử tải lại trang.");
    const next=structuredClone(catalog);
    fn(next);
    if(await latest()!==revision)fail(stale);
    const file=new Blob([JSON.stringify(next)],{type:'application/json'});
    checked(await libraryStorage().upload(metaFile(revision+1),file,{upsert:false,contentType:"application/json",cacheControl:"0"}));
    const previous=catalog;revision++;catalog=next;
    await record({title,kind:"catalog",before:previous,after:next});
    closePanel();el('priceLabel').textContent=priceLabelText();initCategories();applyFilter();
    if(activeProductId)renderModal();
    showToast("Đã lưu "+title.toLowerCase(),"success");
  }catch(e){showError(title,e)}finally{writingMeta=false}
}
function snapshotServer(prods,photos){
  serverProducts=new Map(prods.map(r=>[Number(r.id),r]));
  serverImages=new Map(photos.map(r=>[Number(r.product_id),r.images]));
}
function validAmount(x){
  if(x==null||String(x).trim()==='')return true;
  if(typeof x==='number')return Number.isSafeInteger(x)&&x>0;
  return /^(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,3}(?:\.\d{3})+)\s*(?:đ|₫|vnd)?$/i.test(String(x).trim())&&parsePrice(x)>0;
}
function baseRow(id){
  const live=findProduct(id),old=live||DELETED_PRODUCTS.find(x=>x.id===id);
  return old?productToRow(old,!live):null;
}
function sameRow(a,b){
  if(!a||!b)return a===b;
  return Object.keys(a).filter(k=>k!=="updated_at").every(k=>String(a[k]??'')===String(b[k]??''));
}
let writingRows=false;
async function saveRows(rows,title,batch=false,undo=null){
  mustAdmin();if(writingRows)fail("Đang lưu một thay đổi khác.");
  writingRows=true;
  try{
    const fresh=checked(await sb.from("products").select("*"));
    const index=new Map(fresh.map(r=>[Number(r.id),r]));
    const before=rows.map(r=>baseRow(r.id));
    const modified=rows.map((r,i)=>{
      const old=serverProducts.get(r.id),now=index.get(r.id);
      if(!sameRow(old,now)||(old?.updated_at && Date.parse(old.updated_at)!==Date.parse(now?.updated_at)))fail(stale);
      if(undo&&!sameRow(undo.after[i],before[i]))fail(stale);
      if(!before[i]&&fresh.some(x=>productKey(x.code,x.color)===productKey(r.code,r.color)))fail(stale);
      return {...r,updated_at:new Date().toISOString()};
    });
    const log={title,kind:"rows",batch,before,after:modified};
    if(batch && !safeSet("tiger_pending_"+actor,JSON.stringify(log)))fail("Hết chỗ lưu bản hoàn tác. Hãy giải phóng bộ nhớ trình duyệt.");
    // A single request keeps the whole batch in the same Postgres transaction.
    const query=sb.from("products");
    const result=modified.every(r=>!index.has(r.id))?await query.insert(modified):await query.upsert(modified);
    checked(result);
    modified.forEach(r=>serverProducts.set(r.id,r));
    await record(log);
    if(batch)safeSet("tiger_pending_"+actor,"");
  }finally{writingRows=false}
}
async function savePhotos(id){
  mustAdmin();
  const photos=checked(await sb.from("product_images").select("product_id, images").eq("product_id",id));
  const prev=serverImages.get(id);
  if(!eq(photos[0]?.images,prev))fail(stale);
  const images=[...getGallery(id)];
  const row={product_id:id,images,updated_at:new Date().toISOString()};
  const q=sb.from("product_images");
  checked(await (photos.length?q.upsert(row):q.insert(row)));
  serverImages.set(id,images);
  await record({title:"Ảnh · "+findProduct(id)?.code,kind:"photos",before:prev||[],after:images,id});
}
function duplicate(id){
  if(!isAdmin)return;
  const p=ownContent(findProduct(id));openProductFormModal(null);
  for(const [v,k] of Object.entries({Cat:"cat",Name:"name",Code:"code",NoVat:"noVat",Vat:"vat",Highlights:"highlights",ManualUrl:"manualUrl",VideoUrl:"videoUrl"}))el("f"+v).value=p[k];
  el("formModalTitle").textContent="Nhân bản "+p.code+" · Kiểm tra tên, mã và màu";
}
const segments={badPdf:"Cần kiểm tra ô PDF",missingImg:"Thiếu ảnh",missingText:"Thiếu điểm nổi bật",missingPdf:"Thiếu PDF",missingVideo:"Thiếu video",missingPrice:"Chưa có giá",blank:"Chưa có nội dung",except:"Không áp dụng",multi:"Nhiều màu",nospec:"Thiếu thông số"};
function inSegment(row,key){
  const p=shown(row),na=variant(p).na||[],need=k=>!na.includes(k)&&!p[k]?.trim();
  switch(key){
    case 'badPdf':return !!row.manualUrl?.trim()&&!manualLink(row.manualUrl);
    case 'missingImg':return !countImages(p.id);
    case 'missingText':return need('highlights');
    case 'missingPdf':return need("manualUrl");
    case 'missingVideo':return need("videoUrl");
    case 'missingPrice':return !p.vat;
    case 'except':return !!na.length;
    case 'blank':return ['highlights','manualUrl','videoUrl'].every(need);
    case 'multi':return PRODUCTS.some(v=>v.id!==p.id&&v.code===p.code);
    case 'nospec':return !Object.keys(specs(p)).length;
    default:return true;
  }
}
function dashboard(){
  if(!isAdmin)return;
  const opts={all:"Tất cả dòng",...segments};
  panel("Tổng quan nội dung",`<p>${new Set(PRODUCTS.map(p=>p.code)).size} mã sản phẩm trong ${categoryKeys().length} danh mục. Chọn một ô để xem các dòng tương ứng.</p>
    ${metaReady?"":"<p role='alert'>Chưa tải được cấu hình bổ sung. Hãy tải lại trước khi chỉnh thông số, danh mục hoặc tài liệu dùng chung.</p>"}
    <div class="metricGrid">${Object.entries(opts).map(([key,label])=>`<button onclick="closePanel();resetFilters();chooseScope('${key}')"><strong>${PRODUCTS.filter(p=>inSegment(p,key)).length}</strong>${esc(label)}</button>`).join("")}</div>
    <p>Đã loại các mục được đánh dấu không áp dụng khỏi thống kê thiếu nội dung. Chỉnh trong mục Thông số và màu.</p>
    <div class="actions">${plain("Danh mục và ngày áp dụng","categoriesPanel()")}${plain("Lịch sử và hoàn tác","historyPanel()")}${plain("Sao lưu JSON","backup()")}</div>`);
}
function editModel(id){
  if(!isAdmin)return;
  const p=findProduct(id),v=variant(p),s=specs(p),[label,hex]=colorInfo(p);
  const keys=[...new Set(["Dung tích",...(/Nồi cơm/.test(p.cat)?["Công nghệ","Công suất","Lòng nồi","Số menu nấu"]:/Bình thủy điện|Máy xay|đa năng/.test(p.cat)?["Công suất","Chế độ"]:["Giữ nóng 6 giờ","Giữ lạnh 6 giờ","Chất liệu"]),"Xuất xứ","Kích thước","Khối lượng","Điểm khác biệt",...Object.keys(s)])];
  const na=v.na||[];
  panel("Thông số và màu · "+p.code,`<p>Thông số dùng cho mọi màu cùng mã. Để trống sẽ dùng thông số tham khảo nếu có.</p>
   <div class="form-grid">${keys.map(k=>`<label class="form-group">${esc(k)}<input data-spec="${esc(k)}" placeholder="${esc(s[k])}" value="${esc(model(p).spec?.[k])}"></label>`).join('')}</div>
   <h3>Riêng biến thể ${esc(p.color)}</h3>
   <div class="actions"><label>Tên màu <input id="labelTone" value="${esc(label)}"></label><label>Màu hiển thị <input id="hexTone" type="color" value="#${esc(hex||'dadde1')}"></label></div>
   <div class="actions">Không áp dụng ${[["highlights","Điểm nổi bật"],["manualUrl","PDF"],["videoUrl","Video"]].map(([k,t])=>`<label><input type="checkbox" data-na="${k}" ${na.includes(k)?'checked':''}> ${t}</label>`).join('')}</div>
   ${plain("Lưu thông số","saveModel("+id+")","btn btn-primary")}`);
}
function saveModel(id){
  const p=findProduct(id);
  changeMeta("Thông số "+p.code,next=>{
    const spec=Object.fromEntries([...document.querySelectorAll("[data-spec]")].filter(x=>x.value.trim()).map(x=>[x.dataset.spec,x.value.trim()]));
    next.models[modelKey(p)]={...model(p),spec};
    next.variants[p.id]={...variant(p),label:el("labelTone").value.trim(),hex:el("hexTone").value.slice(1),na:[...document.querySelectorAll("[data-na]:checked")].map(i=>i.dataset.na)};
  });
}
function sharing(id){
  if(!isAdmin)return;
  const p=findProduct(id),list=PRODUCTS.filter(v=>v.code===p.code),m=model(p);
  panel("Dùng chung nội dung · "+p.code,`<p>Chọn biến thể nguồn sau khi xác nhận nội dung phù hợp với các màu cùng mã. Chỉ bổ sung phần còn trống. Tài liệu riêng luôn được ưu tiên.</p>
   <label>Biến thể nguồn <select id="sourceId">${option(0,"Không dùng chung")+list.map(x=>option(x.id,x.name,m.source===x.id)).join('')}</select></label>
   ${[["highlights","Điểm nổi bật"],["manualUrl","PDF"],["videoUrl","Video"]].map(([k,t])=>`<label><input type="checkbox" data-share="${k}" ${m.share?.includes(k)?"checked":""}> ${t}</label>`).join('')}
   ${plain("Lưu lựa chọn","saveSharing("+id+")","btn btn-primary")}`);
}
function saveSharing(id){
  const p=findProduct(id);
  changeMeta("Dùng chung "+p.code,next=>{
    const source=Number(el('sourceId').value);
    const share=[...document.querySelectorAll('[data-share]:checked')].map(x=>x.dataset.share);
    if(source&&(!share.length||share.some(k=>!ownContent(findProduct(source))[k])))fail("Chọn một hoặc nhiều nội dung có sẵn ở biến thể nguồn.");
    next.models[modelKey(p)]={...model(p),source,share:source?share:[]};
  });
}
let categoryDraft,categoryDate;
function categoriesPanel(){
  if(!isAdmin)return;
  categoryDraft=categoryKeys().map(key=>({key,name:catName(key)}));categoryDate=catalog.date;
  drawCategories();
}
function drawCategories(){
  const pos=el('panel').scrollTop;
  panel("Danh mục và bảng giá",`<label>Ngày áp dụng bảng giá <input type="date" id="validFrom" value="${esc(categoryDate)}" onchange="categoryDate=this.value"></label>
   <p>Tên hiển thị có thể thay đổi. Mã danh mục gốc và liên kết cũ vẫn được giữ.</p>
   <div id="categoryRows">${categoryDraft.map((c,i)=>`<div class="actions"><input aria-label="Tên danh mục ${i+1}" value="${esc(c.name)}" oninput="categoryDraft[${i}].name=this.value.trim()">
   ${plain("↑","reorder("+i+",-1)")+plain("↓","reorder("+i+",1)")} <small>${esc(c.key)}</small>
   ${[...PRODUCTS,...DELETED_PRODUCTS].some(p=>p.cat===c.key)?"":plain("Bỏ danh mục trống","categoryDraft.splice("+i+",1);drawCategories()")}</div>`).join('')}</div>
   <div class="actions">${plain("Thêm danh mục","addCategory()")}${plain("Lưu thay đổi","saveCategories()","btn btn-primary")}</div>`);
  el('panel').scrollTop=pos;
}
function reorder(i,delta){
  if(!categoryDraft[i+delta])return;
  const row=categoryDraft.splice(i,1)[0];categoryDraft.splice(i+delta,0,row);drawCategories();
}
function addCategory(){
  const name=prompt("Tên danh mục mới")?.trim();if(!name)return;
  if(categoryDraft.some(c=>[c.name,c.key].includes(name)))return showToast("Danh mục đã tồn tại.","error");
  categoryDraft.push({key:name,name});drawCategories();el('panel').scrollTop=el('panel').scrollHeight;
}
function saveCategories(){
  changeMeta("Danh mục và bảng giá",next=>{
    const names=categoryDraft.map(c=>clean(c.name));
    if(names.includes("")||new Set(names).size!==names.length||categoryDraft.some((c,i)=>categoryDraft.some((other,j)=>j!==i&&clean(other.key)===names[i])))fail("Tên danh mục trống hoặc trùng.");
    next.cats=categoryDraft;next.date=categoryDate;
  });
}

// The local journal is per signed-in account. Optional shared archives contain only AES-GCM ciphertext.
function clearAccount(){syncKey=null;journal=[];scope="all";if(isOverlayOpen("panel"))closePanel()}
function localDB(){
  return new Promise((ok,err)=>{
    const req=indexedDB.open("tiger-changes",1);
    req.onupgradeneeded=()=>req.result.createObjectStore("history",{keyPath:"uuid"});
    req.onerror=()=>err(req.error);req.onsuccess=()=>ok(req.result);
  });
}
async function localHistory(rec){
  const db=await localDB();
  return new Promise((ok,err)=>{
    const tx=db.transaction("history",rec?"readwrite":"readonly");
    const rows=tx.objectStore("history"),request=rec?rows.put(rec):rows.getAll();
    tx.oncomplete=()=>{db.close();ok(request.result)};
    tx.onabort=()=>{db.close();err(tx.error)};
  });
}
let syncKey=null,journal=[];
const encode64=b=>btoa(String.fromCharCode(...b));
async function setupHistory(){
  mustAdmin();
  const code=prompt("Nhập mã đồng bộ của nhóm. Để trống và nhấn OK để tạo mã mới. Không nhập mật khẩu đăng nhập.");
  if(code===null)return;
  try{
    const raw=code.trim()||encode64(crypto.getRandomValues(new Uint8Array(32)));
    if(!/^[A-Za-z0-9+/]{43}=$/.test(raw))fail("Mã đồng bộ không đúng định dạng.");
    const key=await crypto.subtle.importKey("raw",Uint8Array.from(atob(raw),v=>v.charCodeAt(0)),"AES-GCM",false,["encrypt","decrypt"]);
    if(!code.trim()&&prompt("Lưu mã này ở nơi riêng tư để mở lịch sử trên các máy khác. Nhấn OK khi đã lưu.",raw)===null)return;
    syncKey=key;await historyPanel();
  }catch(e){showError("Mã đồng bộ",e)}
}
async function pushHistory(item){
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const cipher=await crypto.subtle.encrypt({name:"AES-GCM",iv},syncKey,new TextEncoder().encode(JSON.stringify(item)));
  const packet=new Blob([iv,cipher],{type:'application/octet-stream'});
  checked(await libraryStorage().upload(archivePath+"/"+item.uuid+".bin",packet,{upsert:false,contentType:packet.type}));
}
async function record(entry){
  const item={...entry,actor,at:new Date().toISOString(),uuid:Date.now()+"-"+crypto.randomUUID()};
  try{await localHistory(item)}
  catch{alert("Máy chủ đã lưu thay đổi nhưng trình duyệt không ghi được lịch sử. Hãy lưu bản sao tải xuống.");downloadBlob(new Blob([JSON.stringify(item)]),"Tiger-history.json")}
  if(syncKey){
    try{await pushHistory(item)}catch{alert("Đã lưu thay đổi và lịch sử cục bộ. Không thể đồng bộ bản mã hóa.")}
  }
}
async function fetchArchive(){
  const files=checked(await libraryStorage().list(archivePath,{limit:100,sortBy:{column:"name",order:"desc"}}));
  const known=new Set(journal.map(x=>x.uuid));
  let locked=0;
  const jobs=files.filter(x=>x.name.endsWith(".bin")&&!known.has(x.name.slice(0,-4)));
  for(let i=0;i<jobs.length&&syncKey;i+=5){
    await Promise.all(jobs.slice(i,i+5).map(async row=>{
      try{
        const packet=checked(await libraryStorage().download(archivePath+"/"+row.name));
        const bytes=new Uint8Array(await packet.arrayBuffer());
        const clear=await crypto.subtle.decrypt({name:"AES-GCM",iv:bytes.slice(0,12)},syncKey,bytes.slice(12));
        const obj=JSON.parse(new TextDecoder().decode(clear));if(obj.uuid+".bin"===row.name)journal.push(obj);
      }catch{locked++}
    }));
  }
  return locked;
}
function changes(a){
  if(a.kind!=="rows")return `<pre>${esc(JSON.stringify(a.before,null,2))}\n→\n${esc(JSON.stringify(a.after,null,2))}</pre>`;
  const labels={name:"Tên",code:"Mã",cat:"Danh mục",color:"Màu",no_vat:"Trước VAT",vat:"Gồm VAT",is_deleted:"Đã ẩn",manual_url:"PDF",video_url:"Video",highlights:"Mô tả"};
  return a.after.map((p,i)=>{
    const b=a.before[i]||{};
    return `<p><b>${esc(p.code)} ${esc(p.color)}</b> ${Object.keys(labels).filter(k=>p[k]!==b[k]).map(k=>labels[k]+": "+esc(b[k]??"—")+" → "+esc(p[k]??"—")).join("<br>")}</p>`;
  }).join("");
}
async function historyPanel(){
  if(!isAdmin)return;
  panel("Lịch sử và hoàn tác","Đang đọc lịch sử…");
  let msg="";
  try{
    journal=(await localHistory()).filter(r=>r.actor===actor);
    if(syncKey){
      const locked=await fetchArchive();
      if(locked)msg="Không mở được "+locked+" bản ghi. Kiểm tra mã nhóm.";
    }
  }catch(e){msg="Chưa đọc đủ lịch sử. "+friendlyError(e)}
  if(!isAdmin||!isOverlayOpen("panel"))return;
  journal.sort((a,b)=>b.at.localeCompare(a.at));
  panel("Lịch sử và hoàn tác",`<p>${syncKey?"Đã bật đồng bộ cho phiên này. Lịch sử trên máy và tối đa 100 bản ghi gần nhất của nhóm.":"Lịch sử trên trình duyệt này. Để đồng bộ các thay đổi tiếp theo, mở cùng mã nhóm trên các máy sau khi đăng nhập."}</p>
   <div class="actions">${plain(syncKey?"Tắt đồng bộ":"Bật đồng bộ mã hóa",syncKey?"syncKey=null;historyPanel()":"setupHistory()")}${plain("Tải lịch sử","exportHistory()")}</div>
   <small>${esc(msg)}</small>
   <div class="journal">${journal.map((r,i)=>`<details><summary>${esc(r.title)} · ${esc(r.actor)} · ${esc(new Date(r.at).toLocaleString("vi-VN"))}</summary>
   ${r.batch?plain("Hoàn tác đợt nhập","undoBatch("+i+")","btn btn-primary btn-sm"):""}${changes(r)}</details>`).join("")||"Chưa có chỉnh sửa được ghi nhận."}</div>`);
}
async function undoBatch(i){
  try{
    mustAdmin();const h=journal[i];
    if(!h?.batch||!confirm("Khôi phục "+h.after.length+" dòng từ đợt nhập này? Dòng tạo mới sẽ chuyển vào mục đã xóa. Nếu dữ liệu đã đổi, thao tác sẽ dừng."))return;
    const rows=h.after.map((p,j)=>h.before[j]||{...p,is_deleted:true});
    await saveRows(rows,"Hoàn tác · "+h.title,false,h);
    closePanel();await reloadData();showToast("Đã hoàn tác đợt nhập.","success");
  }catch(e){showError("Hoàn tác",e)}
}
function exportHistory(){
  if(isAdmin)downloadBlob(new Blob([JSON.stringify(journal,null,2)],{type:"application/json"}),"Tiger-lich-su.json");
}
function backup(){
  if(!isAdmin||!synced)return showToast("Vui lòng tải lại dữ liệu trước khi sao lưu.","error");
  const obj={time:new Date().toISOString(),catalog,revision,products:[...serverProducts.values()],images:[...serverImages],base:RAW_PRODUCTS,displayed:PRODUCTS,deleted:DELETED_PRODUCTS,galleries};
  downloadBlob(new Blob([JSON.stringify(obj,null,2)],{type:"application/json"}),"Tiger-"+obj.time.slice(0,10)+".json");
}
