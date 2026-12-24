// Đẩy thay đổi của trang lên GitHub. Chưa cài git hoặc chưa nối kho thì chỉ báo rồi dừng.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const goc = join(dirname(fileURLToPath(import.meta.url)), '..');
const GIT = ['git', 'C:\\Program Files\\Git\\cmd\\git.exe'].find(g => !spawnSync(g, ['--version']).error);
const dung = (t, ma = 0) => { console.log(t); process.exit(ma) };

if (!GIT) dung('CHƯA ĐĂNG: máy chưa cài git. Bài mới vẫn nằm trong thư mục.');
if (!existsSync(join(goc, '.git'))) dung('CHƯA ĐĂNG: thư mục chưa nối với GitHub. Bài mới vẫn nằm trong thư mục.');

function git(...a) {
  const r = spawnSync(GIT, a, { cwd: goc, encoding: 'utf8', env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } });
  return { ok: r.status === 0, ra: (r.stdout || '').trim(), loi: (r.stderr || '').trim() };
}
if (!git('remote', 'get-url', 'origin').ok) dung('CHƯA ĐĂNG: chưa có địa chỉ kho GitHub (origin).');

const them = git('add', '--all');
if (!them.ok) dung('LỖI khi gom file: ' + them.loi, 1);
if (git('diff', '--cached', '--quiet').ok) console.log('Không có thay đổi mới.');
else {
  // Tên và email chung, để không lộ email cá nhân trên kho công khai
  const c = git('-c', 'user.name=Tin Anh Moi Ngay', '-c', 'user.email=bot@tin-anh.invalid', 'commit', '-m', 'Cap nhat bai ' + new Date().toLocaleDateString('sv-SE'));
  if (!c.ok) dung('LỖI khi lưu thay đổi: ' + (c.loi || c.ra), 1);
}
const day = git('push', 'origin', 'HEAD');
if (!day.ok) dung('LỖI khi đẩy lên GitHub: ' + day.loi, 1);
dung('ĐÃ ĐĂNG. Trang cập nhật sau khoảng một đến vài phút.');
