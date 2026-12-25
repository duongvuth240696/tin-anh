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
const TEN = 'Thu\u00a0Trang'; // khoảng trắng không ngắt dòng, để tên luôn đi liền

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
let DE_THI = []; // 30 chủ đề từ vựng hay ra thi, bài ghi số thứ tự ở trường topic
window.setTopics = a => { DE_THI = a };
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
  const hong = () => { dungNghe(); $$('.cau.dang').forEach(c => c.classList.remove('dang')); bao('Trình duyệt này chưa phát được giọng đọc. Phiền ngài mở trang bằng Chrome hoặc Safari nhé.') };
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
// Từ lưu từ trang Chủ đề chỉ có nghĩa; gặp lại trong bài thì được bổ sung phiên âm, ví dụ mà vẫn giữ lịch ôn
const themTu = v => { SO[khoa(v)] = { ...v, ...(SO[khoa(v)] || { box: 0, due: Date.now(), at: Date.now() }) } };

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
      ${hang('Loại từ', esc(v.pos))}${hang('Phát âm', v.us && am)}
      ${hang('Định nghĩa', v.def && `<span lang="en">${esc(v.def)}</span>`)}
      ${hang('Cách dùng', esc(v.use))}
      ${hang('Ví dụ', v.ex && `<span lang="en">${esc(v.ex)}</span><em>${esc(v.exVi)}</em>`)}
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
const nhan = x => `<div class="nhan"><span class="chude">${chuDe(x.cat)[0]}</span><span>Mức ${esc(x.level)}</span>${DE_THI[x.topic - 1] ? `<span lang="en">${esc(DE_THI[x.topic - 1].en)}</span>` : ''}${XONG[x.id] ? `<span class="xong">Đúng ${XONG[x.id].s}/${XONG[x.id].t}</span>` : ''}</div>`;
const the = x => `<a class="the" href="#bai-${esc(x.id)}" style="${mau(x.cat)}"><img src="${esc(x.img)}" alt="" width="800" height="500">
  <div>${nhan(x)}<h3 lang="en">${esc(x.title)}</h3><p class="cuoi">${x.words} từ, ${x.quiz} câu bài tập</p></div></a>`;
const dong = d => `<h2 class="moc">${ngayViet(d.date)}</h2><ul class="dong">${d.items.map(x => `<li><a href="#bai-${esc(x.id)}" style="${mau(x.cat)}"><img src="${esc(x.img)}" alt="" loading="lazy" width="112" height="70"><div><h3 lang="en">${esc(x.title)}</h3>${nhan(x)}</div></a></li>`).join('')}</ul>`;

/* ---------- Vẹt xưng hô theo ngữ cảnh ----------
   Trang chủ: vai theo giờ. Trong bài: vai theo chủ đề. Mỗi màn hình chỉ dùng một cách gọi.
   loi: câu thường; con: đang học dở; xong: đủ bài trong ngày; chuoi: học nhiều ngày liền. */
