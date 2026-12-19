// NetECG · 系统网卡流量计数器（getifaddrs）
//
// iOS 沙箱里读整机流量的公开办法：getifaddrs() → AF_LINK 的 ifa_data → struct if_data
// 里的 ifi_ibytes / ifi_obytes（接收/发送累计字节）。这是 32 位计数器，约 4GB 回绕一次。
// Scripting 没有把系统的 getifaddrs 直接暴露给 JS，所以我们用内置 Python（ctypes）读。
// 不需要 VPN、越狱或任何特殊权限；读的是整机所有 App 的流量。

declare const Python: { run(code: string, options?: any): Promise<{ output: string; exitCode: number }> } | undefined

/** 在 Scripting 的 Python 运行时里执行的采样代码（输出一行 JSON） */
export const PY_SAMPLE_CODE = `
import ctypes, json, platform

def scan_sysctl(libc):
    # 回退方案：sysctl NET_RT_IFLIST2 -> RTM_IFINFO2 (0x12) / if_data64（64 位计数）
    try:
        libc.sysctl.argtypes = [ctypes.POINTER(ctypes.c_int), ctypes.c_uint, ctypes.c_void_p, ctypes.POINTER(ctypes.c_size_t), ctypes.c_void_p, ctypes.c_size_t]
        libc.sysctl.restype = ctypes.c_int
    except Exception:
        return {}
    try:
        libc.if_indextoname.argtypes = [ctypes.c_uint, ctypes.c_char_p]
        libc.if_indextoname.restype = ctypes.c_char_p
    except Exception:
        pass
    mib = (ctypes.c_int * 6)(4, 17, 0, 0, 6, 0)
    size = ctypes.c_size_t(0)
    try:
        rc = libc.sysctl(mib, 6, None, ctypes.byref(size), None, 0)
    except Exception:
        return {}
    if rc != 0 or size.value <= 0 or size.value > 4 * 1024 * 1024:
        return {}
    buf = ctypes.create_string_buffer(size.value)
    try:
        rc = libc.sysctl(mib, 6, buf, ctypes.byref(size), None, 0)
    except Exception:
        return {}
    if rc != 0:
        return {}
    data = buf.raw[:size.value]
    out = {}
    off = 0
    total = len(data)
    while off + 4 <= total:
        msglen = int.from_bytes(data[off:off + 2], "little")
        mtype = data[off + 3]
        if msglen < 4:
            break
        if mtype == 0x12 and off + 112 <= total:
            # struct if_msghdr2: ifm_index +12, if_data64 +32, ifi_ibytes +64(=>96), ifi_obytes +72(=>104)
            idx = int.from_bytes(data[off + 12:off + 14], "little")
            ib = int.from_bytes(data[off + 96:off + 104], "little")
            ob = int.from_bytes(data[off + 104:off + 112], "little")
            name = ""
            try:
                nb = ctypes.create_string_buffer(32)
                if libc.if_indextoname(idx, nb):
                    name = nb.value.decode("utf-8", "replace")
            except Exception:
                name = ""
            if not name:
                name = "if%d" % idx
            out[name] = [ib, ob]
        off += msglen
    return out

def scan_netstat():
    # macOS 自带 netstat -ibn（Ibytes / Obytes 列）；给没有 ctypes / sysctl 的环境兜底
    try:
        import subprocess
    except Exception:
        return {}
    text = ""
    for cmd in (["netstat", "-ibn"], ["/usr/sbin/netstat", "-ibn"], ["netstat", "-ib"]):
        try:
            text = subprocess.check_output(cmd, stderr=subprocess.DEVNULL, timeout=4).decode("utf-8", "replace")
            if text.strip():
                break
        except Exception:
            text = ""
    res = {}
    if not text:
        return res
    for line in text.splitlines():
        p = line.split()
        if len(p) < 10:
            continue
        try:
            nums = [int(x) for x in p[-7:]]
        except Exception:
            continue
        name = p[0]
        if name == "Name" or name in res:
            continue
        res[name] = [nums[2], nums[5]]
    return res

def netecg_sample():
    out = {"ok": False, "plat": platform.system(), "ifaces": {}, "names": [], "via": "", "hits": [0, 0]}
    libc = None
    last_err = None
    for path in (None, "/usr/lib/libSystem.B.dylib", "/usr/lib/libSystem.dylib", "libSystem.B.dylib"):
        try:
            libc = ctypes.CDLL(None, use_errno=True) if path is None else ctypes.CDLL(path, use_errno=True)
            if hasattr(libc, "getifaddrs"):
                break
            libc = None
        except Exception as e:
            last_err = str(e)
            libc = None
    if libc is None:
        out["err"] = "dlopen: " + str(last_err)
        return out
    class ifaddrs(ctypes.Structure):
        pass
    ifaddrs._fields_ = [
        ("ifa_next", ctypes.POINTER(ifaddrs)),
        ("ifa_name", ctypes.c_char_p),
        ("ifa_flags", ctypes.c_uint),
        ("ifa_addr", ctypes.c_void_p),
        ("ifa_netmask", ctypes.c_void_p),
        ("ifa_dstaddr", ctypes.c_void_p),
        ("ifa_data", ctypes.c_void_p),
    ]
    names = []
    ifs = {}
    hits = [0, 0]
    try:
        libc.getifaddrs.argtypes = [ctypes.POINTER(ctypes.POINTER(ifaddrs))]
        libc.getifaddrs.restype = ctypes.c_int
        libc.freeifaddrs.argtypes = [ctypes.POINTER(ifaddrs)]
        libc.freeifaddrs.restype = None
        head = ctypes.POINTER(ifaddrs)()
        rc = libc.getifaddrs(ctypes.byref(head))
        if rc != 0:
            try:
                errno = ctypes.get_errno()
            except Exception:
                errno = -1
            out["err"] = "getifaddrs rc=%d errno=%d" % (rc, errno)
        else:
            try:
                cur = head
                n = 0
                while cur and n < 512:
                    ia = cur.contents
                    try:
                        name = (ia.ifa_name or b"").decode("utf-8", "replace")
                    except Exception:
                        name = ""
                    if name and name not in names:
                        names.append(name)
                    addr = ia.ifa_addr
                    data = ia.ifa_data
                    if name and addr and data:
                        # 同时探测 Darwin / Linux 两种 sockaddr 布局，不依赖 platform.system()：
                        # iOS 上的 Python 会把 platform.system() 报成 "iOS" 而不是 "Darwin"
                        style = None
                        try:
                            if ctypes.c_ubyte.from_address(addr + 1).value == 18:
                                style = "darwin"   # Darwin: sa_len(0), sa_family(1); AF_LINK=18
                            elif ctypes.c_uint16.from_address(addr).value == 17:
                                style = "linux"    # Linux: sa_family(uint16) at 0; AF_PACKET=17
                        except Exception:
                            style = None
                        try:
                            if style == "darwin":
                                rx = ctypes.c_uint32.from_address(data + 40).value
                                tx = ctypes.c_uint32.from_address(data + 44).value
                                ifs[name] = [rx, tx]
                                hits[0] += 1
                            elif style == "linux":
                                rx = ctypes.c_uint32.from_address(data + 8).value
                                tx = ctypes.c_uint32.from_address(data + 12).value
                                ifs[name] = [rx, tx]
                                hits[1] += 1
                        except Exception:
                            pass
                    cur = ia.ifa_next
                    n += 1
            finally:
                try:
                    libc.freeifaddrs(head)
                except Exception:
                    pass
    except Exception as e:
        out["err"] = "getifaddrs: " + str(e)
    via = "getifaddrs" if ifs else ""
    if not ifs:
        try:
            sc = scan_sysctl(libc)
            if sc:
                ifs = sc
                via = "sysctl"
        except Exception as e2:
            out["sysctl_err"] = str(e2)
    if not ifs:
        try:
            ns = scan_netstat()
            if ns:
                ifs = ns
                via = "netstat"
        except Exception as e3:
            out["netstat_err"] = str(e3)
    out["ok"] = True
    out["ifaces"] = ifs
    out["names"] = names[:48]
    out["hits"] = hits
    out["via"] = via
    return out

print(json.dumps(netecg_sample(), separators=(",", ":")))
`

