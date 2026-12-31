// Browser UI, bundled into web-ui.ts by tools/build.py. No remote scripts execute.
const pendingRequests = new Map();
let requestSequence = 0;
window.__mangeReply = (id, reply) => {
  const pending = pendingRequests.get(id);
  if (!pending) return;
  pendingRequests.delete(id); clearTimeout(pending.timer);
  if (!reply || typeof reply !== 'object') return pending.reject(Error('脚本回调格式异常'));
  if (reply.error) return pending.reject(Error(reply.error));
  if (!Object.prototype.hasOwnProperty.call(reply, 'value')) return pending.reject(Error('脚本回调缺少结果'));
  pending.resolve(reply.value);
};
const bridge = (op, extra = {}) => new Promise((resolve, reject) => {
  const id = 'mange-' + (++requestSequence);
  const fail = error => {
    const pending = pendingRequests.get(id); if (!pending) return;
    clearTimeout(pending.timer); pendingRequests.delete(id); reject(error);
  };
  const timer = setTimeout(() => fail(Error('请求超时（'+op+'），原生脚本尚未返回处理结果')), 25000);
  pendingRequests.set(id, {resolve, reject, timer});
  try {
    // Delivery acknowledgement is not the operation result. Only __mangeReply resolves this request.
    const delivery = window.webkit.messageHandlers.mange.postMessage({id, op, ...extra});
    if (delivery && typeof delivery.catch === 'function') delivery.catch(fail);
  } catch (error) { fail(error); }
});
