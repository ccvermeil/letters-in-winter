// 脚本加载在指定文档内进行，手势模型使用隔离的 iframe。
export function loadScript(doc, url) {
  return new Promise((resolve, reject) => {
    const el = doc.createElement('script');
    el.onload = () => {
      el.remove();
      resolve();
    };
    el.onerror = () => {
      el.remove();
      reject(new Error('加载失败 ' + url));
    };
    el.src = url;
    doc.head.append(el);
  });
}
export function timed(p, ms) {
  let timer;
  return Promise.race([
    p,
    new Promise((_, fail) => (timer = setTimeout(() => fail(Error('timeout')), ms)))
  ]).finally(() => clearTimeout(timer));
}

// 供应商拆包脚本通过临时窗口属性传递 Worker 源码。并发预览共用一次加载。
let portraitSource;
export function loadPortraitSource() {
  if (!portraitSource)
    portraitSource = (async () => {
      try {
        for (const part of [0, 1]) await loadScript(document, './assets/portrait/local' + part + '.js');
        if (!window.winterPortraitSource) throw Error('人像模型为空');
        return window.winterPortraitSource;
      } catch (error) {
        portraitSource = undefined;
        throw error;
      } finally {
        delete window.winterPortraitSource;
      }
    })();
  return portraitSource;
}
