'use strict';
{
/* ---------- Tiện ích ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icon = n => `<svg aria-hidden="true"><use href="#i-${n}"/></svg>`;
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('tam-' + k)) ?? d } catch { return d } },
  set(k, v) { try { localStorage.setItem('tam-' + k, JSON.stringify(v)); return true } catch { return false } }
};
const trang = $('#trang'), bang = $('#bang-tu');
const TEN = 'Thu Trang';

const CHU_DE = {
  'am-nhac': ['Âm nhạc', 'pink'], 'lich-su': ['Lịch sử', 'orange'], 'khoa-hoc': ['Khoa học', 'blue'],
  'cong-nghe': ['Công nghệ', 'cyan'], 'the-gioi': ['Thế giới', 'mint'], 'viet-nam': ['Việt Nam', 'yellow'], 'van-hoc': ['Văn học', 'lilac']
};
const chuDe = c => CHU_DE[c] || ['Tin tức', 'mint'];
const mau = c => `--mau:var(--${chuDe(c)[1]})`;

const ngayMay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const ngayViet = s => {
  const [y, m, d] = s.split('-').map(Number);
  return `${['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'][new Date(y, m - 1, d).getDay()]}, ${d}/${m}/${y}`;
};
let henBao;
function bao(t) {
  const b = $('#bao');
  b.textContent = t; b.classList.add('hien');
  clearTimeout(henBao); henBao = setTimeout(() => b.classList.remove('hien'), 2600);
}

/* ---------- Nạp dữ liệu (thẻ script để mở được cả khi bấm đúp file) ---------- */
const NGAY = {};
let MUC_LUC = [];
window.addDay = d => { NGAY[d.date] = d };
window.setIndex = a => { MUC_LUC = a };
const nap = src => new Promise((ok, loi) => {
  const s = document.createElement('script');
  s.src = src; s.onload = ok; s.onerror = () => loi(new Error('Không tải được ' + src));
  document.head.append(s);
});
const napNgay = async d => NGAY[d] || (await nap(`data/${d}.js?v=${MUC_LUC.find(x => x.date === d)?.v || 1}`), NGAY[d]);

/* ---------- Giọng đọc ---------- */
const coGiong = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
let giong = store.get('giong', 'en-US'), tocDo = store.get('tocdo', 0.85), luot = 0;
if (coGiong) speechSynthesis.getVoices();
function chonGiong() {
  const en = speechSynthesis.getVoices().filter(x => /^en\b/i.test(x.lang.replace('_', '-')));
  const dung = en.filter(x => x.lang.replace('_', '-').startsWith(giong));
  const v = dung.length ? dung : en; // máy thiếu giọng đã chọn thì dùng giọng tiếng Anh khác
  return v.find(x => /natural|neural|premium|enhanced/i.test(x.name)) || v.find(x => /google|samantha|daniel|aria|jenny|sonia/i.test(x.name)) || v[0];
}
function doc(text, xong) {
  if (!coGiong) return bao('Trình duyệt này không có giọng đọc. Hãy mở trang bằng Chrome hoặc Safari.');
  const id = ++luot;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text), v = chonGiong();
  u.lang = giong; if (v) u.voice = v; u.rate = tocDo;
  // cancel() cũng gọi onend của câu cũ, nên chỉ nhận tín hiệu của lượt hiện tại
  // Một số trình duyệt nhúng (Zalo, Messenger) báo xong ngay mà không phát tiếng
  const luc = performance.now();
  let daDoc = false;
  const hong = () => { dungNghe(); $$('.cau.dang').forEach(c => c.classList.remove('dang')); bao('Trình duyệt này chưa phát được giọng đọc. Chủ nhân hãy mở trang bằng Chrome hoặc Safari nhé.') };
  u.onstart = () => { daDoc = true };
  u.onend = () => { if (id !== luot) return; if (!daDoc && performance.now() - luc < 200) hong(); else xong?.() };
  u.onerror = e => {
    if (id !== luot || e.error === 'interrupted' || e.error === 'canceled') return;
    hong();
  };
  speechSynthesis.speak(u);
}
const im = () => { luot++; if (coGiong) speechSynthesis.cancel() };