const VAI_GIO = {
  sang: { chao: `Chào buổi sáng, sếp ${TEN}!`,
    co: n => `Báo cáo sếp, ${n} tin hôm nay đã sẵn sàng.`, chua: 'Báo cáo sếp, tin hôm nay chưa về. Sếp xem tạm số mới nhất nhé.',
    loi: ['Sếp ơi, hôm nay mình chốt KPI ba bài nhé!', 'Có tin nóng, sếp duyệt bài nào trước ạ?', 'Sếp đọc to lên, Vẹt ghi biên bản cho.', 'Từ nào lạ sếp cứ bấm, Vẹt trình nghĩa liền.',
      'Gét gô sếp ơi! Ba bài này mình xử trong một nốt nhạc.', 'Deadline dí thì kệ deadline, sếp cứ bình tĩnh mà slay.', 'Sáng nay aura của sếp cộng một nghìn điểm rồi đó.',
      'Sếp uống cà phê chưa? Chưa thì làm tạm tí tiếng Anh nha.', 'Họp nhanh với Vẹt không sếp? Toàn tin xịn, no cap.', 'Hôm nay sếp là main character, Vẹt xin làm NPC dẫn đường.'],
    con: [n => `Còn ${n} bài nữa là đủ KPI, sếp ơi!`, n => `Sắp về đích rồi, ${n} bài nữa là sếp out trình luôn!`],
    xong: ['Đủ KPI cả ngày rồi! Sếp năng suất quá trời quá đất.', 'Xong sạch sành sanh! Sếp đỉnh nóc, kịch trần, bay phấp phới.'],
    chuoi: [c => `${c} ngày liền không nghỉ buổi nào, sếp chăm dữ!`, c => `Chuỗi ${c} ngày! Cái này sếp flex được rồi đó.`] },
  trua: { chao: `Mời ngài ${TEN} dùng tin trưa!`,
    co: n => `Hôm nay bếp có ${n} món tin nóng hổi, mời ngài chọn.`, chua: 'Món hôm nay còn trên bếp, mời ngài dùng tạm số mới nhất.',
    loi: ['Thực đơn trưa có ba món tin, ngài dùng món nào trước ạ?', 'Ngài ăn cơm chưa? Vừa ăn vừa nghe bài cũng được ạ.', 'Từ nào khó nuốt, ngài bấm vào là Vẹt gỡ xương cho.',
      'Tin hôm nay ngon hết nước chấm, mời ngài thử.', 'Món B2 hơi cay, ngài khai vị bằng A2 trước nha.', 'Buồn ngủ hả ngài? Làm một ngụm tiếng Anh cho tỉnh.',
      'Ngài cứ từ từ nhai, kiến thức không chạy đâu mà lo.', 'Món này over hợp với gu của ngài, Vẹt cam đoan.', 'Quán không lấy tiền, ngài trả bằng sự chăm chỉ là được.'],
    con: [n => `Còn ${n} món nữa thôi, mời ngài dùng nốt ạ.`, n => `Bỏ dở ${n} món là đầu bếp Vẹt buồn á, ngài ơi.`],
    xong: ['Ngài dùng sạch cả thực đơn! Vẹt xin ngả mũ.', 'Sạch đĩa! Ngài học mà cuốn quá trời cuốn.'],
    chuoi: [c => `Khách quen ${c} ngày liền! Ngài được Vẹt xếp bàn VIP.`, c => `${c} ngày liền ghé quán, ngài đúng là keo lỳ!`] },
  chieu: { chao: `Chào buổi chiều, chủ\u00a0nhân ${TEN}!`,
    co: n => `${n} tin hôm nay đang đợi chủ nhân.`, chua: 'Tin hôm nay chưa lên, chủ nhân học tạm số mới nhất nhé.',
    loi: ['Có chuyện này hay lắm, chủ nhân lại đây Vẹt kể!', 'Chủ nhân đọc to lên nhé, Vẹt nhại theo!', 'Hóng hớt cũng phải có kiến thức. Mời chủ nhân đọc!', 'Chủ nhân tự dịch trong đầu trước, rồi mới bấm nút Dịch nhé.',
      'Chiều nay chill nhẹ ba bài rồi đi chơi nha chủ nhân.', 'Ét o ét! Vẹt ôm cả rổ tin mà chưa có ai hóng cùng.', 'Chủ nhân bấm thử đi, bài nào cũng cuốn xỉu up xỉu down.',
      'Lướt mạng thì mỏi tay, lướt ba bài này thì giỏi lên nha.', 'Vibe chiều nay hợp học tiếng Anh lắm, chủ nhân tin Vẹt đi.', 'Vẹt hơi vô tri, nhưng tin Vẹt hóng thì có tri thức nha.'],
    con: [n => `Còn ${n} bài nữa thôi, chủ nhân cố lên!`, n => `Đừng bỏ rơi ${n} bài còn lại, tụi nó overthinking đó chủ nhân.`],
    xong: ['Xong hết rồi! Chủ nhân xịn quá, Vẹt đi khoe cả xóm đây.', 'Ba bài bay màu! Chủ nhân slay thật sự.'],
    chuoi: [c => `${c} ngày liền rồi đó! Chủ nhân giữ phong độ nha.`, c => `${c} ngày liền! Chủ nhân kỷ luật vậy ai chơi lại.`] },
  toi: { chao: `Bệ\u00a0hạ ${TEN} giá\u00a0đáo!`,
    co: n => `Khởi bẩm bệ hạ, ${n} tấu chương hôm nay đã dâng lên.`, chua: 'Khởi bẩm bệ hạ, tin hôm nay chưa về tới. Mời bệ hạ xem số mới nhất.',
    loi: ['Thần Vẹt xin dâng ba tin nóng, mời bệ hạ ngự lãm.', 'Từ nào làm khó bệ hạ, bấm vào là thần xử ngay.', 'Bệ hạ đọc to lên, thần xin nhại theo!', 'Bệ hạ muốn phê bài nào trước ạ?',
      'Tấu chương hôm nay hơi cháy, xin bệ hạ giữ bình tĩnh.', 'Bệ hạ cứ học, vụ rửa chén để thần thưa với mẫu hậu.', 'Khí chất đế vương này mà đi thi là đề run trước.',
      'Thần nghe đồn tối nay bệ hạ định out trình cả lớp.', 'Bệ hạ mà skip bài hôm nay là thần xỉu ngang đó.', 'Cả triều đình im lặng, chờ nghe bệ hạ đọc tiếng Anh.'],
    con: [n => `Còn ${n} tấu chương nữa thôi, bệ hạ ơi!`, n => `${n} tấu chương đang quỳ ngoài điện chờ bệ hạ duyệt.`],
    xong: ['Bệ hạ phê xong hết tấu chương rồi! Thần phục sát đất.', 'Thiên hạ thái bình! Ba bài đã quy hàng bệ hạ.'],
    chuoi: [c => `${c} ngày liền thiết triều, bệ hạ đúng là minh quân!`, c => `${c} ngày chưa trốn buổi nào, bệ hạ uy tín quá.`] },
  khuya: { chao: `Khuya rồi, nàng ${TEN} ơi!`,
    co: n => `${n} tin hôm nay vẫn ở đây, mai nàng đọc cũng chưa muộn.`, chua: 'Tin ngày mới chưa về. Nàng cứ ngủ đi, sáng dậy là có.',
    loi: ['Nàng đọc một bài ngắn thôi rồi đi ngủ nhé.', 'Thức khuya hại da lắm nàng ơi, mai học tiếp nha.', 'Nghe một bài cho dễ ngủ rồi tắt máy nha nàng.',
      'Nàng ơi, đề thi còn đó, nhan sắc thì phải giữ.', 'Giờ này còn học là chăm quá mức cho phép rồi đó nàng.', 'Đừng overthinking nữa nàng, ngủ một giấc là chữa lành liền.',
      'Não nàng cần sạc pin rồi, đi ngủ nha.', 'Nàng ngủ ngon, Vẹt thức canh mấy từ vựng cho.'],
    con: [n => `${n} bài còn lại để mai cũng được, nàng ngủ sớm nha.`, n => `${n} bài kia không chạy mất đâu, nàng đi ngủ trước đi.`],
    xong: ['Nàng học xong hết rồi. Ngủ ngon nhé!', 'Quá keo! Giờ nàng tắt máy rồi ngủ thật ngon nha.'],
    chuoi: [c => `${c} ngày liền rồi, nàng chăm ghê. Giờ thì đi ngủ nha.`, c => `Chuỗi ${c} ngày vẫn cháy, nàng yên tâm đi ngủ.`] }
};
const vaiGio = () => { const h = new Date().getHours(); return VAI_GIO[h < 5 || h >= 23 ? 'khuya' : h < 11 ? 'sang' : h < 14 ? 'trua' : h < 18 ? 'chieu' : 'toi'] };
let soLoi = Math.floor(Math.random() * 1000); // mỗi lần mở trang một câu khác
const lay = ds => ds[soLoi % ds.length];
const xao = ds => ds.map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
const ngau = ds => ds[Math.floor(Math.random() * ds.length)];
function loiVet(v, xong, tongBai) {
  const c = chuoiNgay();
  return xong === tongBai ? lay(v.xong) : xong ? lay(v.con)(tongBai - xong) : c >= 2 ? lay(v.chuoi)(c) : lay(v.loi);
}

