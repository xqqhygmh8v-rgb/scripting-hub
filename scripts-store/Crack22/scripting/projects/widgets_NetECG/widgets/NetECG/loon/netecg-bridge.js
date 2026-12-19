// NetECG · Loon 桥接脚本（cron "*/15 * * * * *" / network-changed）
//
// 作用：每 15 秒把 Loon 的「运行模式 / 策略组 / 选中节点」上报给 Scripting 的 NetECG 本地桥接，
// 并把 NetECG 页面当前测得的上下行速度带回来；当速度超过阈值时发一条通知。
//
// 「跟着我的选择去变化」：
//   · NetECG 页面里可自由选择要显示哪个策略组（如 全球策略 / 节点选择 / 油管视频），
//     选择会写进 POST 的响应 watchGroup；脚本保存后立即按该组补报一次，之后每轮都带 focusGroup/focusSelected。
//   · 其余策略组照常全部上报，切换 Loon 里的节点后 15 秒内同步。
//
// 依赖：Scripting 的 NetECG 主页面正在运行（本地桥接 127.0.0.1:port 在线）。
// 参数（$argument 支持对象 / "port=18960&threshold=0&script_name=NetECG" 字符串 / JSON 字符串）：
//   port        桥接端口，默认 18960
//   threshold   高速提醒阈值（KB/s，上下行合计），0 = 不提醒
//   script_name Scripting 里 NetECG 脚本的名字（通知点击跳转用），默认 "NetECG"
//   group       可选：默认显示的策略组名（页面里选了组就以页面为准）

