(function(){
  var MQ = window.matchMedia('(max-width:768px)');
  var ORDER = ['tq','bc','pp','bn','thuoc','tk','cd'];
  var SHORT = {tq:'Tổng quan', bc:'Báo cáo', pp:'Phân phối', bn:'Bệnh nhân', thuoc:'Thuốc', tk:'Tài khoản', cd:'Cài đặt'};
  var MORE_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>';
  var OUT_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>';

  function sb(k){ return document.getElementById('sb-'+k); }
  function visible(k){
    var b = sb(k); if(!b) return false;
    if(b.classList.contains('perm-off')) return false;
    return getComputedStyle(b).display !== 'none';
  }
  function icon(k){ var s = sb(k) && sb(k).querySelector('svg'); return s ? s.outerHTML : ''; }
  function activeKey(){ var a = document.querySelector('.app > .sidebar .sb-item.active'); return a && a.id ? a.id.replace('sb-','') : ''; }
  function go(k){ mSheet(false); var b = sb(k); if(b) b.click(); try{ var p=document.getElementById('page-'+k); if(p) p.scrollTop=0; }catch(e){ _swallow(e); } }
  window._mGo = go;

  var _last = '';
  function build(){
    var nav = document.getElementById('mnav'); if(!nav) return;
    var vis = ORDER.filter(visible);
    var main = vis.length <= 5 ? vis : vis.slice(0,4);
    var more = vis.length <= 5 ? [] : vis.slice(4);
    var act = activeKey();
    var sig = main.join()+'|'+more.join()+'|'+act;
    if(sig === _last) return; _last = sig;
    var h = main.map(function(k){
      return '<button type="button" data-k="'+k+'" class="'+(k===act?'on':'')+'" onclick="_mGo(\''+k+'\')"><span class="mi">'+icon(k)+'</span><span class="ml">'+SHORT[k]+'</span></button>';
    }).join('');
    if(more.length || vis.length){
      var moreOn = more.indexOf(act) >= 0;
      h += '<button type="button" data-k="_more" class="'+(moreOn?'on':'')+'" onclick="mSheet(true)"><span class="mi">'+MORE_SVG+'</span><span class="ml">'+(moreOn?SHORT[act]:'Thêm')+'</span></button>';
    }
    nav.innerHTML = h;
    window._mMore = more;
  }
  window.mSheet = function(open){
    var sh = document.getElementById('msheet'); if(!sh) return;
    if(open){
      var act = activeKey(), more = window._mMore || [];
      var nm = (document.getElementById('sb-name')||{}).textContent || '';
      var rl = (document.getElementById('sb-role')||{}).textContent || '';
      var av = (document.getElementById('sb-av')||{}).textContent || '';
      var h = '<div class="grab"></div>'
        + '<div class="mu"><div class="av">'+_e(av)+'</div><div style="min-width:0"><b>'+_e(nm)+'</b><small>'+_e(rl)+'</small></div></div>';
      if(more.length){
        h += '<div class="mg">' + more.map(function(k){
          return '<button type="button" class="'+(k===act?'on':'')+'" onclick="_mGo(\''+k+'\')"><span class="mi">'+icon(k)+'</span>'+_e(SHORT[k])+'</button>';
        }).join('') + '</div>';
      }
      h += '<button type="button" class="mout" onclick="mSheet(false);doLogout()">'+OUT_SVG+' Đăng xuất</button>';
      sh.innerHTML = h;
    }
    document.body.classList.toggle('msheet-open', !!open);
  };
  function _e(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); }

  // Vuốt xuống để đóng bảng "Thêm"
  (function(){
    var sh = document.getElementById('msheet'), y0 = null;
    if(!sh) return;
    sh.addEventListener('touchstart', function(e){ y0 = sh.scrollTop <= 0 ? e.touches[0].clientY : null; }, {passive:true});
    sh.addEventListener('touchmove', function(e){ if(y0==null) return; var d = e.touches[0].clientY - y0; if(d>0) sh.style.transform='translateY('+d+'px)'; }, {passive:true});
    sh.addEventListener('touchend', function(e){ if(y0==null) return; var d = (e.changedTouches[0].clientY - y0); sh.style.transform=''; if(d>80) mSheet(false); y0=null; });
  })();

  // Đồng bộ: khi menu bên (ẩn trên điện thoại) đổi mục đang chọn / bị ẩn hiện theo phân quyền, cấp tài khoản
  var _t = 0;
  function soon(){ if(!_t) _t = setTimeout(function(){ _t=0; if(MQ.matches) build(); }, 60); }
  var side = document.querySelector('.app > .sidebar');
  if(side){ try{ new MutationObserver(soon).observe(side, {subtree:true, attributes:true, attributeFilter:['class','style'], childList:true}); }catch(e){ _swallow(e); } }
  var _nav = window.nav;
  if(typeof _nav === 'function'){
    window.nav = function(){ var r = _nav.apply(this, arguments); soon(); return r; };
  }
  if(MQ.addEventListener) MQ.addEventListener('change', function(){ _last=''; soon(); if(!MQ.matches) mSheet(false); });
  document.addEventListener('keydown', function(e){ if(e.key==='Escape') mSheet(false); });
  soon();
})();
