"use strict";
const {catalogue,respond}=require("../lib/catalogue.js");
const {origin,escape}=require("../seo.js");
function xml(data){
  const rows=['<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
    '<url><loc>'+origin+'/</loc></url>'];
  for(const {path} of data.links.categories.values()){
    rows.push("<url><loc>"+origin+escape(path)+"</loc></url>");
  }
  for(const {path,id} of data.byPath.values()){
    const images=data.map.get(id).photos.map(url=>'<image:image><image:loc>'+escape(url)+'</image:loc></image:image>').join("");
    rows.push("<url><loc>"+origin+escape(path)+"</loc>"+images+"</url>");
  }
  rows.push("</urlset>");
  return rows.join("\n");
}
module.exports=async function sitemap(req,res){
  try{
    const data=await catalogue();
    respond(res,"application/xml",xml(data));
  }catch{
    // Never replace a working sitemap with a partial or empty catalogue.
    respond(res,"text/plain","Tạm thời chưa đọc được danh mục.",503);
  }
};