const may = { cau: [], i: 0, chay: false };
function veMay() {
  const n = $('#nghe-nut'); if (!n) return;
  n.innerHTML = icon(may.chay ? 'dung' : 'phat');
  n.setAttribute('aria-label', may.chay ? 'Tạm dừng' : 'Nghe cả bài');
  $('#nghe-tt').textContent = may.chay || may.i ? `Câu ${may.i + 1}/${may.cau.length}` : 'Nghe cả bài';
  $$('.cau').forEach((c, i) => c.classList.toggle('dang', may.chay && i === may.i));
}
function ngheTiep() {
  veMay();
  $$('.cau')[may.i]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  doc(may.cau[may.i], () => {
    if (may.i + 1 < may.cau.length) { may.i++; ngheTiep() } else { may.i = 0; may.chay = false; veMay() }
  });
}
function dungNghe() { may.chay = false; im(); veMay() }

/* ---------- Sổ từ ---------- */
let SO = store.get('so', {});
let XONG = store.get('xong', {});
const NGAY_MS = 864e5, CACH = [0, 1, 3, 7, 14, 30];
const khoa = v => v.word.toLowerCase();
let HOC = store.get('hoc', null) || Object.fromEntries(Object.values(XONG).map(x => [ngayMay(new Date(x.at)), 1]));
const ghiHoc = () => { HOC[ngayMay()] = 1; store.set('hoc', HOC) };
function chuoiNgay() {
  const d = new Date(); let n = 0;
  if (!HOC[ngayMay(d)]) d.setDate(d.getDate() - 1); // hôm nay chưa học thì chuỗi vẫn tính tới hôm qua
  while (HOC[ngayMay(d)]) { n++; d.setDate(d.getDate() - 1) }
  return n;
}
const canOn = () => Object.values(SO).filter(v => v.due <= Date.now());
function luuSo() {
  if (!store.set('so', SO)) bao('Trình duyệt không cho lưu. Hãy tắt chế độ ẩn danh rồi thử lại.');
  veSoLuong();
}
function veSoLuong() {
  const n = Object.keys(SO).length, b = $('#so-luong');
  b.hidden = !n; b.textContent = n;
}
const themTu = v => { SO[khoa(v)] ??= { ...v, box: 0, due: Date.now(), at: Date.now() } };

/* ---------- Bảng giải thích từ ---------- */
let tuDangMo = null, tuEl = null;
function moTu(el, v) {
  dongTu(false);
  tuEl = el; tuDangMo = v; el.classList.add('mo');
  const am = v.uk === v.us ? `<span class="ipa">${esc(v.us)}</span>`
    : `Anh <span class="ipa">${esc(v.uk)}</span><br>Mỹ <span class="ipa">${esc(v.us)}</span>`;
  const hang = (t, n) => n ? `<tr><th scope="row">${t}</th><td>${n}</td></tr>` : '';
  bang.innerHTML = `<header><h2 lang="en">${esc(v.word)}</h2>
      <button class="tron" type="button" data-doc="${esc(v.word)}" aria-label="Nghe từ này">${icon('loa')}</button>
      <button class="tron" type="button" data-dong aria-label="Đóng">${icon('dong')}</button></header>
    <table>${hang('Nghĩa', `<span class="nghia">${esc(v.vi)}</span>`)}
      ${hang('Loại từ', esc(v.pos))}${hang('Phát âm', am)}
      ${hang('Định nghĩa', `<span lang="en">${esc(v.def)}</span>`)}
      ${hang('Cách dùng', esc(v.use))}
      ${hang('Ví dụ', `<span lang="en">${esc(v.ex)}</span><em>${esc(v.exVi)}</em>`)}
      ${hang('Liên quan', esc(v.fam))}</table>
    <div class="chan"><button class="nut" type="button" id="luu-tu"></button></div>`;
  veNutLuu();
  bang.hidden = false; bang.scrollTop = 0;
  if (innerWidth > 640) {
    // Đặt ở phía còn nhiều chỗ hơn và giới hạn chiều cao, để không che mất từ vừa bấm
    bang.style.maxHeight = 'none';
    const r = el.getClientRects()[0], w = bang.offsetWidth, cao = bang.offsetHeight;
    const cho = innerHeight - r.bottom - 26, choTren = r.top - 26, xuong = cho >= cao || cho >= choTren;
    const h = Math.min(cao, Math.max(220, xuong ? cho : choTren)), y = xuong ? r.bottom + 10 : r.top - h - 14;
    bang.style.maxHeight = h + 'px';
    bang.style.left = Math.max(12, Math.min(r.left, document.documentElement.clientWidth - w - 14)) + 'px';
    bang.style.top = y + scrollY + 'px';
  }
  else {
    // Điện thoại: bảng nằm sát đáy, cuộn để từ vừa bấm vẫn hiện phía trên bảng
    const r = el.getBoundingClientRect(), tren = ($('.nghe')?.offsetHeight || 0) + 16;
    if (r.bottom > innerHeight - bang.offsetHeight - 12 || r.top < tren) scrollBy({ top: r.top - tren - 30, behavior: 'smooth' });
  }
  bang.focus({ preventScroll: true });
}
function veNutLuu() {
  const b = $('#luu-tu'), co = SO[khoa(tuDangMo)];
  b.className = 'nut ' + (co ? '' : 'chinh');
  b.innerHTML = icon(co ? 'dung-roi' : 'sao') + (co ? 'Đã lưu, bấm để bỏ' : 'Lưu vào sổ từ');
}
function dongTu(traFocus = true) {
  if (bang.hidden) return;
  bang.hidden = true; tuEl?.classList.remove('mo');
  if (traFocus && tuEl?.isConnected) tuEl.focus({ preventScroll: true });
}

