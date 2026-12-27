import { readPackage, type LocalPack } from "./local-format"
import { makeEdition } from "./local-style"
import { checkLocalImage, installedItem, installLocalScene, removeShopItem, shopBackdrop, type ShopItem } from "./lab-remote"
import { applyLabTheme, forgetLabTheme, labSettings } from "./lab-settings"

const local=(id:string)=>/^local-[a-f0-9]{32}$/.test(id)
function identify(data:Data) {
  const pack=readPackage(data)
  const digest=Crypto.sha256(data).toHexString().toLowerCase()
  return {pack, digest, id:"local-"+digest.slice(0,32)}
}
function verifyImages(pack:LocalPack) {
  checkLocalImage(pack.cover,"cover")
  for(const [key,value] of Object.entries(pack.images))checkLocalImage(value,key+"-light")
}
export function inspectLocal(data:Data) {
  const {pack,id}=identify(data)
  verifyImages(pack)
  const {name,author,tone,layout,cover}=pack
  return {name,author,tone,layout,cover,id}
}
function item(id:string,name:string,author:string,sha256:string,bytes:number):ShopItem {
  return {id,name,author,kind:"daily",engine:"studio2",version:"1.0.0",sha256,bytes,url:"packs/"+id+"-1.0.0.json"}
}
export async function installLocal(data:Data) {
  const {pack:p,digest,id}=identify(data)
  verifyImages(p)
  if(installedItem(id)?.localAuthor!==undefined){useLocal(id);return}
  const design=makeEdition(p.style)
  const backgrounds:Record<string,string>={}
  for(const q of ["compact","clear","original"])for(const tone of ["light","dark"]){
    if(p.images[q+"-large"])backgrounds[q+"-large-"+tone]=p.images[q+"-large"]
    for(const k of ["wide","small","tire",...(design.mini?["mini-small"]:[])]){
      backgrounds[q+"-"+k+"-"+tone]=p.images[q+(k.includes("small")?"-small":"-wide")]
    }
  }
  const info=item(id,p.name,p.author,digest,data.size)
  const scene={id,renderer:"studio2",name:p.name,mode:p.tone,cover:p.cover,backgrounds,design,...(p.nameColors?{nameColors:p.nameColors}:{})}
  await installLocalScene(info,scene,p.layout,()=>applyLabTheme(info,"auto",p.layout),p.style.positions)
}

export function listLocal() {
  const prefs=labSettings()
  return [...new Set(prefs.installed)].filter(local).reverse().flatMap(id=>{
    const row=installedItem(id)
    return row?.localAuthor!==undefined ? [{id,name:row.name,author:row.localAuthor,
      active:prefs.daily===id,path:shopBackdrop(id,"cover")}] : []
  })
}
function requireLocal(id:string){
  const info=local(id)?installedItem(id):null
  if(!info || info.localAuthor===undefined)throw Error("作品已移除，请重新导入")
  return info
}
export function useLocal(id:string) {
  const row=requireLocal(id)
  applyLabTheme(item(id,row.name,row.localAuthor??"","",0),"auto",labSettings().layouts[id]??row.localLayout??"classic")
}
export function deleteLocal(id:string) {
  requireLocal(id)
  removeShopItem(id,()=>forgetLabTheme(id))
}