// goi: cách gọi; moi: mời làm bài tập; khen: trọn điểm
const VAI_BAI = {
  'am-nhac': { goi: 'idol', moi: ['Mời idol lên sân khấu!', 'Idol comeback với bài tập nào!'], khen: ['Idol chiếm trọn spotlight rồi!', 'Idol all-kill bảng xếp hạng rồi!'] },
  'lich-su': { goi: 'bệ hạ', moi: ['Mời bệ hạ lâm triều!', 'Đề bài xin yết kiến bệ hạ!'], khen: ['Bệ hạ vạn tuế!', 'Bệ hạ thống nhất giang sơn rồi!'] },
  'van-hoc': { goi: 'nàng', moi: ['Mời nàng cầm bút!', 'Nàng viết tiếp câu chuyện nhé!'], khen: ['Nàng vừa có nhan sắc vừa có học thức!', 'Nàng đúng chuẩn main character của cuốn sách!'] },
  'khoa-hoc': { goi: 'sếp', moi: ['Mời sếp vào phòng thí nghiệm!', 'Sếp khởi động não chút nha!'], khen: ['Trong lòng Vẹt, sếp có giải Nobel rồi!', 'IQ của sếp bay khỏi quỹ đạo rồi!'] },
  'cong-nghe': { goi: 'sếp', moi: ['Mời sếp khởi động máy!', 'Sếp nạp dữ liệu nào!'], khen: ['Sếp chạy mượt, không một lỗi nào!', 'Sếp vừa lên bản cập nhật xịn nhất!'] },
  'the-gioi': { goi: 'chủ nhân', moi: ['Mời chủ nhân lên đường!', 'Gét gô, chủ nhân ơi!'], khen: ['Chủ nhân đi khắp năm châu mà không lạc câu nào!', 'Chủ nhân đúng chuẩn công dân toàn cầu!'] },
  'viet-nam': { goi: 'chủ nhân', moi: ['Mời chủ nhân vào việc!', 'Quẩy thôi, chủ nhân ơi!'], khen: ['Chủ nhân làm rạng danh cả xóm rồi!', 'Chủ nhân đỉnh nóc, kịch trần, bay phấp phới!'] }
};
const vaiBai = () => VAI_BAI[BAI.cat] || VAI_BAI['the-gioi'];
// Câu chữa sai luôn đứng trước ", đáp án là ..."
const DUNG = ['Chuẩn luôn!', 'Đúng rồi, quá mượt!', 'Chính xác, đỉnh!', 'Slay! Đúng rồi.', 'Lụm! Đúng luôn.', 'Đúng rồi, aura cộng một trăm!', 'Quá keo, chính xác!', 'Đúng, no cap!', 'Ăn điểm ngọt xớt!', 'Đúng luôn, câu này không có cửa!'];
const SAI = ['Chưa đúng', 'Hơi lệch sóng rồi', 'Chưa phải câu này', 'Bị gài nhẹ rồi', 'Cú lừa đó', 'Trượt vỏ chuối rồi', 'Khum phải rồi', 'Câu này lươn ghê', 'Sai chiến thuật xíu', 'Xỉu ngang, chưa đúng'];
const NHO = ['Lụm!', 'Não xịn!', 'Dính luôn!', 'Quá keo!', 'Dễ ợt!', 'Slay!'];
const QUEN = ['Không sao, lát gặp lại nó.', 'Từ này lì ghê, lát xử tiếp.', 'Cho nó nợ một lượt.', 'Quên thì học lại, chill thôi.'];
function loiKetQua(s, t) {
  const { goi, khen } = vaiBai(), Goi = goi[0].toUpperCase() + goi.slice(1);
  if (s === t) return `Trọn điểm! ${ngau(khen)} Lưu vài từ mới rồi sang bài tiếp theo thôi.`;
  if (s >= t * .7) return ngau([`Ngon lành, ${goi} ơi! Xem lại phần giải thích của câu sai nữa là chắc kèo.`, `${Goi} hơi bị cháy! Đọc nốt giải thích của câu sai là out trình luôn.`, `Keo đó ${goi} ơi! Hiểu nốt mấy câu sai là hết đường bị gài.`]);
  return ngau([`Không sao đâu ${goi} ơi, sai bây giờ còn hơn sai lúc thi.`, `Flop nhẹ một bài thôi, ${goi} comeback liền.`, `Bài này hơi khó chiều, ${goi} đừng buồn.`]) + ' Đọc lại bài một lượt, bật bản dịch những câu còn vướng rồi làm lại nhé.';
}

