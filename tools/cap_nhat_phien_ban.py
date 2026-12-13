#!/usr/bin/env python3
"""Cập nhật ?v=<mã băm> cho các thẻ <script src="js/..."> và <link href="css/..."> trong index.html.

Chạy sau MỖI lần sửa file trong js/ hoặc css/, trước khi commit:
    python3 tools/cap_nhat_phien_ban.py
Mã băm đổi theo nội dung file → trình duyệt tải bản mới, file không đổi thì vẫn dùng bản đã lưu.
"""
import hashlib, pathlib, re, sys

root = pathlib.Path(__file__).resolve().parent.parent
idx = root / 'index.html'
html = idx.read_text(encoding='utf-8')

def bump(m):
    attr, path = m.group(1), m.group(2)
    f = root / path
    if not f.exists():
        sys.exit(f'Không thấy file {path}')
    v = hashlib.sha1(f.read_bytes()).hexdigest()[:8]
    return f'{attr}="{path}?v={v}"'

new = re.sub(r'(src|href)="((?:js|css)/[^"?]+)(?:\?v=[0-9a-f]*)?"', bump, html)
if new != html:
    idx.write_text(new, encoding='utf-8')
    print('Đã cập nhật phiên bản tài nguyên trong index.html')
else:
    print('Không có thay đổi')
