// ARC-02: lỗi bị "nuốt" (catch rỗng) trước đây biến mất không dấu vết. Nay ghi vào vòng đệm 200 mục
// (window.__swallowed) và console.debug — mở DevTools, gõ __swallowed để xem khi điều tra sự cố.
window.__swallowed = [];
function _swallow(e){
  try{
    var m = (e && (e.message || e.code)) ? String(e.message || e.code) : String(e);
    window.__swallowed.push({ at: new Date().toISOString(), msg: m.slice(0, 300) });
    if(window.__swallowed.length > 200) window.__swallowed.shift();
    if(console && console.debug) console.debug('[lỗi bỏ qua]', e);
  }catch(_x){}
}