/* ---------- Trang chủ, bài cũ ---------- */
const nhan = x => `<div class="nhan"><span class="chude">${chuDe(x.cat)[0]}</span><span>Mức ${esc(x.level)}</span>${XONG[x.id] ? `<span class="xong">Đúng ${XONG[x.id].s}/${XONG[x.id].t}</span>` : ''}</div>`;
const the = x => `<a class="the" href="#bai-${esc(x.id)}" style="${mau(x.cat)}"><img src="${esc(x.img)}" alt="" width="800" height="500">
  <div>${nhan(x)}<h3 lang="en">${esc(x.title)}</h3><p class="cuoi">${x.words} từ, ${x.quiz} câu bài tập</p></div></a>`;
const dong = d => `<h2 class="moc">${ngayViet(d.date)}</h2><ul class="dong">${d.items.map(x => `<li><a href="#bai-${esc(x.id)}" style="${mau(x.cat)}"><img src="${esc(x.img)}" alt="" loading="lazy" width="112" height="70"><div><h3 lang="en">${esc(x.title)}</h3>${nhan(x)}</div></a></li>`).join('')}</ul>`;

/* ---------- Lời chào và chú vẹt ---------- */
function loiChao() {
  const h = new Date().getHours();
  return h < 5 || h >= 23 ? `Khuya rồi, chủ\u00a0nhân ${TEN} ơi!` : `Chào buổi ${h < 11 ? 'sáng' : h < 14 ? 'trưa' : h < 18 ? 'chiều' : 'tối'}, chủ\u00a0nhân ${TEN}!`;
}
const LOI_VET = [
  'Có chuyện này hay lắm, chủ nhân lại đây Vẹt kể!',
  'Vẹt hóng được ba tin nóng cho chủ nhân đây, toàn tiếng Anh thôi ạ.',
  'Hóng hớt cũng phải có kiến thức. Mời chủ nhân đọc!',
  'Chủ nhân đọc to lên nhé, Vẹt nhại theo!',
  'Gặp từ lạ, chủ nhân cứ bấm vào, đừng đoán bừa ạ.',
  'Chủ nhân thử nghe một lượt trước rồi hãy đọc xem sao.',
  'Sai cũng không sao. Chủ nhân đọc phần giải thích là nhớ lâu hơn đó.',
  'Hôm nay chủ nhân muốn bắt đầu bằng bài nào ạ?',
  'Chủ nhân tự dịch trong đầu trước, rồi mới bấm nút Dịch nhé.',
  'Chủ nhân lưu từ mới vào sổ, mai Vẹt nhắc ôn lại cho.'
];
let soLoi = Math.floor(Date.now() / 864e5) % LOI_VET.length;
function loiVet(xong, tongBai) {
  const h = new Date().getHours(), c = chuoiNgay();
  if (xong === tongBai) return `Xong cả ${tongBai} bài! Chủ nhân giỏi quá, Vẹt phục sát đất.`;
  if (h < 5 || h >= 23) return 'Chủ nhân đọc một bài ngắn thôi rồi đi ngủ sớm nhé.';
  if (xong) return `Còn ${tongBai - xong} bài nữa thôi, chủ nhân cố lên!`;
  if (c >= 2) return `${c} ngày liền rồi đó! Chủ nhân giữ vững nha.`;
  return LOI_VET[soLoi];
}
function veGoc() {
  const x = Object.values(XONG), so = Object.values(SO), t = x.reduce((a, b) => a + b.t, 0);
  if (!x.length && !so.length) return '';
  const o = [['ngày học liên tiếp', chuoiNgay(), 'yellow'], ['bài đã làm xong', x.length, 'blue'], ['từ trong sổ', so.length, 'mint'],
    ['câu trả lời đúng', t ? Math.round(x.reduce((a, b) => a + b.s, 0) / t * 100) + '<small>%</small>' : 0, 'pink']];
  return `<section class="goc"><div class="wrap"><h2>Góc của ${TEN}</h2><dl>${o.map(([n, v, m]) => `<div style="--o:var(--${m})"><dt>${n}</dt><dd>${v}</dd></div>`).join('')}</dl></div></section>`;
}

