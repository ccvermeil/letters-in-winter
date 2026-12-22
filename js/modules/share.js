import { dismissOutside } from './dialogs.js';
import { CONFIG, params } from '../config.js';
import { letterQR } from './qr.js';
function setupLetter({ root, dedication, signatureName, paper, onClose }) {
  const post = document.querySelector('#share-dialog'),
    fields = post.querySelector('form'),
    notice = document.querySelector('#share-status'),
    result = document.querySelector('#share-result');
  const host = location.hostname.toLowerCase().replace(/\.$/, '');
  const localPage = location.protocol === 'file:' || /(^|\.)localhost$|^127\.|^0\.0\.0\.0$|^\[::1\]$/.test(host);
  const privatePage = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)|\.local$/.test(host);
  if (localPage) fields.querySelector('.share-copy').textContent = '复制本机链接';
  const makeLink = () => {
    const u = new URL(location.href);
    u.search = '';
    u.hash = '';
    for (const [k, v] of new FormData(fields)) if (v.trim()) u.searchParams.set(k, v.trim());
    return u.href;
  };
  function freshLink() {
    qr.hidden = true;
    result.hidden = true;
    notice.textContent = localPage
      ? '本地地址仅供本机预览。上传网站后再复制分享链接。'
      : privatePage
        ? '仅限可访问此局域网的设备。姓名和祝福会显示在链接中。'
        : '收件人、落款和祝福会显示在链接中。';
  }
  document.getElementById('share-compose').onclick = () => {
    const input = fields.elements;
    input.namedItem('to').value = CONFIG.recipient === '你' ? '' : CONFIG.recipient;
    input.namedItem('from').value = CONFIG.sender === 'cc' ? '' : CONFIG.sender;
    dateInput.value = letterDate;
    soundInput.value = params.get('music') === 'off' ? 'off' : '';
    input.namedItem('wish').value = params.get('wish') || '';
    input.namedItem('theme').value = root.dataset.theme;
    freshLink();
    post.showModal();
  };
  fields.oninput = freshLink;
  post.addEventListener('keydown', (e) => e.stopPropagation());
  dismissOutside(post);
  post.onclose = onClose;
  document.getElementById('share-preview').onclick = () => window.open(makeLink(), '_blank', 'noopener,noreferrer');
  fields.querySelector('.share-copy').onclick = async () => {
    const link = makeLink();
    try {
      await navigator.clipboard.writeText(link);
      notice.textContent = localPage
        ? '已复制本机地址。上传后才能分享给朋友。'
        : privatePage
          ? '已复制局域网链接，仅限同一网络。'
          : '来信链接已复制。';
    } catch {
      result.hidden = false;
      result.value = link;
      result.select();
      notice.textContent = localPage ? '请手动复制本机预览地址。' : '请手动复制下方链接。';
    }
  };
  const recipient = CONFIG.recipient === '你' ? '' : CONFIG.recipient;
  if (recipient) {
    dedication.querySelector('em').textContent = '愿你所盼的，都在前方等你。';
    document.getElementById('snow-address').textContent = '致 ' + recipient;
    const line = dedication.querySelector('span');
    line.className =
      recipient.length > 10 || (/[^\x00-\x7F]/.test(recipient) && recipient.length > 6)
        ? 'tree-personal tree-extended'
        : 'tree-personal';
    line.textContent = 'For you, ' + recipient + '.';
  }
  const autograph = dedication.querySelector('small');
  autograph.textContent = CONFIG.sender;
  autograph.classList.toggle('note-named', signatureName.classList.contains('note-long-name'));
  dedication.setAttribute('aria-label', dedication.querySelector('span').textContent + ' · 返回雪夜');
  const greeting = params.get('wish')?.trim();
  if (greeting) document.querySelector('#note-wish').textContent = Array.from(greeting).slice(0, 60).join('');
  const dateInput = fields.elements.namedItem('date'),
    soundInput = fields.elements.namedItem('music');
  dateInput.value = params.get('date') || '';
  const letterDate = /^\d{4}-\d{2}-\d{2}$/.test(dateInput.value) ? dateInput.value : '';
  if (letterDate) {
    const stamp = new Date(letterDate + 'T00:00:00Z')
      .toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: '2-digit', year: 'numeric' })
      .toUpperCase();
    document.querySelector('header .story-small').textContent = stamp;
    const roman = ['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'];
    document.querySelector('#note-paper .note-cancel').textContent =
      letterDate.slice(-2) + ' ' + roman[Number(letterDate.slice(5,7)) - 1];
    const [month, day] = stamp.replace(',', '').split(' ');
    document.querySelector('textPath[href="#snow-seal"]').textContent =
      'WINTER POST  ·  ' + day + ' ' + month + '  ·  ';
    document.querySelector('#note-paper .story-folio').textContent =
      stamp + (letterDate.endsWith('-12-25') ? ' / NOËL' : '');
    document.querySelector('.snow-print .snow-back b').textContent = letterDate.slice(5).replace('-', ' · ');
  }
  const welcome = document.querySelector('#story-welcome');
  welcome.textContent = recipient ? 'Dear ' + recipient + ',' : 'You have a letter.';
  if (/[^\x00-\x7F]/.test(recipient) || recipient.length > 12) welcome.classList.add('story-east');
  const qr = document.querySelector('#share-code');
  document.querySelector('#share-qr').onclick = () => {
    if (localPage) {
      notice.textContent = '请在已上线的网页中生成可分享的二维码。';
      return;
    }
    const matrix = letterQR(makeLink());
    if (!matrix) {
      notice.textContent = '链接过长，请改用复制链接。';
      return;
    }
    const side = matrix.length + 8;
    qr.width = qr.height = side * 5;
    const ctx = qr.getContext('2d');
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, qr.width, qr.height);
    ctx.fillStyle = '#081522';
    matrix.forEach((row, y) =>
      row.forEach((v, x) => {
        if (v) ctx.fillRect((x + 4) * 5, (y + 4) * 5, 5, 5);
      })
    );
    qr.hidden = false;
    qr.scrollIntoView({ block: 'nearest' });
    notice.textContent = privatePage
      ? '请在同一局域网内扫码。链接中包含姓名和祝福。'
      : '扫码打开这封信。链接中包含姓名和祝福。';
  };
  if (greeting || CONFIG.recipient.length > 12 || CONFIG.sender.length > 12) paper.classList.add('note-variable');
  return post;
}

export { setupLetter };
