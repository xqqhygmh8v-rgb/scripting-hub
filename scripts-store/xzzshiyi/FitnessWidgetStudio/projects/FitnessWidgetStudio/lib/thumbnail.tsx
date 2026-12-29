import { Image, ImageRenderer, Rectangle, Text, ZStack, useEffect, useState } from "scripting"
import type { Palette } from "./appearance"
import { sampleData } from "./sample"
import { renderWhenIdle } from "./renderQueue"
import { WidgetFace } from "./views"
import { THUMBNAIL_SCALE, THUMBNAIL_CACHE_ENTRIES } from "./previewBudget"

const demo = sampleData()
const size = { width:128, height:128 }
type Result = UIImage | null
type Listener = (value: Result) => void
type Request = { listeners:Set<Listener>, cancel:()=>void }

// Sample data only. At most 18 256x256 cached thumbnails (4.5 MiB of RGBA)
// survive in this script session; mounted cells can also retain current images. No disk writes, no Health data or user text.
const cache = new Map<string,UIImage>()
const jobs = new Map<string,Request>()

function recent(id: string) {
  const image = cache.get(id)
  if (image) {
    cache.delete(id)
    cache.set(id,image)
  }
  return image
}

function face(p: Palette, typeSize: string) {
  return <ZStack frame={size} environments={{colorScheme:p.dark ? "dark" : "light"}}>
    <Rectangle fill={p.background} />
    <WidgetFace p={p} size={size} caption="Eve’s daily" medium={false} data={demo}
      preview dynamicTypeSize={typeSize} />
  </ZStack>
}

function request(id:string, p: Palette, typeSize:string, done:Listener) {
  const hit = recent(id)
  if (hit) {
    done(hit)
    return
  }
  let job = jobs.get(id)
  if (!job) {
    const listeners = new Set<Listener>()
    const cancel = renderWhenIdle("thumbnail",
      ()=>ImageRenderer.toUIImage(face(p,typeSize), {scale:THUMBNAIL_SCALE, opaque:true}),
      image=>{
        if (jobs.get(id)?.listeners !== listeners) return
        jobs.delete(id)
        if (image) {
          cache.set(id,image)
          if (cache.size>THUMBNAIL_CACHE_ENTRIES) cache.delete(cache.keys().next().value!)
        }
        for (const listener of listeners) listener(image)
        listeners.clear()
      })
    job = {listeners,cancel}
    jobs.set(id,job)
  }
  job.listeners.add(done)
  return () => {
    job.listeners.delete(done)
    if (!job.listeners.size && jobs.get(id)===job) {
      job.cancel()
      jobs.delete(id)
    }
  }
}

export function Thumbnail({p, typeSize, fallback}: {
  p: Palette, typeSize: string, fallback: () => ReturnType<typeof WidgetFace>
}) {
  const id = p.id+"-"+typeSize
  const [result,setResult] = useState<{id:string,image:Result|undefined}>(()=>({id,image:recent(id)}))
  const image = result.id===id ? result.image : recent(id)
  useEffect(()=>{
    if (image === undefined) return request(id,p,typeSize,bitmap=>setResult({id,image:bitmap}))
  },[id])
  if (image === null) return fallback()
  if (image) return <Image image={image} resizable renderingMode="original" accessibilityHidden />
  return <Text font="caption" foregroundStyle={p.muted}>{p.style.id}</Text>
}
