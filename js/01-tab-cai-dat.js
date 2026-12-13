function cdTab(k){
  var pg=document.getElementById('page-cd'); if(!pg) return;
  pg.querySelectorAll('.cd-tab').forEach(function(t){ t.classList.toggle('on', t.getAttribute('data-cd')===k); });
  pg.querySelectorAll('.cd-panel').forEach(function(p){ p.classList.toggle('cd-on', p.getAttribute('data-cd')===k); });
  try{ localStorage.setItem('tl_cd_tab', k); }catch(e){ _swallow(e); }
}
// Gọi khi mở trang Cài đặt: chọn lại thẻ cũ (nếu còn thấy), ẩn thanh thẻ khi chỉ có 1 mục
function _cdTabInit(){
  var pg=document.getElementById('page-cd'); if(!pg) return;
  var tabs=[].slice.call(pg.querySelectorAll('.cd-tab')).filter(function(t){ return t.style.display!=='none'; });
  var bar=document.getElementById('cd-tabs'); if(bar) bar.style.display = tabs.length>1 ? '' : 'none';
  var k=''; try{ k=localStorage.getItem('tl_cd_tab')||''; }catch(e){ _swallow(e); }
  if(!tabs.some(function(t){ return t.getAttribute('data-cd')===k; })) k = tabs.length ? tabs[0].getAttribute('data-cd') : 'info';
  cdTab(k);
}