function veGoc() {
  const x = Object.values(XONG), so = Object.values(SO), t = x.reduce((a, b) => a + b.t, 0);
  if (!x.length && !so.length) return '';
  const o = [['ngày học liên tiếp', chuoiNgay(), 'yellow'], ['bài đã làm xong', x.length, 'blue'], ['từ trong sổ', so.length, 'mint'],
    ['câu trả lời đúng', t ? Math.round(x.reduce((a, b) => a + b.s, 0) / t * 100) + '<small>%</small>' : 0, 'pink']];
  return `<section class="goc"><div class="wrap"><h2>Góc của ${TEN}</h2><dl>${o.map(([n, v, m]) => `<div style="--o:var(--${m})"><dt>${n}</dt><dd>${v}</dd></div>`).join('')}</dl></div></section>`;
}

function veNha() {
  const d = MUC_LUC[0], xong = d.items.filter(x => XONG[x.id]).length, on = canOn().length, homNay = d.date === ngayMay(), v = vaiGio();
  soLoi++;
  const cu = MUC_LUC.slice(1, 4);
  trang.innerHTML = `<section class="hero"><div class="wrap"><div>
      <p class="ngay">${homNay ? '' : 'Bài mới nhất: '}${ngayViet(d.date)}</p>
      <h1>${v.chao}</h1>
      <p>${homNay ? v.co(d.items.length) : v.chua} Đọc tin, bấm từ được tô màu để xem nghĩa, nghe đọc lại rồi làm bài tập ôn thi.</p>
      <div class="tiendo">${d.items.map((_, i) => `<i class="${i < xong ? 'xong' : ''}"></i>`).join('')}<span>${xong === d.items.length ? `Đã xong cả ${d.items.length} bài` : `Đã xong ${xong}/${d.items.length} bài`}</span></div>
    </div><div class="vet"><p class="loi" id="loi" aria-live="polite">${loiVet(v, xong, d.items.length)}</p><button type="button" id="vet" aria-label="Xem Vẹt nói câu khác"><img src="images/vet.svg" alt="Chú vẹt đeo tai nghe đang đọc báo" width="330" height="330"></button></div></div></section>
    <section class="wrap khu"><div class="the-luoi">${d.items.map(the).join('')}</div></section>
    ${veGoc()}
    ${on ? `<section class="nhac"><div class="wrap"><div><h2>${on} từ đang chờ ôn</h2><p>Ôn bằng thẻ lật, mỗi từ chỉ vài giây. Để lâu là tụi nó dỗi đó.</p></div><a class="nut" href="#on-tap">Ôn ngay</a></div></section>` : ''}
    ${cu.length ? `<section class="wrap khu"><h2>Những ngày trước</h2>${cu.map(dong).join('')}<a class="nut" href="#kho">Xem tất cả bài cũ</a></section>` : ''}`;
}
function veKho() {
  trang.innerHTML = `<section class="wrap khu"><div class="dau"><h1>Tất cả bài đã đăng</h1></div>${MUC_LUC.map(dong).join('')}</section>`;
}

