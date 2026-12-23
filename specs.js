// Read-only reference facts. Prices, product IDs, user copy and assets always come from the catalogue.
const references=Object.create(null);
const tigerSite="https://www.tiger-corporation.com/";
function facts(path,codes,litres,watts=[],country="",more={}) {
  codes.split(" ").forEach((code,i)=>{
    const spec={"Dung tích":String(litres[i]).replace(".",",")+" L"};
    if(watts[i])spec["Công suất"]=watts[i]+" W";
    Object.assign(spec,more);
    if(country)spec["Xuất xứ"]=country;
    references[code]={spec,source:path?tigerSite+path+"/":""};
  });
}
const rice="en/vnm/product/rice-cooker/", vacuum="en/vnm/product/vacuum-insulated-products/";
const jp="Nhật Bản", vn="Việt Nam", cn="Trung Quốc";
facts("vi/vnm/product/rice-cooker/jnp-1","JNP-1000 JNP-1800",[1,1.8],[518,667]);
facts(rice+"jnp-1-3","JNP-1803",[1.8],[667]);
facts(rice+"jbv-s-w","JBV-S10W JBV-S18W",[1,1.8],[564,790],jp);
facts(rice+"jax-s-w","JAX-S10W JAX-S18W",[1,1.8],[641,918],jp);
facts(rice+"jpf-a-a","JPF-A55W",[0.54],[705],jp);
facts(rice+"jkt-f","JKT-F10W JKT-F18W",[1,1.8],[1080,1198],jp);
facts(rice+"jpw-g-w","JPW-G10W JPW-G18W",[1,1.8],[1088,1206],jp,{"Lòng nồi":"3 lớp kim loại, phủ gốm hồng ngoại xa"});
facts(rice+"jpw-h-v","JPW-H10V JPW-H18V",[1,1.8],[1088,1206],jp,{"Lòng nồi":"Lòng dày, hiệu ứng hồng ngoại xa"});
facts(rice+"jpv-h-w","JPV-H10W JPV-H18W",[1,1.8],[1083,1202],jp);
facts(rice+"jpm-h-v","JPM-H18V",[1.8],[1210],jp);
facts(rice+"jpc-w","JPC-W10W JPC-W18W",[1,1.8],[1085,1213],jp);
facts("vi/vnm/product/commercial-use/jno-b-w","JNO-B36W",[3.6],["1353–1610"]);
facts("en/vnm/product/multi-cooker/cok-b-w","COK-B40W",[2.5],["695–760"],jp);
facts("en/vnm/product/kettle-pot/pdu-a-w","PDU-A40W PDU-A50W",[4,5],[928,928],jp);
facts("en/vnm/product/kettle-pot/pdr-c-w","PDR-C30W PDR-C40W",[3,4],[682,682],cn);
facts("en/vnm/product/commercial-use/jfm-p","JFM-390P JFM-570P",[3.9,5.7],[],jp);
function thermal(path,codes,vols,hot,cold,country=vn){
  facts(path.includes("/")?path:vacuum+path,codes,vols,[],country);
  codes.split(" ").forEach((k,i)=>{
    let s=references[k].spec;
    if(hot[i])s["Giữ nóng 6 giờ"]="≥ "+hot[i]+" °C";
    if(cold[i])s["Giữ lạnh 6 giờ"]="≤ "+cold[i]+" °C";
  });
}
thermal("mct-a-1-a","MCT-A351 MCT-A501 MCT-A601",[0.35,0.5,0.6],[63,69,72],[9,8,8]);
thermal("med-a","MED-A050 MED-A080",[0.5,0.8],[69,76],[8,7]);
thermal("mcz-g-a","MCZ-G040 MCZ-G060 MCZ-G080",[0.4,0.6,0.8],[62,71,75],[9,8,7]);
thermal("mcs-a-1-a","MCS-A501",[0.5],[],[8]);
thermal("mta-h-a","MTA-H100 MTA-H120 MTA-H150",[1,1.2,1.5],[],[7,7,7]);
thermal("mcj-k","MCJ-K050 MCJ-K075",[0.5,0.75],[62,70],[10,8],cn);
thermal("vi/vnm/product/vacuum-insulated-products/mkl-w-a","MKL-W040 MKL-W050 MKL-W075",[0.4,0.5,0.75],[61,66,73],[],cn);
const swatches={
  K:["Đen","292e36"], W:["Trắng","ffffff"],WE:["Trắng","f7f6ed"],C:["Be","ebd9bb"],SK:["Đen bạc","90959b"],KV:["Đen tím","322b42"],KM:["Đen rêu","35382f"],XS:["Inox","bfc5cc"],
  FK:["Hồng hoa","ebc9c6"],FL:["Xanh hoa","becfdd"],TN:["Nâu","8f7755"],FF:["Hồng hoa","e5bfb5"],NA:["Vàng nhạt","ecdbc2"],
  GD:["Xanh rừng","275847"],VD:["Hồng tím","b44069"],WD:["Trắng ngà","f3ebdb"],AN:["Xanh hoa","a3c6ed"],GS:["Xanh mầm","a6c57c"],VZ:["Tím nhạt","c1a8d2"],WZ:["Trắng","f6f6f5"],AG:["Xanh băng","94c0d6"],TE:["Đất đỏ","ac593b"],KC:["Đen sao","242936"],PH:["Hồng sen","e8acb6"],HH:["Xám","8f949b"],WH:["Trắng khói","efefeb"],AL:["Xanh mây","a2c6e3"],TL:["Đỏ son","c9523d"],WK:["Trắng","f5f4eb"],SE:["Bạc","c6c6bd"],XC:["Inox","b8babc"]
};
thermal("mkr-w-a","MKR-W035 MKR-W050 MKR-W060",[0.35,0.5,0.6],[62,69,72],[9,8,8]);
thermal("en/usa/product/vacuum-insulated-products/mta-j","MTA-J050 MTA-J080",[0.5,0.8],[68,75],[8,7]);
facts(vacuum+"maa-a-2-a","MAA-A222 MAA-A302 MAA-A402",[2.2,3,4],[],cn);
facts("en/phl/product/vacuum-insulated-products/pwo-a-a","PWO-A120 PWO-A160 PWO-A200",[1.2,1.6,2],[],cn);
facts("en/vnm/product/kettle-pot/pim-j-w","PIM-J30W",[3],[682],jp);
facts("vi/vnm/product/food-prep-appliances/slb-a-w","SLB-A10W",[1],[500],jp);
references["LWU-B200"]={source:tigerSite+"vi/vnm/product/vacuum-insulated-products/lwu-b/",spec:{"Ngăn cơm":"0,8 L","Ngăn thức ăn":"0,34 L","Ngăn canh":"0,27 L","Xuất xứ":cn}};
references["LXB-A100"]={source:tigerSite+vacuum+"lxb-a-a/",spec:{"Ngăn cơm":"0,5 L","Xuất xứ":cn}};
references["JPD-A06W"]={source:tigerSite+rice+"jpd-a-w/",spec:{"Công suất":"705 W","Xuất xứ":jp}};
Object.assign(swatches,{HD:["Xám đậm","46464b"],WW:["Trắng ấm","f6f4eb"],AC:["Xanh nước","80c8d0"],KO:["Đen","222222"],WR:["Trắng vỏ sò","fff7ed"],PR:["Hồng","e8afbd"],AR:["Xanh trời","9ed8ed"],CR:["Be","cbae81"],GR:["Xanh ô liu","81865e"],KR:["Đen","242324"],KZ:["Đen đá","393a3d"],PI:["Hồng tím","e8c5d9"],AH:["Xanh hoa","9fc7e8"],GZ:["Xanh rêu","5c7560"],YE:["Hổ Bengal","edab53"],HC:["Tê giác","90969b"],WT:["Rùa","e1e5d3"],CT:["Sóc","d2b18a"],AT:["Cá voi","a1d1e5"],HT:["Tê giác","9da1a4"],GT:["Nai","9bbdab"],WU:["Hươu cao cổ","eee0c8"],AS:["Rùa","a3cce2"],WS:["Cá voi","e1eef4"]});
if (typeof module !== "undefined" && module.exports) module.exports = { references, swatches, tigerSite };