function veNha() {
  const d = MUC_LUC[0], xong = d.items.filter(x => XONG[x.id]).length, on = canOn().length, homNay = d.date === ngayMay();
  const cu = MUC_LUC.slice(1, 4);
  trang.innerHTML = `<section class="hero"><div class="wrap"><div>
      <p class="ngay">${homNay ? '' : 'Bài mới nhất: '}${ngayViet(d.date)}</p>
      <h1>${loiChao()}</h1>
      <p>${homNay ? `${d.items.length} bản tin hôm nay đang đợi chủ nhân.` : 'Bài hôm nay chưa lên, chủ nhân học bài mới nhất này trước nhé.'} Đọc tin, bấm từ được tô màu để xem nghĩa, nghe đọc lại rồi làm bài tập ôn thi.</p>
      <div class="tiendo">${d.items.map((_, i) => `<i class="${i < xong ? 'xong' : ''}"></i>`).join('')}<span>${xong === d.items.length ? `Đã xong cả ${d.items.length} bài` : `Đã xong ${xong}/${d.items.length} bài`}</span></div>
    </div><div class="vet"><p class="loi" id="loi" aria-live="polite">${loiVet(xong, d.items.length)}</p><button type="button" id="vet" aria-label="Xem Vẹt nói câu khác"><img src="images/vet.svg" alt="Chú vẹt đeo tai nghe đang đọc báo" width="330" height="330"></button></div></div></section>
    <section class="wrap khu"><div class="the-luoi">${d.items.map(the).join('')}</div></section>
    ${veGoc()}
    ${on ? `<section class="nhac"><div class="wrap"><div><h2>${on} từ đang chờ ôn</h2><p>Ôn bằng thẻ lật, mỗi từ chỉ vài giây.</p></div><a class="nut" href="#on-tap">Ôn ngay</a></div></section>` : ''}
    ${cu.length ? `<section class="wrap khu"><h2>Những ngày trước</h2>${cu.map(dong).join('')}<a class="nut" href="#kho">Xem tất cả bài cũ</a></section>` : ''}`;
}
function veKho() {
  trang.innerHTML = `<section class="wrap khu"><div class="dau"><h1>Tất cả bài đã đăng</h1></div>${MUC_LUC.map(dong).join('')}</section>`;
}

/* ---------- Bài đọc ---------- */
const MAU_TU = /\[([^\]]+)\]\(([\w-]+)\)/g;
const sach = s => s.replace(MAU_TU, '$1');
let BAI = null;