(function () {
  function parseArgs(raw) {
    if (raw && typeof raw === "object") return raw;
    var out = {};
    if (typeof raw !== "string") return out;
    var s = raw.trim();
    if (!s) return out;
    if (s.charAt(0) === "{") {
      try {
        var obj = JSON.parse(s);
        if (obj && typeof obj === "object") return obj;
      } catch (e) {}
    }
    var parts = s.split(/[&;,\n]/);
    for (var i = 0; i < parts.length; i++) {
      var kv = parts[i];
      var p = kv.indexOf("=");
      if (p <= 0) continue;
      var k = kv.slice(0, p).trim();
      var v = kv.slice(p + 1).trim();
      if (v.length >= 2 && ((v.charAt(0) === '"' && v.charAt(v.length - 1) === '"') || (v.charAt(0) === "'" && v.charAt(v.length - 1) === "'"))) {
        v = v.slice(1, -1);
      }
      out[k] = v;
    }
    return out;
  }
  // 未替换的 {port} 这类占位符按「没填」处理
  function clean(v) {
    var s = (v === undefined || v === null) ? "" : String(v).trim();
    if (!s || (s.charAt(0) === "{" && s.charAt(s.length - 1) === "}")) return "";
    return s;
  }

  var arg = parseArgs(typeof $argument !== "undefined" ? $argument : null);
  var port = parseInt(clean(arg.port), 10);
  if (!(port >= 1024 && port <= 65535)) port = 18960;
  var threshold = parseFloat(clean(arg.threshold));
  if (!(threshold > 0)) threshold = 0;
  var scriptName = clean(arg.script_name) || "NetECG";
  var argGroup = clean(arg.group);
  var base = "http://127.0.0.1:" + port;
  var url = base + "/netecg/loon";

  var doneOnce = false;
  function done() {
    if (doneOnce) return;
    doneOnce = true;
    try { $done(); } catch (e) {}
  }

  function pad2(n) { return n < 10 ? "0" + n : "" + n; }
  function trim(x, d) {
    var s = Number(x).toFixed(d);
    if (s.indexOf(".") >= 0) s = s.replace(/\.?0+$/, "");
    return s;
  }
  function fmtSpeed(v) {
    v = Number(v) || 0;
    if (v < 1024) return Math.round(v) + " B/s";
    if (v < 1048576) return trim(v / 1024, v / 1024 < 10 ? 1 : 0) + " KB/s";
    if (v < 1073741824) return trim(v / 1048576, v / 1048576 < 10 ? 2 : 1) + " MB/s";
    return trim(v / 1073741824, 2) + " GB/s";
  }
  function fmtBytes(v) {
    v = Number(v) || 0;
    if (v < 1024) return Math.round(v) + " B";
    if (v < 1048576) return trim(v / 1024, v / 1024 < 10 ? 1 : 0) + " KB";
    if (v < 1073741824) return trim(v / 1048576, v / 1048576 < 10 ? 2 : 1) + " MB";
    return trim(v / 1073741824, 2) + " GB";
  }
  function modeText(rm) {
    if (rm === 0) return "全局直连";
    if (rm === 1) return "分流";
    if (rm === 2) return "全局代理";
    return "";
  }

  function getSelected(name) {
    try {
      if (typeof $config !== "undefined" && $config && typeof $config.getSelectedPolicy === "function") {
        var v = $config.getSelectedPolicy(String(name));
        return (v === undefined || v === null) ? "" : String(v);
      }
    } catch (e) {}
    return "";
  }

  // 从 getConfig() 里尽量挖出策略组名：兼容数组（字符串 / 对象）、映射对象、常见别名字段
  function collectGroupNames(cfg) {
    var names = [], seen = {};
    function add(v) {
      var s = (v === undefined || v === null) ? "" : String(v).trim();
      if (!s || s.length > 80 || seen[s]) return;
      seen[s] = 1;
      names.push(s);
    }
    function fromList(x) {
      if (!x) return;
      if (Object.prototype.toString.call(x) === "[object Array]") {
        for (var i = 0; i < x.length && names.length < 80; i++) {
          var it = x[i];
          if (typeof it === "string" || typeof it === "number") add(it);
          else if (it && typeof it === "object") {
            add(it.name);
            add(it.group);
            add(it.policy);
            add(it.group_name);
            add(it.groupName);
            add(it.title);
            add(it.policyName);
          }
        }
      } else if (typeof x === "object") {
        if (typeof x.name === "string") add(x.name);
        else {
          for (var k in x) {
            if (Object.prototype.hasOwnProperty.call(x, k)) {
              add(k);
              if (names.length >= 80) break;
            }
          }
        }
      }
    }
    var keys = ["all_policy_groups", "policy_groups", "policyGroups", "policyGroupNames", "groups", "all_policies", "policy_group_names", "policy_list"];
    for (var i = 0; i < keys.length; i++) fromList(cfg[keys[i]]);
    return names;
  }

  function readWatch() {
    try {
      var v = $persistentStore.read("netecg_watch_group");
      return (v === undefined || v === null) ? "" : String(v).trim();
    } catch (e) {
      return "";
    }
  }
  function writeWatch(v) {
    try { $persistentStore.write(String(v || ""), "netecg_watch_group"); } catch (e) {}
  }

  function buildPayload(focusGroup) {
    var payload = {
      loon: true,
      at: Date.now(),
      version: (typeof $loon === "string" ? $loon : "")
    };
    try {
      var cfgRaw = "";
      if (typeof $config !== "undefined" && $config && typeof $config.getConfig === "function") {
        cfgRaw = $config.getConfig() || "";
      }
      var cfg = {};
      if (cfgRaw) {
        try { cfg = JSON.parse(cfgRaw) || {}; } catch (eCfg) { cfg = {}; }
      }
      if (typeof cfg.running_model === "number") payload.runningModel = cfg.running_model;
      if (cfg.final !== undefined && cfg.final !== null && cfg.final !== "") payload.finalPolicy = String(cfg.final).slice(0, 100);
      if (typeof cfg.global_proxy === "boolean") payload.globalProxy = cfg.global_proxy;

      var names = collectGroupNames(cfg);
      var groups = [];
      var seen = {};
      for (var i = 0; i < names.length && groups.length < 60; i++) {
        var nm = names[i];
        if (!nm || seen[nm]) continue;
        seen[nm] = 1;
        groups.push({ name: nm, selected: getSelected(nm) });
      }
      var fg = focusGroup ? String(focusGroup).trim() : "";
      if (fg) {
        var fs = getSelected(fg);
        payload.focusGroup = fg;
        payload.focusSelected = fs;
        if (!seen[fg]) groups.push({ name: fg, selected: fs });
      }
      if (groups.length > 0) payload.groups = groups;

      // 诊断信息（页面「调试信息」里可见）
      var ks = [];
      try {
        for (var k in cfg) if (Object.prototype.hasOwnProperty.call(cfg, k)) ks.push(k);
      } catch (eK) {}
      var rawGroups = "";
      try {
        var rg = (cfg.all_policy_groups !== undefined) ? cfg.all_policy_groups
          : (cfg.policy_groups !== undefined) ? cfg.policy_groups
          : (cfg.policyGroups !== undefined) ? cfg.policyGroups
          : (cfg.groups !== undefined) ? cfg.groups : undefined;
        if (rg !== undefined) rawGroups = JSON.stringify(rg) || "";
      } catch (eR) {}
      payload.debug = {
        keys: ks.slice(0, 40),
        groupsRaw: rawGroups ? rawGroups.slice(0, 480) : "",
        final: (cfg.final === undefined || cfg.final === null) ? "" : String(cfg.final).slice(0, 100)
      };
    } catch (e) {}
    return payload;
  }

  function notifyIfFast(payload, data) {
    if (!(threshold > 0)) return;
    try {
      var res = JSON.parse(data || "{}");
      var sp = (res && res.speed) ? res.speed : res;
      var down = sp && sp.down ? Number(sp.down) : 0;
      var up = sp && sp.up ? Number(sp.up) : 0;
      if (!(down >= 0)) down = 0;
      if (!(up >= 0)) up = 0;
      var totalKB = (down + up) / 1024;
      if (totalKB < threshold) return;
      var last = 0;
      try { last = parseInt($persistentStore.read("netecg_last_notify") || "0", 10) || 0; } catch (eR) {}
      var nowMs = Date.now();
      if (nowMs - last <= 30000) return;
      try { $persistentStore.write(String(nowMs), "netecg_last_notify"); } catch (eW) {}
      var mt = modeText(payload && payload.runningModel);
      var focus = payload && payload.focusGroup ? String(payload.focusGroup) : "";
      var picked = payload && payload.focusSelected ? String(payload.focusSelected) : "";
      var title = "NetECG · 网速超过 " + trim(threshold, 0) + " KB/s";
      var sub = "↓ " + fmtSpeed(down) + "   ↑ " + fmtSpeed(up);
      var body = "累计 " + fmtBytes((sp.totalDown || 0) + (sp.totalUp || 0)) +
        (mt ? " · Loon " + mt : "") +
        (picked ? " · " + (focus ? focus + "：" : "") + picked : "") +
        " · " + pad2(new Date(nowMs).getHours()) + ":" + pad2(new Date(nowMs).getMinutes());
      try {
        $notification.post(title, sub, body, {
          openUrl: "scripting://run_single/" + encodeURIComponent(scriptName)
        });
      } catch (eN) {}
    } catch (e) {}
  }

  function postJson(payload, cb) {
    try {
      $httpClient.post({
        url: url,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        timeout: 2000
      }, cb);
    } catch (e) {
      cb("throw", null, null);
    }
  }

  function finish(payload, error, data) {
    if (!error) notifyIfFast(payload, data);
    done();
  }

  var stored = readWatch();
  if (!stored && argGroup) stored = argGroup;
  var payload1 = buildPayload(stored);
  postJson(payload1, function (error, response, data) {
    if (error) {
      // Scripting 的 NetECG 页面没打开 / 桥接没启动：静默失败（不打扰用户）
      finish(payload1, error, null);
      return;
    }
    var next = stored;
    try {
      var res = JSON.parse(data || "{}");
      if (res && typeof res.watchGroup === "string") next = res.watchGroup.trim();
    } catch (e) {}
    if (next !== stored) {
      // 用户在 NetECG 里换了要显示的策略组：保存并立即按新组补报一次
      stored = next;
      writeWatch(stored);
      var payload2 = buildPayload(stored);
      postJson(payload2, function (err2, r2, d2) {
        finish(payload2, err2, d2);
      });
    } else {
      finish(payload1, null, data);
    }
  });
})();
