// 在 GitHub Actions 的伺服器上執行，不受瀏覽器 CORS 限制，可以直接呼叫 Yahoo Finance。
// 抓回來的資料存成 taiex-history.json，放進 repo 根目錄，網頁之後只讀自己 repo 裡的這個檔案。
const fs = require('fs');

async function main() {
  const url = 'https://query1.finance.yahoo.com/v8/finance/chart/%5ETWII?range=5y&interval=1d';
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' }
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const json = await res.json();
  const result = json && json.chart && json.chart.result && json.chart.result[0];
  if (!result) throw new Error('回傳格式異常');

  const ts = result.timestamp || [];
  const q = (result.indicators && result.indicators.quote && result.indicators.quote[0]) || {};
  const gmtoffset = result.meta ? result.meta.gmtoffset : 0;

  const byDate = {};
  ts.forEach((t, i) => {
    const close = q.close ? q.close[i] : null;
    if (close === null || close === undefined) return;
    const shifted = new Date((t + (gmtoffset || 0)) * 1000);
    const y = shifted.getUTCFullYear();
    const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
    const d = String(shifted.getUTCDate()).padStart(2, '0');
    const dateStr = `${y}-${m}-${d}`;
    byDate[dateStr] = {
      open: q.open ? q.open[i] : null,
      high: q.high ? q.high[i] : null,
      low: q.low ? q.low[i] : null,
      close: close,
      volume: q.volume ? q.volume[i] : null
    };
  });

  const out = { updatedAt: new Date().toISOString(), byDate };
  fs.writeFileSync('taiex-history.json', JSON.stringify(out));
  console.log('寫入完成，共', Object.keys(byDate).length, '個交易日');
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
