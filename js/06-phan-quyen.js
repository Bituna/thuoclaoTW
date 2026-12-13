// ============================================================
// PHÂN QUYỀN CHỨC NĂNG (Cài đặt → Phân quyền chức năng)
// settings.permissions = { v:1, tiers:{<utype>:{pages:{}, actions:{}}}, users:{<user>:{pages:{}, actions:{}}} }
//   pages[k]   = 'hide' | 'view' | 'edit'   (không có = mặc định 'edit')
//   actions[k] = true | false               (không có = mặc định bật)
// Thứ tự ưu tiên: ghi đè tài khoản → theo cấp → mặc định. Admin luôn toàn quyền.
// Chỉ SIẾT THÊM trên giao diện; phạm vi dữ liệu và quyền ghi vẫn do máy chủ kiểm soát như cũ.
// ============================================================
(function(){
  var PAGES = [
    {k:'tq',    n:'Tổng quan',                    sb:'sb-tq', noEdit:true},
    {k:'thuoc', n:'Danh sách thuốc',              sb:'sb-thuoc'},
    {k:'bc',    n:'Báo cáo thuốc',                sb:'sb-bc'},
    {k:'pp',    n:'Phân phối thuốc',              sb:'sb-pp'},
    {k:'bn',    n:'Dự trù thuốc theo bệnh nhân',  sb:'sb-bn'},
    {k:'tk',    n:'Quản lý tài khoản',            sb:'sb-tk'},
    {k:'cd',    n:'Cài đặt',                      sb:'sb-cd'}
  ];
  // view:true = được dùng khi trang ở mức Xem; còn lại cần mức Sửa
  var ACTIONS = [
    {k:'bc.nhap',       p:'bc', n:'Nhập / sửa / xóa dòng báo cáo',
       fns:['addBVPHRow','addBcRow','addNoUsageRow','saveBC','editR','delR','clearAll','clearRows','toggleDel','toggleBulkEdit'],
       gate:['canEditBVPH','canEditUnit']},
    {k:'bc.dieuchuyen', p:'bc', n:'Lập phiếu điều chuyển',            fns:['_showTransferModal']},
    {k:'bc.capphat',    p:'bc', n:'Cấp phát (lập phiếu, nhập Excel, xóa)', fns:['cpOpenForm','cpSubmitFormMulti','cpImportExcel','cpClearAll','cpDelByKey','saveCapPhat']},
    {k:'bc.import',     p:'bc', n:'Nhập báo cáo từ Excel',            fns:['importReportsExcel']},
    {k:'bc.khoa',       p:'bc', n:'Khóa / mở khóa kỳ báo cáo',        fns:['showLockManager']},
    {k:'bc.export',     p:'bc', n:'Xuất Excel báo cáo, cấp phát', view:true, fns:['exportExcel','cpExportMatrix']},
    {k:'bc.print',      p:'bc', n:'In báo cáo',                   view:true, fns:['printBaoCaoDonVi']},
    {k:'thuoc.sua',     p:'thuoc', n:'Thêm / sửa / xóa / nhập danh mục thuốc',
       fns:['addCatalog','saveCatalogNow','editCatalog','delCatalog','clearAllCatalog','importCatalogFile','triggerCatalogUpload','unlockCatalog']},
    {k:'pp.sua',        p:'pp', n:'Lập / sửa / ban hành văn bản phân phối',
       fns:['ppDocForm','ppDocSave','ppDocStatus','ppDocDelete','ppEditStart','ppEditSave','ppImport','ppAddUnit','ppLinkLot','ppMarkDone'],
       gate:['_ppCanEdit','_ppCanEditDoc']},
    {k:'pp.print',      p:'pp', n:'In / xuất Excel phân phối',    view:true, fns:['ppPrint','ppPrintForm','ppExport']},
    {k:'bn.sua',        p:'bn', n:'Thêm / sửa / xóa / nhập bệnh nhân',
       fns:['openAddPatient','savePatient','editPatient','deletePatient','deleteAllPatients','importPatientExcel','triggerImportPatient']},
    {k:'bn.export',     p:'bn', n:'Xuất Excel / in dự trù',       view:true, fns:['exportPatientExcel','doPrint']},
    {k:'tk.tao',        p:'tk', n:'Tạo tài khoản (kể cả nhập file)', fns:['openCreate','saveAccount','saveAndContinue','handleImport','confirmImport']},
    {k:'tk.sua',        p:'tk', n:'Sửa / khóa / đặt lại mật khẩu / xóa tài khoản',
       fns:['openEdit','editAccount','saveEdit','onToggleSts','toggleLock','regenPass','confirmReset','deleteAccount']},
    {k:'tk.export',     p:'tk', n:'Xuất danh sách tài khoản',     view:true, fns:['exportCSV']},
    {k:'cd.info',       p:'cd', n:'Sửa thông tin đơn vị & người ký', fns:['saveUnitInfo']}
  ];
  var LV = {hide:'Ẩn', view:'Xem', edit:'Sửa'};
  var PERM = {v:1, tiers:{}, users:{}};   // bản đang áp dụng (đã lưu)
  var DRAFT = null;                         // bản admin đang chỉnh
  var _tab = 'tier';

  function _clone(o){ return JSON.parse(JSON.stringify(o||{})); }
  function _norm(o){
    o = (o && typeof o==='object') ? o : {};
    return {v:1, tiers:(o.tiers&&typeof o.tiers==='object')?o.tiers:{}, users:(o.users&&typeof o.users==='object')?o.users:{}};
  }
  function _cu(){ return window.currentUser || null; }
  function _isAdm(){ var u=_cu(); return !!(u && u.role==='admin'); }
  function _tierOf(user){
    try{
      var a = (window.ACCOUNTS||[]).find(function(x){ return x && x.user===user; });
      var uid = a && a.unitId;
      if(!uid){ var cu=_cu(); if(cu && cu.user===user) uid = cu.unitId; }
      var n = uid && window.UNIT_BY_ID ? window.UNIT_BY_ID[uid] : null;
      return n ? n.utype : '';
    }catch(e){ return ''; }
  }
  function _pick(cfg, user, tier, kind, k){
    var u = cfg.users[user], t = cfg.tiers[tier];
    if(u && u[kind] && u[kind][k] !== undefined) return u[kind][k];
    if(t && t[kind] && t[kind][k] !== undefined) return t[kind][k];
    return undefined;
  }
  function _pageLevel(cfg, user, tier, p){
    var v = _pick(cfg, user, tier, 'pages', p);
    return (v==='hide'||v==='view'||v==='edit') ? v : 'edit';
  }
  function _actOn(cfg, user, tier, a){
    var pl = _pageLevel(cfg, user, tier, a.p);
    if(pl==='hide') return false;
    if(!a.view && pl!=='edit') return false;
    var v = _pick(cfg, user, tier, 'actions', a.k);
    return v !== false;
  }

  // ── API dùng trong app ──
  window.permPage = function(p){
    var u=_cu(); if(!u || _isAdm()) return 'edit';
    return _pageLevel(PERM, u.user, _tierOf(u.user), p);
  };
  window.permAllow = function(k){
    var u=_cu(); if(!u || _isAdm()) return true;
    var a = ACTIONS.find(function(x){ return x.k===k; }); if(!a) return true;
    return _actOn(PERM, u.user, _tierOf(u.user), a);
  };
  function _deny(){
    try{ toast('🔒 Tài khoản của bạn không được phân quyền dùng chức năng này.','var(--danger)'); }catch(e){ _swallow(e); }
  }

  // ── Bọc hàm hành động & hàm cổng sửa có sẵn ──
  ACTIONS.forEach(function(a){
    (a.fns||[]).forEach(function(fn){
      var orig = window[fn];
      if(typeof orig!=='function' || orig._perm) return;
      var isAsync = orig.constructor && orig.constructor.name==='AsyncFunction';
      var w = function(){
        if(!window.permAllow(a.k)){ _deny(); return isAsync ? Promise.resolve() : undefined; }
        return orig.apply(this, arguments);
      };
      w._perm = true; w._orig = orig; window[fn] = w;
    });
    (a.gate||[]).forEach(function(fn){
      var orig = window[fn];
      if(typeof orig!=='function' || orig._perm) return;
      var w = function(){ if(!window.permAllow(a.k)) return false; return orig.apply(this, arguments); };
      w._perm = true; w._orig = orig; window[fn] = w;
    });
  });

  // ── Ẩn nút của chức năng bị tắt ──
  var _st = document.createElement('style');
  _st.textContent = '.perm-off{display:none!important}'
    + '#perm-matrix table{border-collapse:collapse;font-size:12px;width:100%}'
    + '#perm-matrix th,#perm-matrix td{border-bottom:1px solid var(--border);padding:5px 6px;text-align:center;white-space:nowrap}'
    + '#perm-matrix th{position:sticky;top:0;background:#f8fafc!important;color:#1f2a3c!important;z-index:1;font-weight:700}'
    + '#perm-matrix td.l,#perm-matrix th.l{text-align:left;position:sticky;left:0;background:#fff;z-index:2}'
    + '#perm-matrix th.l{background:#f8fafc;z-index:3}'
    + '#perm-matrix tr.pg td{background:#f1f5f9;font-weight:700}#perm-matrix tr.pg td.l{background:#f1f5f9}'
    + '#perm-matrix td.act{padding-left:22px;color:#334155}'
    + '#perm-matrix select{font-size:12px;padding:3px 24px 3px 8px;min-width:72px;background-position:right 6px center}'
    + '#perm-matrix select.v-hide{color:#b91c1c}#perm-matrix select.v-view{color:#b45309}#perm-matrix select.v-edit{color:#15803d}'
    + '';
  document.head.appendChild(_st);

  var _denyRe = null, _scanT = 0;
  function _buildDenyRe(){
    var off = [];
    if(!_isAdm() && _cu()){
      ACTIONS.forEach(function(a){ if(!window.permAllow(a.k)) off = off.concat(a.fns||[]); });
    }
    _denyRe = off.length ? new RegExp('(^|[^\\w$.])(' + off.map(function(s){ return s.replace(/\$/g,'\\$'); }).join('|') + ')\\s*\\(') : null;
  }
  function _scan(){
    _scanT = 0;
    var els = document.querySelectorAll('button[onclick],a[onclick],label[onclick],.del-dd-item[onclick],[role="button"][onclick],.perm-off');
    for(var i=0;i<els.length;i++){
      var e = els[i], oc = e.getAttribute('onclick') || '';
      var off = !!(_denyRe && _denyRe.test(oc));
      if(off !== e.classList.contains('perm-off')) e.classList.toggle('perm-off', off);
    }
  }
  function _scanSoon(){ if(!_scanT) _scanT = setTimeout(_scan, 120); }
  try{ new MutationObserver(function(){ if(_denyRe || document.querySelector('.perm-off')) _scanSoon(); })
         .observe(document.body, {childList:true, subtree:true}); }catch(e){ _swallow(e); }

  // ── Áp dụng lên menu ──
  function _apply(){
    var u=_cu(); if(!u) return;
    _buildDenyRe(); _scan();
    if(_isAdm()) return;
    PAGES.forEach(function(p){
      var el = document.getElementById(p.sb); if(!el) return;
      if(window.permPage(p.k)==='hide') el.classList.add('perm-off'); else el.classList.remove('perm-off');
    });
    // Ẩn tiêu đề nhóm menu khi mọi mục trong nhóm đều ẩn
    document.querySelectorAll('.sidebar .sb-sec').forEach(function(sec){
      var n = sec.nextElementSibling, any = false, byPerm = false;
      while(n && !n.classList.contains('sb-sec') && n.classList.contains('sb-item')){
        if(n.classList.contains('perm-off')) byPerm = true;
        else if(n.style.display!=='none') any = true;
        n = n.nextElementSibling;
      }
      sec.classList.toggle('perm-off', byPerm && !any);   // chỉ ẩn tiêu đề nhóm khi do phân quyền
    });
    // Trang đang mở bị ẩn → chuyển sang trang đầu tiên còn được xem
    var act = document.querySelector('.page.active');
    var curK = act ? act.id.replace('page-','') : '';
    if(curK && window.permPage(curK)==='hide'){
      var first = PAGES.find(function(p){ var e=document.getElementById(p.sb); return e && e.style.display!=='none' && window.permPage(p.k)!=='hide'; });
      if(first) window.nav(first.k, document.getElementById(first.sb));
    }
  }
  window._permApply = _apply;

  var _loaded = false;
  async function _load(){
    try{
      var v = (typeof _tkSettingsGet==='function') ? await _tkSettingsGet('permissions') : null;
      PERM = _norm(v);
    }catch(e){ console.warn('[permissions] tải lỗi', e); }
    _loaded = true; _apply();
  }
  window._permLoad = _load;

  // Gắn vào luồng sẵn có: hub hoá menu (gọi khi vào app và khi cây đơn vị về) + điều hướng
  var _origHub = window._regateHubUI;
  if(typeof _origHub==='function'){
    window._regateHubUI = function(){
      var r = _origHub.apply(this, arguments);
      try{ if(!_loaded) _load(); else _apply(); }catch(e){ _swallow(e); }
      return r;
    };
  }
  var _origNav = window.nav;
  window.nav = function(page, el){
    if(!_isAdm() && _cu() && window.permPage(page)==='hide'){ _deny(); return; }
    var r = _origNav.apply(this, arguments);
    if(page==='cd'){ try{ _permOpenEditor(); }catch(e){ console.warn('[permissions]', e); } }
    return r;
  };

  // ============================================================
  // TRÌNH CHỈNH (chỉ admin)
  // ============================================================
  function _tiers(){
    try{ return ROLES.map(function(r){ return {k:r.val, c:(r.label.split(' — ')[0]||r.val), n:r.label}; }); }
    catch(e){ return []; }
  }
  function _users(){
    var out = [], seen = {};
    (window.ACCOUNTS||[]).forEach(function(a){
      if(!a || !a.user || seen[a.user] || a.role==='admin') return; seen[a.user]=1;
      var n = a.unitId && window.UNIT_BY_ID ? window.UNIT_BY_ID[a.unitId] : null;
      out.push({u:a.user, name:(n&&n.name)||a.unit||a.name||a.user, tier:n?n.utype:''});
    });
    return out.sort(function(x,y){ return String(x.name).localeCompare(String(y.name),'vi'); });
  }
  function _tierCode(k){ var t=_tiers().find(function(x){return x.k===k;}); return t?t.c:'?'; }

  function _permOpenEditor(){
    if(!_isAdm() || !document.getElementById('card-perm')) return;
    var go = function(){ DRAFT = _clone(PERM); permTab(_tab); _status(''); };
    if(!_loaded) _load().then(go); else go();
  }
  function _status(t, c){ var s=document.getElementById('perm-status'); if(s){ s.textContent=t; s.style.color=c||'var(--muted)'; } }
  function _dirty(){ _status('● Có thay đổi chưa lưu', '#b45309'); }

  window.permTab = function(t){
    _tab = t;
    var a=document.getElementById('perm-tab-tier'), b=document.getElementById('perm-tab-user');
    [[a,'tier'],[b,'user']].forEach(function(x){ if(!x[0]) return; var on = x[1]===t;
      x[0].className = 'btn btn-sm ' + (on ? 'btn-primary' : 'btn-ghost'); });
    var bar=document.getElementById('perm-user-bar'); if(bar) bar.style.display = t==='user' ? 'flex' : 'none';
    if(t==='user') window.permFillUsers(); else window.permRender();
  };
  window.permFillUsers = function(){
    var sel=document.getElementById('perm-user-sel'); if(!sel) return;
    var q=(document.getElementById('perm-user-q')||{}).value||'';
    var nq = (typeof _normStr==='function') ? _normStr(q) : q.toLowerCase();
    var cur = sel.value;
    var list = _users().filter(function(x){
      if(!nq) return true;
      var s = x.name+' @'+x.u; s = (typeof _normStr==='function') ? _normStr(s) : s.toLowerCase();
      return s.indexOf(nq) >= 0;
    });
    sel.innerHTML = list.map(function(x){
      var has = DRAFT && DRAFT.users[x.u] ? ' ★' : '';
      return '<option value="'+_escH(x.u)+'">'+_escH(x.name)+' (@'+_escH(x.u)+') · '+_escH(_tierCode(x.tier))+has+'</option>';
    }).join('') || '<option value="">— không có tài khoản —</option>';
    if(cur && list.some(function(x){return x.u===cur;})) sel.value = cur;
    window.permRender();
  };

  function _lvSel(val, attrs, allowEdit, inherit){
    var h = '<select '+attrs+' class="v-'+(val||inherit||'edit')+'">';
    if(inherit) h += '<option value="">Theo cấp ('+LV[inherit]+')</option>';
    ['hide','view','edit'].forEach(function(v){
      if(v==='edit' && !allowEdit) return;
      h += '<option value="'+v+'"'+(val===v?' selected':'')+'>'+LV[v]+'</option>';
    });
    return h+'</select>';
  }
  function _actSel(val, attrs, inherit){
    var h = '<select '+attrs+'>';
    if(inherit!==undefined) h += '<option value="">Theo cấp ('+(inherit?'Bật':'Tắt')+')</option>';
    h += '<option value="1"'+(val===true?' selected':'')+'>Bật</option>';
    h += '<option value="0"'+(val===false?' selected':'')+'>Tắt</option>';
    return h+'</select>';
  }

  window.permRender = function(){
    var box=document.getElementById('perm-matrix'); if(!box || !DRAFT) return;
    var h = '<table><thead><tr><th class="l">Chức năng</th>';
    if(_tab==='tier'){
      var T = _tiers();
      T.forEach(function(t){ h += '<th title="'+_escH(t.n)+'">'+_escH(t.c)+'</th>'; });
      h += '</tr></thead><tbody>';
      PAGES.forEach(function(p){
        h += '<tr class="pg"><td class="l">'+_escH(p.n)+'</td>';
        T.forEach(function(t){
          var v = _pageLevel(DRAFT, '', t.k, p.k); if(p.noEdit && v==='edit') v='view';
          h += '<td>'+_lvSel(v, 'data-t="'+t.k+'" data-p="'+p.k+'" onchange="permSet(this)"', !p.noEdit)+'</td>';
        });
        h += '</tr>';
        ACTIONS.filter(function(a){ return a.p===p.k; }).forEach(function(a){
          h += '<tr><td class="l act">'+_escH(a.n)+(a.view?' <span style="color:var(--muted);font-size:10px">(mức Xem)</span>':'')+'</td>';
          T.forEach(function(t){
            var pl = _pageLevel(DRAFT, '', t.k, a.p);
            var usable = pl!=='hide' && (a.view || pl==='edit');
            var on = _pick(DRAFT, '', t.k, 'actions', a.k) !== false;
            h += '<td><input type="checkbox" data-t="'+t.k+'" data-a="'+a.k+'" onchange="permSet(this)"'+(on?' checked':'')
               + (usable?'':' disabled title="Trang đang ở mức '+LV[pl]+'"')+'></td>';
          });
          h += '</tr>';
        });
      });
    } else {
      var uSel=document.getElementById('perm-user-sel'); var user = uSel ? uSel.value : '';
      if(!user){ box.innerHTML='<div style="padding:14px;color:var(--muted);font-size:13px">Chọn một tài khoản để ghi đè quyền.</div>'; return; }
      var tier = _tierOf(user);
      h += '<th>Theo cấp '+_escH(_tierCode(tier))+'</th><th>Ghi đè cho @'+_escH(user)+'</th><th>Hiệu lực</th></tr></thead><tbody>';
      var ov = DRAFT.users[user] || {pages:{}, actions:{}};
      PAGES.forEach(function(p){
        var inh = _pageLevel(DRAFT, '\u0000', tier, p.k); if(p.noEdit && inh==='edit') inh='view';
        var val = ov.pages && ov.pages[p.k];
        var eff = _pageLevel(DRAFT, user, tier, p.k); if(p.noEdit && eff==='edit') eff='view';
        h += '<tr class="pg"><td class="l">'+_escH(p.n)+'</td><td>'+LV[inh]+'</td><td>'
           + _lvSel(val||'', 'data-u="'+_escH(user)+'" data-p="'+p.k+'" onchange="permSet(this)"', !p.noEdit, inh)
           + '</td><td>'+LV[eff]+'</td></tr>';
        ACTIONS.filter(function(a){ return a.p===p.k; }).forEach(function(a){
          var tOn = _pick(DRAFT, '\u0000', tier, 'actions', a.k) !== false;
          var av = ov.actions ? ov.actions[a.k] : undefined;
          var effOn = _actOn(DRAFT, user, tier, a);
          h += '<tr><td class="l act">'+_escH(a.n)+'</td><td>'+(tOn?'Bật':'Tắt')+'</td><td>'
             + _actSel(av, 'data-u="'+_escH(user)+'" data-a="'+a.k+'" onchange="permSet(this)"', tOn)
             + '</td><td style="color:'+(effOn?'#15803d':'#b91c1c')+'">'+(effOn?'✓ Dùng được':'✕ Không')+'</td></tr>';
        });
      });
    }
    box.innerHTML = h + '</tbody></table>';
  };

  window.permSet = function(el){
    if(!DRAFT) return;
    var t=el.getAttribute('data-t'), u=el.getAttribute('data-u'), p=el.getAttribute('data-p'), a=el.getAttribute('data-a');
    var bag = t ? (DRAFT.tiers[t] = DRAFT.tiers[t] || {}) : (DRAFT.users[u] = DRAFT.users[u] || {});
    bag.pages = bag.pages || {}; bag.actions = bag.actions || {};
    if(p){
      var v = el.value;
      if(t){ if(v==='edit' || (v==='view' && PAGES.find(function(x){return x.k===p;}).noEdit)) delete bag.pages[p]; else bag.pages[p]=v; }
      else { if(!v) delete bag.pages[p]; else bag.pages[p]=v; }
    } else if(a){
      if(el.type==='checkbox'){ if(el.checked) delete bag.actions[a]; else bag.actions[a]=false; }
      else { if(el.value==='') delete bag.actions[a]; else bag.actions[a] = (el.value==='1'); }
    }
    // dọn rỗng
    if(!Object.keys(bag.pages).length) delete bag.pages;
    if(!Object.keys(bag.actions).length) delete bag.actions;
    if(!Object.keys(bag).length){ if(t) delete DRAFT.tiers[t]; else delete DRAFT.users[u]; }
    _dirty();
    if(u){ var s=document.getElementById('perm-user-sel'); var i=s?s.selectedIndex:-1; window.permFillUsers(); if(s && i>=0) s.selectedIndex=i; window.permRender(); }
    else window.permRender();
  };
  window.permClearUser = function(){
    var s=document.getElementById('perm-user-sel'); if(!s || !s.value || !DRAFT) return;
    delete DRAFT.users[s.value]; _dirty(); window.permFillUsers();
  };
  window.permResetTiers = function(){
    if(!DRAFT) return;
    _confirmModal('Khôi phục mặc định', 'Bỏ toàn bộ phân quyền <b>theo cấp</b> về mặc định (mọi chức năng bật)?<br><span style="font-size:12px;color:var(--muted)">Ghi đè theo tài khoản giữ nguyên. Cần bấm “Lưu phân quyền” để áp dụng.</span>',
      function(){ DRAFT.tiers = {}; _dirty(); window.permRender(); });
  };
  window.permSave = async function(){
    if(!_isAdm()){ _deny(); return; }
    var b=document.getElementById('btn-save-perm'); if(b) b.disabled=true;
    _status('Đang lưu...');
    try{
      var val = {v:1, tiers:DRAFT.tiers, users:DRAFT.users, updatedAt:new Date().toISOString(), updatedBy:(_cu()||{}).user||''};
      await _tkSettingsPut('permissions', val);
      var back = await _tkSettingsGet('permissions');
      if(!back || JSON.stringify(back.tiers)!==JSON.stringify(val.tiers) || JSON.stringify(back.users)!==JSON.stringify(val.users))
        throw new Error('đọc lại không khớp');
      PERM = _norm(back); DRAFT = _clone(PERM);
      _status('✓ Đã lưu — áp dụng khi tài khoản đăng nhập / tải lại trang', '#15803d');
      try{ toast('✓ Đã lưu phân quyền chức năng'); }catch(e){ _swallow(e); }
    }catch(e){
      _status('✕ Lưu lỗi: '+String(e&&e.message||e).slice(0,100), 'var(--danger)');
      try{ toast('Lưu phân quyền lỗi: '+String(e&&e.message||e).slice(0,80),'var(--danger)'); }catch(e2){ _swallow(e2); }
    }
    if(b) b.disabled=false;
  };
})();