export interface RawCounters {
  ok: boolean
  ifaces: Record<string, [number, number]>
  names?: string[]
  err?: string
  plat?: string
  via?: string
  hits?: number[]
  sysctlErr?: string
  netstatErr?: string
}

/** 解析 Python 的输出（取最后一个 JSON 行） */
export function parseCounterOutput(output: string): RawCounters {
  const text = String(output || "").trim()
  if (!text) throw new Error("采样没有输出")
  const lines = text.split(/\r?\n/)
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i].trim()
    if (!line.startsWith("{")) continue
    let obj: any
    try {
      obj = JSON.parse(line)
    } catch {
      continue
    }
    if (!obj || typeof obj !== "object") continue
    const ifaces: Record<string, [number, number]> = {}
    if (obj.ifaces && typeof obj.ifaces === "object") {
      for (const k of Object.keys(obj.ifaces)) {
        const v = (obj.ifaces as any)[k]
        if (Array.isArray(v) && v.length >= 2) {
          const rx = Number(v[0])
          const tx = Number(v[1])
          if (Number.isFinite(rx) && Number.isFinite(tx) && rx >= 0 && tx >= 0) ifaces[k] = [rx, tx]
        }
      }
    }
    const names = Array.isArray(obj.names) ? obj.names.map((x: any) => String(x)).slice(0, 48) : []
    return {
      ok: !!obj.ok,
      ifaces,
      names,
      err: typeof obj.err === "string" ? obj.err : undefined,
      plat: typeof obj.plat === "string" ? obj.plat : undefined,
      via: typeof obj.via === "string" ? obj.via : undefined,
      hits: Array.isArray(obj.hits) ? obj.hits.map((x: any) => Number(x) || 0) : undefined,
      sysctlErr: typeof obj.sysctl_err === "string" ? obj.sysctl_err : undefined,
      netstatErr: typeof obj.netstat_err === "string" ? obj.netstat_err : undefined,
    }
  }
  // Python 报错（traceback）时把末尾几行带出来，方便真机诊断
  const tail = lines.slice(-3).join(" / ").slice(0, 300)
  throw new Error("采样输出无法解析：" + tail)
}