async function veBai(id) {
  const date = id.slice(0, 10);
  const b = (await napNgay(date))?.items.find(x => x.id === id);
  if (!b) throw new Error('Không có bài này');
  BAI = b;
  const giau = s => esc(s).replace(MAU_TU, (_, t, k) => `<span class="tu ${b.vocab[k].kind}" role="button" tabindex="0" data-tu="${k}">${t}</span>`);
  const cau = b.body.flat();
  Object.assign(may, { cau: cau.map(c => sach(c.en)), i: 0, chay: false });
  let n = 0;
  trang.innerHTML = `<article style="${mau(b.cat)}">
    <div class="wrap"><a class="lui" href="#home">${icon('lui')}Về trang chủ</a>
      <div class="dau-bai"><div>${nhan(b)}<h1 lang="en">${esc(b.title)}</h1>
        <p class="vi-td" id="vi-td" hidden>${esc(b.titleVi)}</p><button class="link" type="button" id="dich-td" aria-expanded="false" aria-controls="vi-td">Dịch tiêu đề</button></div>
        <div class="anh"><img src="${esc(b.img)}" alt="${esc(b.alt)}" width="800" height="500"></div></div></div>
    <div class="nghe"><div class="wrap">
      <button class="tron to" type="button" id="nghe-nut"></button>
      <button class="tron" type="button" id="nghe-dau" aria-label="Nghe lại từ đầu">${icon('dau')}</button>
      <span class="thongtin" id="nghe-tt"></span>
      <div class="chon" role="group" aria-label="Tốc độ đọc">${[[.65, 'Chậm'], [.85, 'Vừa'], [1, 'Thật']].map(([v, t]) => `<button type="button" data-tocdo="${v}">${t}</button>`).join('')}</div>
      <div class="chon" role="group" aria-label="Giọng đọc">${[['en-US', 'Mỹ'], ['en-GB', 'Anh']].map(([v, t]) => `<button type="button" data-giong="${v}">${t}</button>`).join('')}</div>
    </div></div>
    <div class="wrap hai"><div>
      <div class="cong-cu"><div class="chu-thich"><span><b class="hard">Vàng</b> từ khó</span><span><b class="key">Xanh</b> từ hay gặp trong đề</span></div>
        <button class="link" type="button" id="dich-het" aria-pressed="false">Hiện cả bản dịch</button></div>
      ${b.body.map(p => `<div class="doan">${p.map(c => { const i = n++; return `<div class="cau" data-i="${i}">
        <p class="en" lang="en">${giau(c.en)}<span class="nut-cau"><button class="nho" type="button" data-nghe aria-label="Nghe câu này">${icon('loa')}</button><button class="nho" type="button" data-dich aria-expanded="false" aria-controls="vi-${i}">Dịch</button></span></p>
        <p class="vi" id="vi-${i}" hidden>${esc(c.vi)}</p></div>` }).join('')}</div>`).join('')}
    </div>
    <aside class="ds-tu"><h2>${Object.keys(b.vocab).length} từ trong bài</h2><ul>${Object.entries(b.vocab).map(([k, v]) => `<li><button type="button" data-tu="${k}"><b lang="en">${esc(v.word)}</b><small>${esc(v.vi)}</small></button></li>`).join('')}</ul>
      <button class="nut chinh" type="button" id="luu-het">${icon('sao')}Lưu tất cả</button></aside></div>
    <section class="bt"><div class="wrap"><h2>Bài tập</h2><p>${b.quiz.length} câu trắc nghiệm theo dạng đề tốt nghiệp THPT. Chọn là biết đúng sai ngay.</p><div id="cac-cau"></div></div></section>
    <div class="wrap nguon"><b>Nguồn tin</b><ul>${b.sources.map(s => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.name)}</a>${s.date ? ` (${esc(s.date)})` : ''}</li>`).join('')}</ul></div>
  </article>`;
  veMay(); veChon(); veQuiz();
}
function veChon() {
  $$('[data-tocdo]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.tocdo === tocDo));
  $$('[data-giong]').forEach(b => b.setAttribute('aria-pressed', b.dataset.giong === giong));
}
function dich(cau, mo) {
  const vi = $('.vi', cau), nut = $('[data-dich]', cau);
  vi.hidden = !(mo ?? vi.hidden); nut.setAttribute('aria-expanded', !vi.hidden);
  const het = $$('.cau .vi').every(x => !x.hidden), n = $('#dich-het');
  n.textContent = het ? 'Ẩn cả bản dịch' : 'Hiện cả bản dịch'; n.setAttribute('aria-pressed', het);
}

/* ---------- Bài tập ---------- */
let traLoi = [];
function veQuiz() {
  traLoi = BAI.quiz.map(() => null);
  $('#cac-cau').innerHTML = BAI.quiz.map((q, i) => `<div class="cauhoi" data-q="${i}"><p class="dang-bai">Câu ${i + 1}. ${esc(q.type)}</p><p class="hoi" lang="en">${esc(q.q)}</p>
    <div class="dapan" lang="en">${q.options.map((o, j) => `<button type="button" data-chon="${j}"><b>${'ABCD'[j]}</b><span>${esc(o)}</span></button>`).join('')}</div>
    <div class="giai" role="status" hidden></div></div>`).join('') + '<div class="ketqua" id="ketqua" hidden></div>';
}
function chonDapAn(nut) {
  const o = nut.closest('.cauhoi'), i = +o.dataset.q, j = +nut.dataset.chon, q = BAI.quiz[i], dung = j === q.answer;
  if (traLoi[i] !== null) return;
  traLoi[i] = dung;
  $$('.dapan button', o).forEach((b, k) => {
    b.disabled = true;
    if (k === q.answer) { b.classList.add('dung'); b.insertAdjacentHTML('beforeend', icon('dung-roi')) }
    else if (k === j) { b.classList.add('sai'); b.insertAdjacentHTML('beforeend', icon('dong')) }
  });
  const g = $('.giai', o);
  g.hidden = false; g.innerHTML = `<b>${dung ? 'Đúng rồi.' : `Chưa đúng, đáp án là ${'ABCD'[q.answer]}.`}</b> ${esc(q.why)}`;
  if (traLoi.includes(null)) return;
  const s = traLoi.filter(Boolean).length, t = traLoi.length, k = $('#ketqua');
  XONG[BAI.id] = { s, t, at: Date.now() }; store.set('xong', XONG); ghiHoc();
  k.hidden = false;
  k.innerHTML = `<strong>${s}/${t}</strong><p>${s === t ? `Trọn điểm! Chủ nhân xuất sắc quá. Lưu vài từ mới rồi sang bài tiếp theo nhé.` : s >= t * .7 ? `Tốt lắm, thưa chủ nhân! Đọc lại phần giải thích của câu sai trước khi sang bài khác nhé.` : `Không sao đâu chủ nhân. Đọc lại bài một lượt, bật bản dịch những câu còn vướng rồi làm lại nhé.`}</p>
    <div class="hang"><button class="nut" type="button" id="lam-lai">Làm lại</button><a class="nut" href="#home">Bài khác</a></div>`;
}

/* ---------- Trang sổ từ, thẻ lật ---------- */
function veSo() {
  const ds = Object.entries(SO).sort((a, b) => b[1].at - a[1].at), on = canOn().length;
  trang.innerHTML = `<section class="wrap khu"><div class="dau"><h1>Sổ từ của ${TEN}</h1>${ds.length ? `<div>${on ? `<a class="nut chinh" href="#on-tap">Ôn ${on} từ đến hạn</a>` : ''}<a class="nut" href="#on-het">Ôn cả sổ</a></div>` : ''}</div>
    ${ds.length ? `<ul class="so">${ds.map(([k, v]) => `<li><button type="button" data-so="${esc(k)}"><b lang="en">${esc(v.word)}</b>${esc(v.vi)}</button>
      <button class="tron" type="button" data-doc="${esc(v.word)}" aria-label="Nghe từ ${esc(v.word)}">${icon('loa')}</button>
      <button class="tron" type="button" data-xoa="${esc(k)}" aria-label="Bỏ từ ${esc(v.word)}">${icon('dong')}</button></li>`).join('')}</ul>`
      : `<div class="trong"><img src="images/vet.svg" alt="" width="190" height="190"><h2>Sổ còn trống</h2><p>Khi đọc bài, bấm vào từ được tô màu rồi chọn "Lưu vào sổ từ".</p><a class="nut chinh" href="#home">Đọc bài hôm nay</a></div>`}</section>`;
}
let hang = [], lat = false, tong = 0;
function moOn(het) {
  hang = (het ? Object.values(SO) : canOn()).map(v => khoa(v)).sort(() => Math.random() - .5);
  tong = hang.length; lat = false; veThe();
}
function veThe() {
  const v = SO[hang[0]];
  if (!v) {
    trang.innerHTML = `<section class="wrap on"><div class="trong"><img src="images/vet.svg" alt="" width="190" height="190"><h1>${tong ? 'Ôn xong rồi, chủ nhân giỏi quá!' : 'Hôm nay không có từ nào đến hạn'}</h1><p>${tong ? 'Từ nào nhớ tốt sẽ quay lại sau vài ngày, đúng lúc sắp quên.' : 'Chủ nhân đọc thêm bài và lưu từ mới nhé.'}</p><a class="nut chinh" href="#home">Về trang chủ</a><a class="nut" href="#so-tu">Mở sổ từ</a></div></section>`;
    return;
  }
  trang.innerHTML = `<section class="wrap on"><p>Còn ${hang.length} thẻ</p>
    <button class="lat ${lat ? 'sau' : ''}" type="button" id="lat">${lat
      ? `<span class="nghia">${esc(v.vi)}</span><span>${esc(v.pos)}</span><span lang="en">${esc(v.ex)}</span><small>${esc(v.exVi)}</small>`
      : `<strong lang="en">${esc(v.word)}</strong><span class="ipa">${esc(v.us)}</span><small>Nhớ nghĩa chưa? Bấm để lật thẻ</small>`}</button>
    <div class="hang">${lat ? `<button class="nut" type="button" data-nho="0">Chưa nhớ</button><button class="nut xanh" type="button" data-nho="1">Nhớ rồi</button>`
      : `<button class="nut" type="button" data-doc="${esc(v.word)}">${icon('loa')}Nghe</button>`}</div></section>`;
}
function chamThe(nho) {
  const k = hang.shift(), v = SO[k];
  v.box = nho ? Math.min(v.box + 1, CACH.length - 1) : 0;
  v.due = Date.now() + CACH[v.box] * NGAY_MS;
  if (!nho) hang.push(k);
  luuSo(); if (!hang.length) ghiHoc();
  lat = false; veThe();
  ($('#lat') || trang).focus({ preventScroll: true });
}

/* ---------- Sự kiện ---------- */
document.addEventListener('click', e => {
  const t = e.target, tim = s => t.closest(s);
  let x;
  if (!bang.hidden && !tim('#bang-tu') && !tim('[data-tu]') && !tim('[data-so]')) dongTu(false);

  if (tim('[data-dong]')) dongTu();
  else if ((x = tim('[data-doc]'))) { if (may.chay) dungNghe(); doc(x.dataset.doc) }
  else if ((x = tim('[data-tu]'))) moTu(x, BAI.vocab[x.dataset.tu]);
  else if ((x = tim('[data-so]'))) moTu(x, SO[x.dataset.so]);
  else if (tim('#luu-tu')) {
    const k = khoa(tuDangMo);
    if (SO[k]) { delete SO[k]; bao('Đã bỏ khỏi sổ từ') } else { themTu(tuDangMo); bao('Đã lưu vào sổ từ') }
    luuSo(); veNutLuu();
    if (location.hash === '#so-tu') { dongTu(false); veSo() }
  }
  else if (tim('#luu-het')) {
    const moi = Object.values(BAI.vocab).filter(v => !SO[khoa(v)]);
    moi.forEach(themTu); luuSo(); bao(moi.length ? `Đã lưu thêm ${moi.length} từ` : 'Các từ này đã có trong sổ');
  }
  else if ((x = tim('[data-xoa]'))) { delete SO[x.dataset.xoa]; luuSo(); veSo(); bao('Đã bỏ khỏi sổ từ') }
  else if ((x = tim('[data-nghe]'))) { may.chay = false; veMay(); const c = x.closest('.cau'); c.classList.add('dang'); doc(may.cau[+c.dataset.i], () => c.classList.remove('dang')) }
  else if (tim('#nghe-nut')) { if (may.chay) dungNghe(); else if (!coGiong) doc(''); else { may.chay = true; ngheTiep() } }
  else if (tim('#nghe-dau')) { may.i = 0; if (may.chay) ngheTiep(); else veMay() }
  else if ((x = tim('[data-tocdo]'))) { tocDo = +x.dataset.tocdo; store.set('tocdo', tocDo); veChon(); if (may.chay) ngheTiep() }
  else if ((x = tim('[data-giong]'))) { giong = x.dataset.giong; store.set('giong', giong); veChon(); if (may.chay) ngheTiep() }
  else if (tim('#dich-td')) { const v = $('#vi-td'); v.hidden = !v.hidden; tim('#dich-td').setAttribute('aria-expanded', !v.hidden); tim('#dich-td').textContent = v.hidden ? 'Dịch tiêu đề' : 'Ẩn bản dịch' }
  else if (tim('#dich-het')) { const mo = $$('.cau .vi').some(v => v.hidden); $$('.cau').forEach(c => dich(c, mo)) }
  else if (tim('[data-dich]') || (tim('.cau .en') && getSelection().isCollapsed)) dich(tim('.cau'));
  else if ((x = tim('[data-chon]'))) chonDapAn(x);
  else if (tim('#vet')) { soLoi = (soLoi + 1) % LOI_VET.length; $('#loi').textContent = LOI_VET[soLoi] }
  else if (tim('#lam-lai')) { veQuiz(); $('.bt').scrollIntoView({ behavior: 'smooth' }) }
  else if (tim('#lat')) { lat = !lat; veThe(); $('#lat').focus({ preventScroll: true }) }
  else if ((x = tim('[data-nho]'))) chamThe(x.dataset.nho === '1');
  else if (tim('#doi-nen')) {
    const toi = document.documentElement.dataset.theme ? document.documentElement.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches;
    document.documentElement.dataset.theme = toi ? 'light' : 'dark';
    try { localStorage.setItem('tam-theme', toi ? 'light' : 'dark') } catch {}
    veNen();
  }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') dongTu();
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('span[data-tu]')) { e.preventDefault(); e.target.click() }
});
function veNen() {
  const t = document.documentElement.dataset.theme, toi = t ? t === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches;
  $('#doi-nen use').setAttribute('href', toi ? '#i-troi' : '#i-trang');
  $('#doi-nen').setAttribute('aria-label', toi ? 'Đổi sang nền sáng' : 'Đổi sang nền tối');
}
addEventListener('pagehide', im);

/* ---------- Chuyển trang ---------- */
async function di() {
  const h = decodeURIComponent(location.hash.slice(1)) || 'home';
  dongTu(false); may.chay = false; im(); BAI = null;
  $$('[data-nav]').forEach(a => a.dataset.nav === h ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  try {
    if (!MUC_LUC.length) throw new Error('Chưa có bài nào');
    if (h.startsWith('bai-')) await veBai(h.slice(4));
    else if (h === 'kho') veKho();
    else if (h === 'so-tu') veSo();
    else if (h === 'on-tap' || h === 'on-het') moOn(h === 'on-het');
    else veNha();
  } catch (err) {
    console.error(err);
    trang.innerHTML = `<div class="wrap trong"><img src="images/vet.svg" alt="" width="190" height="190"><h1>Chưa mở được trang này</h1><p>Kiểm tra mạng rồi tải lại trang. Nếu vẫn lỗi, quay về trang chủ chọn bài khác.</p><a class="nut chinh" href="#home">Về trang chủ</a></div>`;
  }
  scrollTo(0, 0);
}
addEventListener('hashchange', di);
veNen(); veSoLuong();
// Đổi tham số mỗi 10 phút để không bị kẹt mục lục cũ trong bộ nhớ đệm
nap('data/index.js?t=' + Math.floor(Date.now() / 6e5)).catch(console.error).then(di);
}
