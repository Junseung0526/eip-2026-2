// 추천 강의 채널의 RSS(키 불필요)에서 최근 정보처리기사 필기 영상을 모아 src/js/data/yt-new.js 를 만든다.
// 배포 워크플로가 매일 실행. 가져오기에 실패하면 기존 파일을 그대로 둔다.
import { writeFileSync } from 'node:fs';

const CH = {  // 채널 ID → 표시 이름
  UCtGmUJ92gdjC5GwzGYj7Tug: '흥달쌤',
  'UCPb3m8raQQATP-nlPwDRRXA': '시나공',
  UC4REETmYtlvqHunx2tl2Pmg: '해커스자격증',
  UCIimf8pEC9AP0N_9FGW_P_w: '이기적 영진닷컴',
};
const OUT = new URL('../js/data/yt-new.js', import.meta.url);
const unxml = s => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

export function parse(xml, ch) {
  return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, e]) => ({
    id: (e.match(/<yt:videoId>([^<]+)/) || [])[1],
    title: unxml((e.match(/<title>([^<]*)/) || [])[1] || '').trim(),
    date: ((e.match(/<published>([^<]+)/) || [])[1] || '').slice(0, 10),
    ch,
  })).filter(v => /^[\w-]{11}$/.test(v.id || '') && /정보처리기사|정처기/.test(v.title) && !/실기/.test(v.title));
}

// 자체 점검
const t = parse('<entry><yt:videoId>abcdefghijk</yt:videoId><title>정보처리기사 필기 &amp; 요약</title><published>2026-12-01T00:00:00+00:00</published></entry><entry><yt:videoId>bad</yt:videoId><title>정보처리기사</title></entry><entry><yt:videoId>abcdefghijz</yt:videoId><title>정보처리기사 실기</title></entry>', 'x');
console.assert(t.length === 1 && t[0].title === '정보처리기사 필기 & 요약' && t[0].date === '2026-12-01', 'parse 점검 실패');

if (process.argv[1] && process.argv[1].endsWith('yt-feed.mjs')) {
  const all = [];
  for (const [id, name] of Object.entries(CH)) {
    try {
      const r = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${id}`, { signal: AbortSignal.timeout(15000) });
      if (r.ok) all.push(...parse(await r.text(), name));
      else console.warn(name, r.status);
    } catch (e) { console.warn(name, e.message); }
  }
  if (!all.length) { console.warn('새 영상 없음 또는 가져오기 실패 — 기존 파일 유지'); process.exit(0); }
  const list = all.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 12).map(v => [v.id, v.title, v.ch, v.date]);
  writeFileSync(OUT, `/* 자동 생성: src/scripts/yt-feed.mjs (배포 때마다 갱신) */\nwindow.YT_NEW = ${JSON.stringify(list, null, 0)};\n`);
  console.log(`yt-new.js: ${list.length}개`);
}