/** 解析 macOS `netstat -ibn` 输出（Name ... Ipkts Ierrs Ibytes Opkts Oerrs Obytes Coll） */
export function parseNetstatOutput(output: string): Record<string, [number, number]> {
  const out: Record<string, [number, number]> = {}
  for (const line of String(output || "").split(/\r?\n/)) {
    const p = line.trim().split(/\s+/)
    if (p.length < 10) continue
    const tail = p.slice(-7)
    if (!tail.every((x) => /^\d+$/.test(x))) continue
    const nums = tail.map(Number)
    const name = p[0]
    if (!name || name === "Name" || out[name]) continue
    out[name] = [nums[2], nums[5]]
  }
  return out
}

/** 通过 Shell.run 调 macOS netstat（Python 不可用时兜底） */
async function readViaShellNetstat(pyRes: RawCounters | null): Promise<RawCounters | null> {
  const sh: any = (globalThis as any).Shell
  if (!sh || typeof sh.run !== "function") return null
  for (const cmd of ["netstat -ibn", "/usr/sbin/netstat -ibn", "netstat -ib"]) {
    try {
      const r = await sh.run(cmd, { timeout: 5 })
      const out = r && typeof r.output === "string" ? r.output : ""
      const ifs = parseNetstatOutput(out)
      if (Object.keys(ifs).length > 0) {
        const names = pyRes && pyRes.names && pyRes.names.length ? pyRes.names : Object.keys(ifs)
        return { ok: true, ifaces: ifs, names: names.slice(0, 48), via: "netstat", plat: pyRes ? pyRes.plat : undefined }
      }
    } catch {}
  }
  return null
}

/**
 * 采样：优先 Python（ctypes getifaddrs → sysctl → netstat），
 * 失败或读不到时回退 Shell.run("netstat -ibn")（macOS）。
 */
export async function readCounters(): Promise<RawCounters> {
  const py: any = typeof Python !== "undefined" ? Python : (globalThis as any).Python
  let pyRes: RawCounters | null = null
  let pyErr: any = null
  if (py && typeof py.run === "function") {
    try {
      const r = await py.run(PY_SAMPLE_CODE)
      if (r && typeof r.exitCode === "number" && r.exitCode !== 0) {
        const tail = String(r.output || "").trim().split(/\r?\n/).slice(-2).join(" / ").slice(0, 240)
        throw new Error(`Python 退出码 ${r.exitCode}：${tail}`)
      }
      const parsed = parseCounterOutput(r ? r.output : "")
      if (!parsed.ok) throw new Error(parsed.err || "getifaddrs 失败")
      pyRes = parsed
      if (Object.keys(parsed.ifaces || {}).length > 0) return parsed
    } catch (e: any) {
      pyErr = e
    }
  }
  const viaShell = await readViaShellNetstat(pyRes)
  if (viaShell) return viaShell
  if (pyRes && pyRes.ok) return pyRes
  if (pyErr) throw pyErr
  if (pyRes) throw new Error(pyRes.err || "getifaddrs 失败")
  throw new Error("此环境没有可用的采样方式（需要 Scripting 的 Python 或 Shell 运行时）")
}

/** 哪些网卡计入「整机流量」 */
export function classifyIface(name: string): "wifi" | "cellular" | "other" {
  if (/^pdp_ip\d+$/i.test(name)) return "cellular"
  if (/^(en\d+|wlan\d+|eth\d+|rmnet\d+)$/i.test(name)) return "wifi"
  return "other"
}

