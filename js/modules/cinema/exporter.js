const download = document.querySelector('#cinema-download');
let url;
export function saveVideo(blob) {
  if (url) URL.revokeObjectURL(url);
  url = URL.createObjectURL(blob);
  const ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
  download.href = url;
  download.download = '冬夜来信-' + new Date().toISOString().replace(/[:.]/g, '-') + '.' + ext;
  download.textContent =
    '下载最近一次录制 · ' + ext.toUpperCase() + ' · ' + (blob.size / 1048576).toFixed(1) + ' MB';
  download.hidden = false;
  download.click();
}