/* ---------- 30 chủ đề hay ra thi ---------- */
const NHOM = { c: 'cụm cố định', p: 'cụm động từ', g: 'cụm giới từ', i: 'thành ngữ', v: 'cấu trúc động từ' };
const DO_KHO = ['', 'dễ đọc', 'vừa sức', 'thử thách'];
function veChuDe() {
  if (!DE_THI.length) throw new Error('Chưa tải được danh sách chủ đề');
  const bai = MUC_LUC.flatMap(d => d.items), co = new Set(bai.map(x => x.topic).filter(Boolean)).size;
  trang.innerHTML = `<section class="wrap khu"><div class="dau"><h1>30 chủ đề hay ra thi</h1></div>
    <p class="dan">Đây là 30 chủ đề từ vựng trong sách ôn của chủ nhân. Mỗi chủ đề có một bài báo gốc bằng tiếng Anh, kèm các từ và cụm từ lấy từ chính bài đó. Bài mới mỗi ngày cũng đi theo danh sách này, hiện đã có bài cho ${co}/30 chủ đề.</p>
    <div class="cds">${DE_THI.map(t => {
      const b = bai.filter(x => x.topic === t.n), [y, m] = t.bao.date.split('-');
      return `<details class="cd"><summary><b>${t.n}</b><span><strong lang="en">${esc(t.en)}</strong>${esc(t.vi)}</span>${b.length ? `<i>${b.length} bài</i>` : ''}</summary><div>
        ${b.length ? `<h3>Bài trên trang này</h3><ul class="bai-cd">${b.map(x => `<li><a href="#bai-${esc(x.id)}" lang="en">${esc(x.title)}</a> (${esc(x.level)})</li>`).join('')}</ul>` : ''}
        <h3>Báo gốc nên đọc</h3><p><a href="${esc(t.bao.url)}" target="_blank" rel="noopener noreferrer" lang="en">${esc(t.bao.title)}</a><br><small>${esc(t.bao.src)}, ${+m}/${y}, ${DO_KHO[t.bao.kho]}</small></p>
        <h3>${t.tu.length} từ và cụm từ trong bài báo</h3><ul class="tu-cd">${t.tu.map(([w, vi, k]) => `<li><button class="tron" type="button" data-doc="${esc(w)}" aria-label="Nghe ${esc(w)}">${icon('loa')}</button><p><b lang="en">${esc(w)}</b>${k ? ` <small>${NHOM[k]}</small>` : ''}<br>${esc(vi)}</p></li>`).join('')}</ul>
        <button class="nut chinh" type="button" data-luu-cd="${t.n}">${icon('sao')}Lưu cả ${t.tu.length} từ vào sổ</button></div></details>` }).join('')}</div></section>`;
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
    <section class="bt"><div class="wrap"><h2>Bài tập</h2><p>${b.quiz.length} câu trắc nghiệm theo dạng đề tốt nghiệp THPT, chọn là biết đúng sai ngay. ${ngau(vaiBai().moi)}</p><div id="cac-cau"></div></div></section>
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
let traLoi = [], khenQ = [], saiQ = [], lien = 0;
function veQuiz() {
  traLoi = BAI.quiz.map(() => null);
  khenQ = xao(DUNG); saiQ = xao(SAI); lien = 0; // xáo để không lặp câu trong một bài
  $('#cac-cau').innerHTML = BAI.quiz.map((q, i) => `<div class="cauhoi" data-q="${i}"><p class="dang-bai">Câu ${i + 1}. ${esc(q.type)}</p><p class="hoi" lang="en">${esc(q.q)}</p>
    <div class="dapan" lang="en">${q.options.map((o, j) => `<button type="button" data-chon="${j}"><b>${'ABCD'[j]}</b><span>${esc(o)}</span></button>`).join('')}</div>
    <div class="giai" role="status" hidden></div></div>`).join('') + '<div class="ketqua" id="ketqua" hidden></div>';
}
function chonDapAn(nut) {
  const o = nut.closest('.cauhoi'), i = +o.dataset.q, j = +nut.dataset.chon, q = BAI.quiz[i], dung = j === q.answer;
  if (traLoi[i] !== null) return;
  traLoi[i] = dung; lien = dung ? lien + 1 : 0;
  $$('.dapan button', o).forEach((b, k) => {
    b.disabled = true;
    if (k === q.answer) { b.classList.add('dung'); b.insertAdjacentHTML('beforeend', icon('dung-roi')) }
    else if (k === j) { b.classList.add('sai'); b.insertAdjacentHTML('beforeend', icon('dong')) }
  });
  const g = $('.giai', o);
  g.hidden = false; g.innerHTML = `<b>${dung ? (lien > 2 ? `Combo ${lien} câu liền! ` : '') + khenQ[i % khenQ.length] : `${saiQ[i % saiQ.length]}, đáp án là ${'ABCD'[q.answer]}.`}</b> ${esc(q.why)}`;
  if (traLoi.includes(null)) return;
  const s = traLoi.filter(Boolean).length, t = traLoi.length, k = $('#ketqua');
  XONG[BAI.id] = { s, t, at: Date.now() }; store.set('xong', XONG); ghiHoc();
  k.hidden = false;
  k.innerHTML = `<strong>${s}/${t}</strong><p>${loiKetQua(s, t)}</p>
    <div class="hang"><button class="nut" type="button" id="lam-lai">Làm lại</button><a class="nut" href="#home">Bài khác</a></div>`;
}

/* ---------- Trang sổ từ, thẻ lật ---------- */
function veSo() {
  const ds = Object.entries(SO).sort((a, b) => b[1].at - a[1].at), on = canOn().length;
  trang.innerHTML = `<section class="wrap khu"><div class="dau"><h1>Sổ từ của ${TEN}</h1>${ds.length ? `<div>${on ? `<a class="nut chinh" href="#on-tap">Ôn ${on} từ đến hạn</a>` : ''}<a class="nut" href="#on-het">Ôn cả sổ</a></div>` : ''}</div>
    ${ds.length ? `<ul class="so">${ds.map(([k, v]) => `<li><button type="button" data-so="${esc(k)}"><b lang="en">${esc(v.word)}</b>${esc(v.vi)}</button>
      <button class="tron" type="button" data-doc="${esc(v.word)}" aria-label="Nghe từ ${esc(v.word)}">${icon('loa')}</button>
      <button class="tron" type="button" data-xoa="${esc(k)}" aria-label="Bỏ từ ${esc(v.word)}">${icon('dong')}</button></li>`).join('')}</ul>`
      : `<div class="trong"><img src="images/vet.svg" alt="" width="190" height="190"><h2>Sổ còn trống, thưa chủ nhân</h2><p>Khi đọc bài, bấm vào từ được tô màu rồi chọn "Lưu vào sổ từ".</p><a class="nut chinh" href="#home">Đọc bài hôm nay</a></div>`}</section>`;
}
let hang = [], lat = false, tong = 0, phanUng = '';
function moOn(het) {
  hang = (het ? Object.values(SO) : canOn()).map(v => khoa(v)).sort(() => Math.random() - .5);
  tong = hang.length; lat = false; phanUng = ''; veThe();
}
function veThe() {
  const v = SO[hang[0]];
  if (!v) {
    trang.innerHTML = `<section class="wrap on"><div class="trong"><img src="images/vet.svg" alt="" width="190" height="190"><h1>${tong ? ngau(['Ôn xong rồi, trí nhớ của chủ nhân xịn thật!', 'Sạch thẻ! Não chủ nhân còn chỗ cho cả cuốn từ điển.', 'Ôn xong! Chủ nhân đúng là máy nhớ từ vựng.']) : 'Hôm nay không có từ nào đến hạn'}</h1><p>${tong ? 'Từ nào nhớ tốt sẽ quay lại sau vài ngày, đúng lúc sắp quên.' : 'Chủ nhân đọc thêm bài và lưu từ mới nhé.'}</p><a class="nut chinh" href="#home">Về trang chủ</a><a class="nut" href="#so-tu">Mở sổ từ</a></div></section>`;
    return;
  }
  trang.innerHTML = `<section class="wrap on"><p>${phanUng} Còn ${hang.length} thẻ</p>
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
  phanUng = ngau(nho ? NHO : QUEN);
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
    if (SO[k]) { delete SO[k]; bao('Đã bỏ khỏi sổ từ') } else { themTu(tuDangMo); bao(ngau(['Lụm! Đã lưu vào sổ từ', 'Đã lưu, từ này hết đường chạy', 'Đã lưu vào sổ từ, quá keo'])) }
    luuSo(); veNutLuu();
    if (location.hash === '#so-tu') { dongTu(false); veSo() }
  }
  else if (tim('#luu-het')) {
    const moi = Object.values(BAI.vocab).filter(v => !SO[khoa(v)]);
    Object.values(BAI.vocab).forEach(themTu); luuSo(); bao(moi.length ? `Đã lưu thêm ${moi.length} từ` : 'Các từ này đã có trong sổ');
  }
  else if ((x = tim('[data-luu-cd]'))) {
    const ds = DE_THI[x.dataset.luuCd - 1].tu.map(([word, vi, k]) => ({ word, vi, pos: NHOM[k] || 'từ vựng' })), moi = ds.filter(v => !SO[khoa(v)]).length;
    ds.forEach(themTu); luuSo(); bao(moi ? `Lụm ${moi} từ vào sổ rồi nha` : 'Các từ này đã có trong sổ');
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
  else if (tim('#vet')) { soLoi++; $('#loi').textContent = lay(vaiGio().loi) }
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
    else if (h === 'chu-de') veChuDe();
    else if (h === 'so-tu') veSo();
    else if (h === 'on-tap' || h === 'on-het') moOn(h === 'on-het');
    else veNha();
  } catch (err) {
    console.error(err);
    trang.innerHTML = `<div class="wrap trong"><img src="images/vet.svg" alt="" width="190" height="190"><h1>Chưa mở được trang này, mong ngài thứ lỗi</h1><p>Ngài kiểm tra mạng rồi tải lại trang. Nếu vẫn lỗi, quay về trang chủ chọn bài khác.</p><a class="nut chinh" href="#home">Về trang chủ</a></div>`;
  }
  scrollTo(0, 0);
}
addEventListener('hashchange', di);
veNen(); veSoLuong();
// Đổi tham số mỗi 10 phút để không bị kẹt mục lục cũ trong bộ nhớ đệm
Promise.all(['index', 'chu-de'].map(f => nap(`data/${f}.js?t=${Math.floor(Date.now() / 6e5)}`).catch(console.error))).then(di);
}