/** 根据偏好挑出要统计的网卡名 */
export function selectIfaces(ifaces: Record<string, [number, number]>, selection: string): string[] {
  const all = Object.keys(ifaces)
  switch (selection) {
    case "wifi":
      return all.filter((n) => classifyIface(n) === "wifi")
    case "cellular":
      return all.filter((n) => classifyIface(n) === "cellular")
    case "all":
      return all.filter((n) => !/^lo\d*$/i.test(n))
    case "auto":
    default:
      // 自动：实体网卡（en*/pdp_ip*/eth*/wlan*/rmnet*），排除 lo / utun / awdl / llw / anpi / ap / bridge
      return all.filter((n) => classifyIface(n) !== "other")
  }
}

/** 32 位计数器差值：处理 4GB 回绕；明显的「重置为 0」按 0 算（64 位计数不回绕） */
export function wrapDelta(prev: number, cur: number): number {
  if (!Number.isFinite(prev) || !Number.isFinite(cur)) return 0
  if (cur >= prev) return cur - prev
  if (prev > 4294967295 || cur > 4294967295) return 0
  const wrapped = cur + 4294967296 - prev
  return wrapped <= 134217728 ? wrapped : 0
}

export interface RateInputFrame {
  at: number
  ifaces: Record<string, [number, number]>
}

export interface RateResult {
  ready: boolean
  down: number
  up: number
  deltaDown: number
  deltaUp: number
  link: "wifi" | "cellular" | "other" | "none"
  active: string[]
  used: string[]
  selected: string[]
}

/**
 * 用前后两帧计数器算速率。
 * prev 为 null（第一帧）时只建立基线：ready=false，速率为 0。
 */
export function computeRates(
  prev: RateInputFrame | null,
  cur: RateInputFrame,
  selection: string,
  now: number
): RateResult {
  const selected = selectIfaces(cur.ifaces, selection)
  if (!prev) {
    return { ready: false, down: 0, up: 0, deltaDown: 0, deltaUp: 0, link: "none", active: [], used: selected, selected }
  }
  const dt = (now - prev.at) / 1000
  if (!(dt > 0)) {
    return { ready: false, down: 0, up: 0, deltaDown: 0, deltaUp: 0, link: "none", active: [], used: selected, selected }
  }
  // 间隔过长（App 被系统挂起过）：把这一帧当新基线，避免把 5 分钟平均值当成网速
  if (dt > 60) {
    return { ready: false, down: 0, up: 0, deltaDown: 0, deltaUp: 0, link: "none", active: [], used: selected, selected }
  }
  let rx = 0
  let tx = 0
  let wifiRx = 0, wifiTx = 0, cellRx = 0, cellTx = 0
  const active: string[] = []
  for (const name of selected) {
    const a = prev.ifaces[name]
    const b = cur.ifaces[name]
    if (!a || !b) continue
    const drx = wrapDelta(a[0], b[0])
    const dtx = wrapDelta(a[1], b[1])
    rx += drx
    tx += dtx
    if (drx + dtx > 0) active.push(name)
    const kind = classifyIface(name)
    if (kind === "wifi") { wifiRx += drx; wifiTx += dtx }
    else if (kind === "cellular") { cellRx += drx; cellTx += dtx }
  }
  let link: "wifi" | "cellular" | "other" | "none" = "none"
  const cellTotal = cellRx + cellTx
  const wifiTotal = wifiRx + wifiTx
  if (cellTotal > 0 || wifiTotal > 0) {
    if (cellTotal > wifiTotal) link = "cellular"
    else if (wifiTotal > 0) link = "wifi"
  }
  return {
    ready: true,
    down: rx / dt,
    up: tx / dt,
    deltaDown: rx,
    deltaUp: tx,
    link,
    active,
    used: selected,
    selected,
  }
}

/** 从 Device.networkInterfaces() 探测当前链路（作为没有流量时的兜底显示） */
export function linkFromDeviceIfaces(net: any): "wifi" | "cellular" | "none" {
  try {
    if (!net || typeof net !== "object") return "none"
    const hasAddr = (name: string): boolean => {
      const arr = net[name]
      if (!Array.isArray(arr)) return false
      return arr.some((a: any) => a && !a.isInternal && typeof a.address === "string" && a.address.length > 0)
    }
    if (hasAddr("en0")) return "wifi"
    for (const k of Object.keys(net)) {
      if (/^pdp_ip\d+$/.test(k) && hasAddr(k)) return "cellular"
    }
  } catch {}
  return "none"
}
