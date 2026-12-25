// Kiểm tra mọi file bài trong data/ rồi tạo lại data/index.js.
// Dùng:  node tools/build.mjs            kiểm tra và tạo mục lục
//        node tools/build.mjs --recent   chỉ xem chủ đề, tiêu đề và từ đã dùng 14 ngày gần nhất
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const goc = join(dirname(fileURLToPath(import.meta.url)), '..');
const CHU_DE = ['am-nhac', 'lich-su', 'khoa-hoc', 'cong-nghe', 'the-gioi', 'viet-nam', 'van-hoc'];
const MUC = ['A2', 'B1', 'B2'];
const MAU_TU = /\[([^\]]+)\]\(([^)]+)\)/g;
const loi = [], nhac = [];
const TU_NGAY = '2026-12-26'; // từ ngày này bài phải gắn chủ đề thi và đủ cụm từ
const NHOM = /\((collocation|phrasal verb|prepositional phrase|idiom|verb pattern)\)/;

// 30 chủ đề từ vựng hay ra thi
let deThi = [];
try {
  deThi = JSON.parse(readFileSync(join(goc, 'data', 'chu-de.js'), 'utf8').trim().replace(/^setTopics\(/, '').replace(/\);?$/, ''));
  if (deThi.length !== 30 || deThi.some((t, i) => t.n !== i + 1 || !t.en || !t.vi || !/^https:\/\//.test(t.bao?.url) || !(t.tu?.length >= 8))) loi.push('chu-de.js: phải đủ 30 chủ đề, mỗi chủ đề có báo gốc và ít nhất 8 từ');
} catch (e) { loi.push('chu-de.js: ' + e.message) }

// File bài là addDay({JSON}); đọc bằng JSON.parse, không chạy mã trong file
function doc(ten) {
  const s = readFileSync(join(goc, 'data', ten), 'utf8').replace(/^\uFEFF/, '').trim();
  const m = s.match(/^addDay\(([\s\S]*)\);?$/);
  if (!m) throw new Error('phải có dạng addDay({...});');
  return { d: JSON.parse(m[1]), v: createHash('sha1').update(s).digest('hex').slice(0, 8) };
}

const files = readdirSync(join(goc, 'data')).filter(f => /^\d{4}-\d\d-\d\d\.js$/.test(f)).sort().reverse();
const ngay = [];
for (const f of files) {
  try { ngay.push({ f, ...doc(f) }) } catch (e) { loi.push(`${f}: ${e.message}`) }
}

if (process.argv.includes('--recent')) {
  for (const { d } of ngay.slice(0, 14)) for (const x of d.items)
    console.log(`${d.date} | ${x.level} | ${x.cat} | chủ đề ${x.topic || '?'} | ${x.title}\n    từ: ${Object.values(x.vocab).map(v => v.word).join(', ')}`);
  const dem = deThi.map(t => { const b = ngay.filter(({ d }) => d.items.some(x => x.topic === t.n)); return { t, so: b.length, cuoi: b[0]?.d.date || '' } });
  dem.sort((a, b) => a.so - b.so || a.cuoi.localeCompare(b.cuoi) || a.t.n - b.t.n);
  console.log(`\nCHỦ ĐỀ THI: đã có bài cho ${dem.filter(x => x.so).length}/30. Ưu tiên từ trên xuống:`);
  for (const { t, so, cuoi } of dem) console.log(`  ${t.n}. ${t.en} (${t.vi}): ${so ? `${so} bài, gần nhất ${cuoi}` : 'chưa có bài'}`);
  process.exit(0);
}

const muc = [];
for (const { f, d, v } of ngay) {
  const bao = (id, t) => loi.push(`${f} [${id}] ${t}`);
  if (d.date + '.js' !== f) bao('ngày', 'date không khớp tên file');
  if (d.items?.length !== 3) bao('ngày', 'phải có đúng 3 bài');
  if (String(d.items?.map(x => x.level)) !== String(MUC)) bao('ngày', 'thứ tự mức phải là A2, B1, B2');
  if (new Set(d.items?.map(x => x.cat)).size !== d.items?.length) nhac.push(`${f}: có hai bài trùng chủ đề`);
  if (d.date >= TU_NGAY && new Set(d.items?.map(x => x.topic)).size !== 3) bao('ngày', 'ba bài phải thuộc ba chủ đề thi khác nhau');
  const items = [];
  (d.items || []).forEach((x, n) => {
    const id = `${d.date}-${n + 1}`, b = t => bao(id, t);
    if (x.id !== id) b(`id phải là ${id}`);
    if (!CHU_DE.includes(x.cat)) b(`chủ đề lạ: ${x.cat}`);
    for (const k of ['title', 'titleVi', 'img', 'alt']) if (!x[k]) b(`thiếu ${k}`);

    // Tranh
    if (x.img !== `images/${id}.svg`) b(`img phải là images/${id}.svg`);
    const p = join(goc, x.img || '');
    if (!existsSync(p)) b('chưa có file tranh');
    else {
      const s = readFileSync(p, 'utf8');
      if (!/<svg[^>]+viewBox="0 0 800 500"/.test(s)) b('tranh phải có viewBox="0 0 800 500"');
      if (!/<svg[^>]+xmlns="http:\/\/www\.w3\.org\/2000\/svg"/.test(s)) b('tranh thiếu xmlns');
      if (/<script|<image|<foreignObject|\son\w+=|href="(?!#)/i.test(s)) b('tranh không được chứa script, ảnh nhúng hay liên kết ngoài');
      if (s.length < 2500) b('tranh quá sơ sài');
    }

    // Thân bài và từ vựng
    const cau = x.body.flat(), dung = new Set();
    for (const c of cau) {
      if (!c.en || !c.vi) b('có câu thiếu en hoặc vi');
      for (const [, , k] of c.en.matchAll(MAU_TU)) { dung.add(k); if (!x.vocab[k]) b(`từ "${k}" chưa có giải thích`) }
      if (/\[[^\]]*\](?!\()/.test(c.en)) b(`đánh dấu từ bị hỏng: ${c.en.slice(0, 50)}`);
    }
    for (const [k, t] of Object.entries(x.vocab)) {
      if (!/^[\w-]+$/.test(k)) b(`khóa từ không hợp lệ: ${k}`);
      if (!dung.has(k)) b(`từ "${k}" không xuất hiện trong bài`);
      if (!['hard', 'key'].includes(t.kind)) b(`kind của "${k}" phải là hard hoặc key`);
      for (const m of ['word', 'pos', 'uk', 'us', 'vi', 'def', 'use', 'ex', 'exVi', 'fam']) if (!t[m]) b(`từ "${k}" thiếu ${m}`);
      for (const m of ['uk', 'us']) if (t[m] && !/^\/.+\/$/.test(t[m])) b(`phiên âm của "${k}" phải nằm giữa hai dấu /`);
    }
    if (Object.keys(x.vocab).length < 8) b('cần ít nhất 8 từ');
    if (x.topic !== undefined || d.date >= TU_NGAY) if (!deThi[x.topic - 1]) b('topic phải là số từ 1 đến 30 trong data/chu-de.js');
    if (d.date >= TU_NGAY) {
      const cum = Object.values(x.vocab).map(t => t.pos?.match(NHOM)?.[1]).filter(Boolean);
      if (Object.keys(x.vocab).length < 14) b(`mới có ${Object.keys(x.vocab).length} từ, cần 14 đến 16`);
      if (cum.length < 6 || new Set(cum).size < 3) b(`mới có ${cum.length} cụm từ thuộc ${new Set(cum).size} nhóm, cần ít nhất 6 cụm thuộc 3 nhóm`);
    }
    const words = cau.map(c => c.en.replace(MAU_TU, '$1')).join(' ').split(/\s+/).filter(t => /[\p{L}\d]/u.test(t)).length;
    if (words < 140 || words > 225) b(`dài ${words} từ, nên trong khoảng 150 đến 200`);

    // Bài tập
    if (x.quiz.length < 6) b('cần ít nhất 6 câu bài tập');
    const dem = [0, 0, 0, 0];
    x.quiz.forEach((q, i) => {
      if (!q.type || !q.q || !q.why) b(`câu ${i + 1} thiếu type, q hoặc why`);
      if (q.options?.length !== 4 || new Set(q.options).size !== 4) b(`câu ${i + 1} phải có 4 đáp án khác nhau`);
      if (![0, 1, 2, 3].includes(q.answer)) b(`câu ${i + 1} có answer sai`); else dem[q.answer]++;
    });
    if (Math.max(...dem) > x.quiz.length / 2) b('đáp án đúng dồn vào một chữ cái, hãy đảo lại');

    if (!x.sources?.length) b('thiếu nguồn');
    for (const s of x.sources || []) if (!/^https:\/\//.test(s.url)) b(`nguồn phải là https: ${s.url}`);
    items.push({ id, title: x.title, cat: x.cat, topic: x.topic, level: x.level, img: x.img, words, quiz: x.quiz.length });
  });
  muc.push({ date: d.date, v, items });
}

nhac.forEach(t => console.log('Lưu ý:', t));
if (loi.length) {
  console.error(`Có ${loi.length} lỗi, chưa cập nhật mục lục:`);
  loi.forEach(t => console.error(' -', t));
  process.exit(1);
}
writeFileSync(join(goc, 'data', 'index.js'), `setIndex(${JSON.stringify(muc)});\n`);
console.log(`Ổn. ${muc.length} ngày, ${muc.reduce((s, d) => s + d.items.length, 0)} bài. Mới nhất: ${muc[0]?.date}`);
muc[0]?.items.forEach(x => console.log(`  ${x.id} ${x.level} ${x.cat}: ${x.words} từ, ${x.quiz} câu`));
