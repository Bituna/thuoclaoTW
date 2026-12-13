// ════════════════════════════════════════════════════════════════════════
// PHÂN PHỐI THUỐC — bảng phân phối theo VĂN BẢN của kho tuyến trên (cần sql/12)
//   Hàng = đơn vị nhận, cột = thuốc, ô = số lượng phân phối trong quý (KHÔNG có lô / hạn).
//   Một quý có thể có nhiều văn bản; xem "Cộng cả quý" hoặc từng văn bản.
//   Đối chiếu 3 số cho từng đơn vị × thuốc trong quý:
//     PP  = số phân phối (cộng mọi văn bản gửi cho đơn vị)
//     KX  = kho đã khai xuất (tab Cấp phát thuốc) — chỉ so khi kho có khai
//     NH  = đơn vị đã nhập (cột Nhập tuyến trên / Nhập TW / Tỉnh cấp, cộng mọi lô, mọi tháng trong quý)
//   Chỉ CẢNH BÁO khi lệch — không tự sửa số của ai.
//   Đơn vị nhận: đánh dấu "đã nhận đủ" theo từng văn bản; gắn từng lô đã nhập với văn bản.
// ════════════════════════════════════════════════════════════════════════
var _PP = { year:null, q:null, issuer:null, docId:'all', docs:[], lines:[], recs:[], n1:{}, key:'', edit:null, missing:false, loading:false, allCols:false };

function _ppEsc(x){ return _escH(x); }
function _ppIsYear(){ return _PP.q === 'all'; }
function _ppPeriod(){ return _ppIsYear() ? String(_PP.year) : (_PP.year+'-Q'+_PP.q); }
function _ppPerLabel(){ return _ppIsYear() ? ('Cả năm '+_PP.year) : _keyToLabel(_PP.year+'-Q'+_PP.q); }
function _ppQKeys(){ return _ppIsYear() ? [1,2,3,4].map(function(q){ return _PP.year+'-Q'+q; }) : [_ppPeriod()]; }
function _ppMonths(){ var o = []; _ppQKeys().forEach(function(qk){ o = o.concat(_monthsOfQ(qk)).concat([qk]); }); return o; }
// Văn bản NHÁP: đang làm dở — chỉ kho lập bảng thấy, chưa tính vào đối chiếu. Ban hành xong đơn vị nhận mới thấy.
function _ppIsDraft(d){ return !!(d && d.status === 'draft'); }
function _ppCanEditDoc(d){ return !!(d && (isAdmin() || canWriteUnit(d.from_unit_id))); }
function _ppHd(extra){ return Object.assign({}, _supaHdr, {'Content-Type':'application/json'}, extra||{}); }
function _ppNum(v){ var n = parseInt(String(v==null?'':v).replace(/[.,\s]/g,''), 10); return (isNaN(n) || n<0) ? 0 : n; }
function _ppIn(ids){ return 'in.('+ids.map(function(x){ return '"'+x+'"'; }).join(',')+')'; }

// Kho được lập bảng: mọi node CÓ đơn vị trực thuộc mà tài khoản nhìn thấy, cộng các tuyến trên của tài khoản
// (để đơn vị nhận xem được bảng tuyến trên phân cho mình).
function _ppIssuers(){
  var out = [], seen = {};
  var push = function(u){ if(u && !seen[u.id] && (_UNIT_CHILDREN[u.id]||[]).length){ seen[u.id]=1; out.push(u); } };
  UNITS_TREE.forEach(function(u){ if(u.active!==false && (isAdmin() || canViewUnit(u.id))) push(u); });
  if(!isAdmin() && currentUser && currentUser.unitId){
    var u = UNIT_BY_ID[currentUser.unitId], g = 0;
    while(u && u.parent_id && g++<20){ u = UNIT_BY_ID[u.parent_id]; push(u); }
  }
  out.sort(function(a,b){ return String(a.path).localeCompare(String(b.path),'vi'); });
  return out;
}
function _ppCanEdit(){ return !!(_PP.issuer && (isAdmin() || canWriteUnit(_PP.issuer))); }
// Đơn vị có thể nhận từ kho lập bảng: đơn vị trực thuộc; riêng Kho toàn quốc thêm các tỉnh dưới từng kho miền
// (TW có đợt chia thẳng tới tỉnh, có đợt giao tổng cho kho miền). Dòng đầu: kho riêng của chính kho lập bảng.
function _ppGroups(issuerId){
  var me = UNIT_BY_ID[issuerId]; if(!me) return [];
  var byPath = function(a,b){ return String(a.path).localeCompare(String(b.path),'vi'); };
  var kids = (_UNIT_CHILDREN[issuerId]||[]).filter(function(u){ return u.active!==false; }).sort(byPath);
  var groups = [];
  if(me.utype === 'kho_tq'){
    // Miền KHÔNG phải dòng nhập số: mỗi miền là 1 nhóm các tỉnh, cuối nhóm có dòng "Cộng miền" tự tính.
    var direct = [];   // đơn vị trực thuộc TW không phải kho miền, hoặc kho miền chưa có tỉnh nào
    kids.forEach(function(k){
      var gk = (k.utype==='kho_mien') ? (_UNIT_CHILDREN[k.id]||[]).filter(function(u){ return u.active!==false; }).sort(byPath) : [];
      if(gk.length) groups.push({label:(_displayUnit(k.name)||k.name), units:gk, sub:true});
      else direct.push(k);
    });
    if(direct.length) groups.push({label:'Đơn vị trực thuộc Trung ương', units:direct});
  } else groups.push({label:'Đơn vị trực thuộc', units:kids});
  return groups;
}
function _ppUnitLabel(u, self){ return self ? ('Kho riêng · '+(_displayUnit(u.name)||u.name)) : (_unitDistinctName(u) || u.name); }
function _ppCanSeeUnit(id){ return isAdmin() || canViewUnit(id); }
// Đơn vị tính của thuốc theo Danh mục thuốc (viên / lọ / ống / gói…); danh mục chưa ghi thì coi là viên như các bảng khác.
function _ppDvt(drug){
  var nd = _normStr(drug), v = '';
  for(var i=0;i<(catalogData||[]).length;i++){ var c = catalogData[i]; if(c.unit_dose && _normStr(c.drug)===nd){ v = c.unit_dose; break; } }
  return String(v || 'Viên').toLowerCase();
}
function _ppDrugs(){
  var seen = {}, out = [];
  (catalogData||[]).forEach(function(c){ var k=_normStr(c.drug); if(c.drug && !seen[k]){ seen[k]=1; out.push(c.drug); } });
  (_PP.lines||[]).forEach(function(l){ var k=_normStr(l.drug); if(l.drug && !seen[k]){ seen[k]=1; out.push(l.drug); } });
  return out;
}

// ── Mở trang ──
function ppOpen(){
  var yEl = document.getElementById('pp-year'), qEl = document.getElementById('pp-q'), iEl = document.getElementById('pp-issuer');
  if(!yEl) return;
  if(!_PP.year){
    var now = new Date(), gp = null; try{ gp = getSelectedPeriod(); }catch(e){ _swallow(e); }
    _PP.year = (gp && gp.year) ? String(gp.year) : String(now.getFullYear());
    _PP.q = (gp && gp.type==='quarter') ? gp.q : ((gp && gp.type==='month') ? Math.floor((parseInt(String(gp.val).slice(5,7),10)-1)/3)+1 : Math.floor(now.getMonth()/3)+1);
  }
  var y0 = new Date().getFullYear(), ys = [];
  for(var y=y0+1; y>=y0-4; y--) ys.push(y);
  if(ys.indexOf(parseInt(_PP.year,10))<0) ys.push(parseInt(_PP.year,10));
  yEl.innerHTML = ys.map(function(y){ return '<option value="'+y+'"'+(String(y)===String(_PP.year)?' selected':'')+'>'+y+'</option>'; }).join('');
  qEl.value = String(_PP.q);
  var iss = _ppIssuers();
  if(!_PP.issuer || !iss.some(function(u){ return u.id===_PP.issuer; })){
    var def = null;
    if(isAdmin()) def = iss.filter(function(u){ return u.utype==='kho_tq'; })[0] || iss[0];
    else {
      var mine = currentUser && currentUser.unitId;
      def = iss.filter(function(u){ return u.id===mine; })[0];
      if(!def && mine && UNIT_BY_ID[mine]) def = iss.filter(function(u){ return u.id===UNIT_BY_ID[mine].parent_id; })[0];
      def = def || iss[0];
    }
    _PP.issuer = def ? def.id : null;
  }
  iEl.innerHTML = iss.map(function(u){
    var dep = Math.max(0, String(u.path||'').split('/').length-2), pad = new Array(dep+1).join('  ');
    return '<option value="'+_ppEsc(u.id)+'"'+(u.id===_PP.issuer?' selected':'')+'>'+pad+_ppEsc(_unitDistinctName(u)||u.name)+'</option>'; }).join('')
    || '<option value="">(không có kho nào)</option>';
  ppReload(true);
}
function ppSetFilter(){
  _PP.year = document.getElementById('pp-year').value;
  var _qv = document.getElementById('pp-q').value; _PP.q = (_qv === 'all') ? 'all' : parseInt(_qv, 10);
  _PP.issuer = document.getElementById('pp-issuer').value || null;
  _PP.docId = 'all'; _PP.edit = null;
  ppReload(true);
}

// ── Tải dữ liệu quý: văn bản + dòng phân phối + ghi nhận + số đơn vị đã nhập (n1) ──
async function ppReload(force){
  var root = document.getElementById('pp-root'); if(!root) return;
  if(!_supaOnline){ root.innerHTML = '<div class="pp-empty">Cần kết nối máy chủ để xem bảng phân phối.</div>'; return; }
  var key = _ppPeriod()+'|'+(_PP.issuer||'');
  if(!force && _PP.key === key && !_PP.loading){ ppRender(); return; }
  _PP.loading = true; _PP.key = key;
  root.innerHTML = '<div class="pp-empty">Đang tải bảng phân phối '+_ppEsc(_ppPerLabel())+'…</div>';
  try{
    var r = await fetch(SUPA_URL+'/rest/v1/pp_docs?period='+(_ppIsYear() ? ('like.'+_PP.year+'-Q*') : ('eq.'+encodeURIComponent(_ppPeriod())))+'&select=*&order=ngay_vb.asc,created_at.asc', {headers:_supaHdr, cache:'no-store'});
    if(!r.ok){
      var t = ''; try{ t = await r.text(); }catch(e){ _swallow(e); }
      _PP.missing = (r.status===404 || /PGRST205|PGRST204|42P01|does not exist|Could not find the table/i.test(t));
      _PP.loading = false;
      root.innerHTML = '<div class="pp-empty">'+(_PP.missing
        ? '⚠ Máy chủ chưa có bảng phân phối. Quản trị viên cần chạy file <b>sql/12_phan_phoi_thuoc.sql</b> trong Supabase rồi tải lại trang.'
        : 'Không tải được bảng phân phối (HTTP '+r.status+').')+'</div>';
      ppRenderTools(); return;
    }
    _PP.missing = false;
    _PP.docs = (await r.json()).filter(function(d){ return !_ppIsDraft(d) || _ppCanEditDoc(d); });
    _PP.docs.sort(function(a,b){ return String(a.period).localeCompare(String(b.period)) || String(a.ngay_vb||'9999').localeCompare(String(b.ngay_vb||'9999')) || String(a.created_at||'').localeCompare(String(b.created_at||'')); });
    _PP.lines = []; _PP.recs = [];
    var ids = _PP.docs.map(function(d){ return d.id; });
    if(ids.length){
      var rs = await Promise.all([
        fetch(SUPA_URL+'/rest/v1/pp_lines?doc_id='+_ppIn(ids)+'&select=*', {headers:_supaHdr, cache:'no-store'}),
        fetch(SUPA_URL+'/rest/v1/pp_receipts?doc_id='+_ppIn(ids)+'&select=*', {headers:_supaHdr, cache:'no-store'})
      ]);
      _PP.lines = rs[0].ok ? await rs[0].json() : [];
      _PP.recs  = rs[1].ok ? await rs[1].json() : [];
    }
    await _ppLoadN1();
  }catch(e){
    _PP.loading = false;
    root.innerHTML = '<div class="pp-empty">Không tải được bảng phân phối: '+_ppEsc((e&&e.message)||e)+'</div>'; return;
  }
  _PP.loading = false;
  if(_PP.docId !== 'all' && !_PP.docs.some(function(d){ return d.id===_PP.docId; })) _PP.docId = 'all';
  ppRender();
}
// Số đơn vị ĐÃ NHẬP: cột Nhập tuyến trên (n1) trong báo cáo của các đơn vị có trong bảng, 3 tháng của quý + kỳ quý (Hàng 1)
async function _ppLoadN1(){
  _PP.n1 = {};
  var ids = {};
  _ppGroups(_PP.issuer).forEach(function(g){ g.units.forEach(function(u){ if(!g.self && _ppCanSeeUnit(u.id)) ids[u.id]=1; }); });
  (_PP.lines||[]).forEach(function(l){ if(_ppCanSeeUnit(l.to_unit_id) && l.to_unit_id !== _PP.issuer) ids[l.to_unit_id]=1; });
  Object.keys((typeof _PP_ADD!=='undefined' && _PP_ADD[_PP.issuer]) || {}).forEach(function(id){ if(_ppCanSeeUnit(id)) ids[id]=1; });
  var list = Object.keys(ids); if(!list.length) return;
  var chunks = []; for(var i=0;i<list.length;i+=60) chunks.push(list.slice(i,i+60));
  var jobs = [];
  _ppMonths().forEach(function(per){ chunks.forEach(function(ch){ jobs.push(_fetchPeriodFromCloud(per, {unitIds:ch})); }); });
  var res = await Promise.all(jobs);
  res.forEach(function(rows){ (rows||[]).forEach(function(r){
    var q = Number(r.n1)||0; if(q<=0 || r._agg) return;
    var uid = _rowUid(r); if(!uid) return;
    var k = uid+'|'+_normStr(r.drug), o = _PP.n1[k] || (_PP.n1[k] = {sum:0, lots:[]});
    o.sum += q; o.lots.push({period:r.bcMonth||r.period||'', lot:r.lot||'', exp:r.exp||'', qty:q});
  }); });
}

// ── Tính toán ──
function _ppIssuerDocs(){
  var mine = _PP.docs.filter(function(d){ return d.from_unit_id === _PP.issuer; });
  if(_ppCanEdit()) return mine;
  return mine.filter(function(d){ return _PP.lines.some(function(l){ return l.doc_id===d.id && _ppCanSeeUnit(l.to_unit_id); }); });
}
function _ppDocById(id){ return _PP.docs.filter(function(d){ return d.id===id; })[0] || null; }
function _ppDocLabel(d){ return ((_ppIsYear() && d.period) ? ('Q'+String(d.period).slice(-1)+' · ') : '')+(d.so_vb ? ('VB '+d.so_vb) : 'VB (chưa ghi số)')+(d.ngay_vb ? ' · '+_fmtDate(d.ngay_vb) : ''); }
// Số phân phối cho 1 đơn vị × thuốc: scope 'view' = văn bản đang xem; 'issuer' = mọi VB của kho đang xem; 'all' = mọi kho
function _ppQty(unitId, drug, scope){
  var nd = _normStr(drug), s = 0;
  var docOk = {};
  _PP.docs.forEach(function(d){
    // văn bản nháp chỉ tính khi đang mở đúng văn bản đó — không cộng vào tổng quý / đối chiếu
    if(_ppIsDraft(d) && !(scope==='view' && _PP.docId===d.id)) return;
    if(scope==='all') docOk[d.id]=1;
    else if(d.from_unit_id === _PP.issuer && (scope==='issuer' || _PP.docId==='all' || d.id===_PP.docId)) docOk[d.id]=1;
  });
  _PP.lines.forEach(function(l){ if(docOk[l.doc_id] && l.to_unit_id===unitId && _normStr(l.drug)===nd) s += Number(l.qty)||0; });
  return s;
}
function _ppKX(unitId, drug){
  var u = UNIT_BY_ID[unitId]; if(!u) return 0;
  var nd = _normStr(drug), ms = {}, s = 0; _ppMonths().forEach(function(m){ ms[m]=1; });
  (capPhatData||[]).forEach(function(r){ if(ms[r.bcMonth] && r.unit===u.name && _normStr(r.drug)===nd) s += Number(r.qty)||0; });
  return s;
}
function _ppNH(unitId, drug){ var o = _PP.n1[unitId+'|'+_normStr(drug)]; return o ? o.sum : 0; }
function _ppLinked(docId, unitId, drug){
  var nd = _normStr(drug), s = 0;
  _PP.recs.forEach(function(x){ if(x.kind==='link' && x.doc_id===docId && x.unit_id===unitId && _normStr(x.drug)===nd) s += Number(x.qty)||0; });
  return s;
}
function _ppDone(docId, unitId){ return _PP.recs.filter(function(x){ return x.kind==='done' && x.doc_id===docId && x.unit_id===unitId; })[0] || null; }
// Trạng thái đối chiếu cả quý của 1 ô
function _ppCmp(unitId, drug, self){
  var ppAll = _ppQty(unitId, drug, 'all'), kx = _ppKX(unitId, drug), nh = _ppNH(unitId, drug);
  if(self) return {st:'na', ppAll:ppAll, kx:kx, nh:nh};
  var st = (ppAll===0 && nh===0) ? 'none' : (nh===0 ? 'wait' : ((ppAll===nh && (kx===0 || kx===nh)) ? 'ok' : 'bad'));
  return {st:st, ppAll:ppAll, kx:kx, nh:nh};
}

// ── Vẽ ──
function ppRenderTools(){
  var el = document.getElementById('pp-tools'); if(!el) return;
  var can = _ppCanEdit() && !_PP.missing, one = (_PP.docId !== 'all'), ed = !!_PP.edit;
  var b = function(lbl, fn, cls, show){ return show ? '<button class="btn '+cls+'" style="font-size:12px;padding:7px 12px;border-radius:10px" onclick="'+fn+'">'+lbl+'</button>' : ''; };
  el.innerHTML = b('＋ Văn bản mới', 'ppDocForm()', 'btn-primary', can && !ed)
    + b('✎ Sửa số liệu', 'ppEditStart()', 'btn-outline', can && one && !ed && (_ppDocById(_PP.docId)||{}).status !== 'issued')
    + b('＋ Thêm đơn vị', 'ppAddUnit()', 'btn-outline', ed)
    + b('💾 Lưu bảng', 'ppEditSave()', 'btn-success', ed)
    + b('Hủy sửa', 'ppEditCancel()', 'btn-outline', ed)
    + b('⬆ Tải Excel', "document.getElementById('pp-file').click()", 'btn-outline', can && one)
    + b('⬇ File mẫu', 'ppTemplate()', 'btn-outline', can)
    + b('⬇ Xuất Excel', 'ppExport()', 'btn-outline', !_PP.missing && !ed)
    + b('🖨 In bảng', 'ppPrintForm()', 'btn-outline', !_PP.missing && !ed);
}
function ppPickDoc(id){ if(_PP.edit){ toast('Đang sửa bảng — Lưu hoặc Hủy sửa trước','var(--warning)'); return; } _PP.docId = id; ppRender(); }

function ppRender(){
  var root = document.getElementById('pp-root'); if(!root || _PP.missing) return;
  ppRenderTools();
  var issuer = UNIT_BY_ID[_PP.issuer];
  if(!issuer){ root.innerHTML = '<div class="pp-empty">Không có kho nào để xem bảng phân phối.</div>'; return; }
  var docs = _ppIssuerDocs(), ed = _PP.edit, one = (_PP.docId !== 'all'), curDoc = one ? _ppDocById(_PP.docId) : null;
  var myUnit = currentUser && currentUser.unitId;

  // 1) Danh sách văn bản
  var h = '<div class="pp-docs"><button class="pp-chip'+(!one?' act':'')+'" onclick="ppPickDoc(\'all\')">Σ Cộng '+(_ppIsYear()?'cả năm':'cả quý')+' ('+docs.filter(function(d){ return !_ppIsDraft(d); }).length+' văn bản)</button>'
    + docs.map(function(d){ return '<button class="pp-chip'+(d.id===_PP.docId?' act':'')+(_ppIsDraft(d)?' dr':'')+'" onclick="ppPickDoc(\''+d.id+'\')" title="'+_ppEsc(d.title||'')+'">'+_ppEsc(_ppDocLabel(d))+(_ppIsDraft(d)?' · NHÁP':'')+'</button>'; }).join('')
    + '</div>';
  if(!one && docs.length && _ppCanEdit()) h += '<div class="pp-docinfo" style="background:#fffbeb;border-color:#fde68a"><div>✎ Muốn <b>nhập hoặc sửa số</b>: bấm vào một văn bản ở trên rồi bấm <b>Sửa số liệu</b>. Văn bản đang làm dở được lưu ở dạng <b>NHÁP</b> — sửa tiếp bất cứ lúc nào; xong thì bấm <b>Ban hành</b>.</div></div>';
  if(curDoc){
    var dn = (myUnit && myUnit !== _PP.issuer) ? _ppDone(curDoc.id, myUnit) : null;
    var hasMine = myUnit && _PP.lines.some(function(l){ return l.doc_id===curDoc.id && l.to_unit_id===myUnit; });
    var isDr = _ppIsDraft(curDoc);
    h += '<div class="pp-docinfo"'+(isDr?' style="background:#fffbeb;border-color:#fde68a"':'')+'><div>'+(isDr?'<span class="pp-tag" style="background:#fde68a;color:#854d0e;margin-right:6px">NHÁP — đang làm dở, đơn vị nhận chưa thấy</span>':(curDoc.status==='issued'?'<span class="pp-tag ok" style="margin-right:6px">Đã ban hành</span>':''))
      + '<b>'+_ppEsc(_ppDocLabel(curDoc))+'</b>'+(curDoc.title?' — '+_ppEsc(curDoc.title):'')
      + (curDoc.note?'<div style="color:#64748b;margin-top:2px">Ghi chú: '+_ppEsc(curDoc.note)+'</div>':'')+'</div><div style="display:flex;gap:6px;flex-wrap:wrap">'
      + (hasMine && !isAdmin() ? (dn
          ? '<span class="pp-tag ok">✓ Đơn vị đã nhận đủ'+(dn.received_date?' ngày '+_fmtDate(dn.received_date):'')+'</span><button class="pp-mini" onclick="ppMarkDone(\''+curDoc.id+'\',\''+myUnit+'\',false)">Bỏ đánh dấu</button>'
          : '<button class="pp-mini pri" onclick="ppMarkDone(\''+curDoc.id+'\',\''+myUnit+'\',true)">✓ Đánh dấu đã nhận đủ văn bản này</button>') : '')
      + (_ppCanEdit() && !ed ? ((isDr ? '<button class="pp-mini pri" onclick="ppEditStart()">✎ Sửa số liệu</button><button class="pp-mini" style="background:#16a34a;color:#fff;border-color:#16a34a" onclick="ppDocStatus(\''+curDoc.id+'\',\'issued\')">✓ Ban hành</button>'
                                         : (curDoc.status==='issued' ? '<button class="pp-mini" onclick="ppDocStatus(\''+curDoc.id+'\',\'draft\')">↺ Mở lại để sửa</button>' : '<button class="pp-mini pri" onclick="ppEditStart()">✎ Sửa số liệu</button>'))
          + '<button class="pp-mini" onclick="ppDocForm(\''+curDoc.id+'\')">Sửa thông tin VB</button><button class="pp-mini dng" onclick="ppDocDelete(\''+curDoc.id+'\')">Xóa VB</button>') : '')
      + '</div></div>';
  }
  // Đơn vị vừa là kho lập bảng vừa là nơi nhận: nhắc có văn bản tuyến trên phân cho mình
  if(myUnit && !isAdmin()){
    var inc = {};
    _PP.lines.forEach(function(l){ var d0 = _ppDocById(l.doc_id); if(d0 && l.to_unit_id===myUnit && d0.from_unit_id!==_PP.issuer) inc[d0.from_unit_id] = (inc[d0.from_unit_id]||0)+1; });
    Object.keys(inc).forEach(function(fid){
      var nDoc = _PP.docs.filter(function(d){ return d.from_unit_id===fid && _PP.lines.some(function(l){ return l.doc_id===d.id && l.to_unit_id===myUnit; }); }).length;
      h = '<div class="pp-docinfo" style="background:#eff6ff;border-color:#bfdbfe"><div>📩 <b>'+_ppEsc(_displayUnit(unitNameById(fid))||unitNameById(fid))+'</b> có <b>'+nDoc+' văn bản</b> phân thuốc cho đơn vị bạn trong '+_ppEsc(_ppPerLabel())+'.</div>'
        + '<button class="pp-mini pri" onclick="document.getElementById(\'pp-issuer\').value=\''+fid+'\';ppSetFilter()">Xem bảng đó</button></div>' + h;
    });
  }
  if(!docs.length){
    root.innerHTML = h + '<div class="pp-empty">'+_ppEsc(_displayUnit(issuer.name)||issuer.name)+' chưa có văn bản phân phối nào trong '+_ppEsc(_ppPerLabel())+'.'
      + (_ppCanEdit() ? ' Bấm <b>＋ Văn bản mới</b> để bắt đầu.' : '')+'</div>';
    return;
  }

  // 2) Hàng (đơn vị) và cột (thuốc)
  var groups = _ppShownGroups();   // chỉ đơn vị người làm đã thêm / đã có số — tự gom theo miền
  var drugs = _ppDrugs();
  var hasQty = function(u, d){ return ed ? (ed.v[u.id+'|'+_normStr(d)]>0) : (_ppQty(u.id, d, 'view')>0); };
  var cols = (ed || _PP.allCols) ? drugs : drugs.filter(function(d){ return groups.some(function(g){ return g.units.some(function(u){ return _ppCanSeeUnit(u.id) && hasQty(u,d); }); }); });
  if(!cols.length) cols = drugs;

  var TH = 'position:sticky;top:0;z-index:2;background:#1a5276;color:#fff;border-right:1px solid #244359;font-size:11px;font-weight:700;';
  var t = '<table class="pp-tbl"><thead><tr><th style="'+TH+'width:38px;padding:6px 4px">Stt</th><th style="'+TH+'left:0;z-index:3;text-align:left;min-width:200px;padding:6px 8px">Tỉnh / Đơn vị</th>';
  cols.forEach(function(d){ t += '<th style="'+TH+'padding:8px 6px;vertical-align:middle;min-width:96px;max-width:130px"><div class="pp-vh">'+_ppEsc(d)+'</div><div style="font-weight:400;opacity:.85;margin-top:2px;text-align:center">('+_ppEsc(_ppDvt(d))+')</div></th>'; });
  t += '</tr></thead><tbody>';
  var stt = 0, colTot = cols.map(function(){ return 0; }), nBad = 0, nOk = 0, nWait = 0, nRow = 0;
  groups.forEach(function(g){
    var us = g.units.filter(function(u){
      if(!_ppCanSeeUnit(u.id)) return false;
      return ed ? true : cols.some(function(d){ return hasQty(u,d); });
    });
    if(!us.length) return;
    var gi = groups.indexOf(g), subTot = cols.map(function(){ return 0; });
    t += '<tr><td colspan="'+(cols.length+2)+'" class="pp-grp">'+_ppEsc(g.label)+'</td></tr>';
    us.forEach(function(u){
      stt++; nRow++;
      t += '<tr><td class="pp-c" style="color:#64748b">'+stt+'</td><td class="pp-u">'+_ppEsc(_ppUnitLabel(u, g.self))
        + ((one && !ed && !g.self && _ppDone(_PP.docId, u.id)) ? ' <span class="pp-tag ok" title="Đơn vị đã đánh dấu nhận đủ văn bản này">✓ đã nhận</span>' : '')+'</td>';
      cols.forEach(function(d, j){
        if(ed){
          var k = u.id+'|'+_normStr(d), v = ed.v[k]||0; colTot[j] += v; subTot[j] += v;
          t += '<td class="pp-n"><input class="pp-inp" inputmode="numeric" value="'+(v?v:'')+'" data-k="'+_ppEsc(k)+'" data-j="'+j+'" data-g="'+gi+'" oninput="ppEditInput(this)"></td>';
          return;
        }
        var q = _ppQty(u.id, d, 'view'); colTot[j] += q; subTot[j] += q;
        var c = _ppCmp(u.id, d, g.self), cls = '', mark = '', tip = '';
        if(!one){
          if(c.st==='ok'){ cls=' ok'; mark=' ✓'; nOk++; } else if(c.st==='bad'){ cls=' bad'; mark=' ⚠'; nBad++; } else if(c.st==='wait' && c.ppAll>0){ cls=' wait'; nWait++; }
          tip = g.self ? 'Kho riêng — không đối chiếu' : ('Phân phối: '+fmtNum(c.ppAll)+' · Kho khai xuất: '+(c.kx?fmtNum(c.kx):'chưa khai')+' · Đơn vị đã nhập: '+fmtNum(c.nh)
              + (c.st==='bad' ? ' · LỆCH '+fmtNum(c.nh-c.ppAll) : (c.st==='ok' ? ' · khớp' : (c.st==='wait' ? ' · đơn vị chưa nhập' : ''))));
        } else if(q>0 && !g.self){
          var lk = _ppLinked(_PP.docId, u.id, d);
          if(lk===q){ cls=' ok'; mark=' ✓'; } else if(lk>0){ cls=' bad'; mark=' ⚠'; }
          tip = 'Văn bản này phân: '+fmtNum(q)+' · Đơn vị đã ghi nhận theo văn bản này: '+fmtNum(lk);
        }
        var show = (q>0 || c.st==='bad');
        t += '<td class="pp-n'+cls+'" title="'+_ppEsc(tip)+'" '+(show && !g.self ? 'onclick="ppDetail(\''+u.id+'\','+j+')" style="cursor:pointer"' : '')+'>'+(q>0 ? fmtNum(q) : (c.st==='bad' && !one ? '0' : '-'))+mark+'</td>';
      });
      t += '</tr>';
    });
    if(g.sub) t += '<tr class="pp-sub"><td></td><td class="pp-u">Cộng '+_ppEsc(g.label)+'</td>'
      + subTot.map(function(v, j){ return '<td class="pp-n" id="pp-sub-'+gi+'-'+j+'">'+(v?fmtNum(v):'-')+'</td>'; }).join('')+'</tr>';
  });
  if(!nRow) t += '<tr><td colspan="'+(cols.length+2)+'" style="padding:22px;text-align:center;color:#64748b;font-weight:500">'
    + (ed ? 'Chưa có đơn vị nào trong bảng. Bấm <b>＋ Thêm đơn vị</b> để chọn đơn vị nhận — phần mềm tự xếp đơn vị vào đúng miền.' : 'Văn bản này chưa có số liệu.')+'</td></tr>';
  t += '<tr class="pp-tot"><td></td><td class="pp-u">TỔNG CỘNG</td>'+colTot.map(function(v, j){ return '<td class="pp-n" id="pp-tot-'+j+'">'+(v?fmtNum(v):'-')+'</td>'; }).join('')+'</tr></tbody></table>';
  window._ppCols = cols;

  var cap = '<div class="pp-cap"><b>BẢNG PHÂN PHỐI THUỐC CHƯƠNG TRÌNH CHỐNG LAO — '+_ppEsc(_ppPerLabel().toUpperCase())+'</b>'
    + '<div>Kho lập bảng: <b>'+_ppEsc(_displayUnit(issuer.name)||issuer.name)+'</b> · '+(one ? _ppEsc(_ppDocLabel(curDoc)) : ('cộng '+docs.filter(function(d){ return !_ppIsDraft(d); }).length+' văn bản đã ban hành'))
    + (ed ? ' · <span style="color:#b45309;font-weight:700">ĐANG SỬA — gõ số vào ô rồi bấm Lưu bảng</span>' : '')+'</div></div>';
  var leg = ed ? '<div class="pp-leg"><button class="pp-mini pri" onclick="ppAddUnit()">＋ Thêm đơn vị khác vào bảng</button><span style="color:#64748b">Bảng chỉ gồm các đơn vị bạn thêm vào; phần mềm tự gom theo miền. Dòng không có số sẽ tự ẩn sau khi lưu.</span>'
    + '<span style="flex-basis:100%;color:#64748b">💊 Cột thuốc và đơn vị tính (viên / lọ / ống…) lấy từ <b>Danh mục thuốc</b>. Cần thêm thuốc mới hoặc sửa đơn vị tính: <button class="pp-mini" onclick="ppGoCatalog()">mở Danh sách thuốc</button> — thêm xong quay lại đây là có cột mới. Cột không có số sẽ tự ẩn khi xem và khi in.</span></div>' : '<div class="pp-leg">'
    + (!one ? '<span><i style="background:#dcfce7"></i>Khớp: phân phối = đơn vị đã nhập ('+nOk+')</span><span><i style="background:#fee2e2"></i>Lệch ('+nBad+')</span><span><i style="background:#fef9c3"></i>Đơn vị chưa nhập ('+nWait+')</span>'
              + '<span style="color:#64748b">Số đơn vị nhập = cột Nhập tuyến trên, cộng mọi lô trong 3 tháng của quý. Bấm vào ô để xem từng văn bản, từng lô.</span>'
            : '<span><i style="background:#dcfce7"></i>Đơn vị đã ghi nhận đủ theo văn bản này</span><span><i style="background:#fee2e2"></i>Ghi nhận chưa đủ / vượt</span><span style="color:#64748b">Đối chiếu số lượng theo cả quý: chọn "Σ Cộng cả quý".</span>')
    + '<label style="margin-left:auto;cursor:pointer"><input type="checkbox" '+(_PP.allCols?'checked':'')+' onchange="_PP.allCols=this.checked;ppRender()" style="vertical-align:middle"> Hiện mọi thuốc trong danh mục</label></div>';
  root.innerHTML = h + cap + '<div class="pp-wrap">'+t+'</div>' + leg;
}

// ── Văn bản: tạo / sửa / xóa ──
function ppDocForm(id){
  var d = id ? _ppDocById(id) : null, issuer = UNIT_BY_ID[_PP.issuer];
  var old = document.getElementById('pp_ov'); if(old) old.remove();
  var ov = document.createElement('div'); ov.id='pp_ov'; ov.className='app-popup';
  ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:999999;display:flex;align-items:center;justify-content:center';
  var F='width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;margin:3px 0 10px';
  ov.innerHTML = '<div onclick="event.stopPropagation()" style="background:#fff;border-radius:14px;width:min(460px,94vw);padding:18px 20px;box-shadow:0 20px 60px rgba(0,0,0,.3)">'
    + '<div style="font-size:15px;font-weight:800;color:#1e293b;margin-bottom:4px">'+(d?'Sửa thông tin văn bản':'Văn bản phân phối mới')+'</div>'
    + '<div style="font-size:12px;color:#64748b;margin-bottom:12px">'+_ppEsc(_displayUnit(issuer.name)||issuer.name)+' · '+_ppEsc(_ppPerLabel())+'</div>'
    + '<label style="font-size:12px;font-weight:700;color:#475569">Số văn bản</label><input id="pp-f-so" style="'+F+'" placeholder="vd 2014/BVPTƯ-DAPCL" value="'+_ppEsc(d?d.so_vb:'')+'">'
    + '<label style="font-size:12px;font-weight:700;color:#475569">Thuộc quý</label><select id="pp-f-q" style="'+F+'">'
      + [1,2,3,4].map(function(q){ var cur = d ? parseInt(String(d.period).slice(-1),10) : (_ppIsYear() ? (Math.floor(new Date().getMonth()/3)+1) : _PP.q); return '<option value="'+q+'"'+(q===cur?' selected':'')+'>Quý '+q+' / '+_PP.year+'</option>'; }).join('')+'</select>'
    + '<label style="font-size:12px;font-weight:700;color:#475569">Ngày văn bản</label><input id="pp-f-ngay" type="date" style="'+F+'" value="'+_ppEsc(d&&d.ngay_vb?String(d.ngay_vb).slice(0,10):'')+'">'
    + '<label style="font-size:12px;font-weight:700;color:#475569">Tiêu đề / phạm vi</label><input id="pp-f-title" style="'+F+'" placeholder="vd Dành cho các tỉnh thuộc khu vực miền Bắc" value="'+_ppEsc(d?d.title:'')+'">'
    + '<label style="font-size:12px;font-weight:700;color:#475569">Ghi chú</label><input id="pp-f-note" style="'+F+'" value="'+_ppEsc(d?d.note:'')+'">'
    + '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:4px"><button class="btn btn-outline" style="font-size:13px;padding:8px 16px;border-radius:18px" onclick="document.getElementById(\'pp_ov\').remove()">Hủy</button>'
    + '<button class="btn btn-primary" id="pp-f-ok" style="font-size:13px;padding:8px 16px;border-radius:18px" onclick="ppDocSave('+(d?'\''+d.id+'\'':'null')+')">'+(d?'Lưu':'Tạo văn bản')+'</button></div></div>';
  ov.onclick = function(){ ov.remove(); };
  document.body.appendChild(ov);
  setTimeout(function(){ var e=document.getElementById('pp-f-so'); if(e) e.focus(); }, 60);
}
async function ppDocSave(id){
  var so = document.getElementById('pp-f-so').value.trim(), ng = document.getElementById('pp-f-ngay').value || null;
  if(!so){ toast('Nhập số văn bản','var(--warning)'); return; }
  var body = {so_vb:so, ngay_vb:ng, title:document.getElementById('pp-f-title').value.trim(), note:document.getElementById('pp-f-note').value.trim()};
  var btn = document.getElementById('pp-f-ok'); if(btn){ btn.disabled = true; btn.textContent = 'Đang lưu…'; }
  try{
    var r;
    body.period = _PP.year+'-Q'+(document.getElementById('pp-f-q').value || (_ppIsYear()?1:_PP.q));
    if(id) r = await fetch(SUPA_URL+'/rest/v1/pp_docs?id=eq.'+encodeURIComponent(id), {method:'PATCH', headers:_ppHd({'Prefer':'return=representation'}), body:JSON.stringify(body)});
    else { body.from_unit_id = _PP.issuer; body.status = 'draft';
      r = await fetch(SUPA_URL+'/rest/v1/pp_docs', {method:'POST', headers:_ppHd({'Prefer':'return=representation'}), body:JSON.stringify([body])});
      if(!r.ok && r.status === 400){   // máy chủ chưa chạy sql/13 (chưa có cột status) → tạo như cũ, không có chế độ nháp
        var _t0 = ''; try{ _t0 = await r.clone().text(); }catch(e0){ _swallow(e0); }
        if(/status/i.test(_t0)){ delete body.status; r = await fetch(SUPA_URL+'/rest/v1/pp_docs', {method:'POST', headers:_ppHd({'Prefer':'return=representation'}), body:JSON.stringify([body])}); }
      } }
    if(!r.ok) throw new Error(await _ppErr(r));
    var rows = await r.json(), nd = rows && rows[0];
    var ov = document.getElementById('pp_ov'); if(ov) ov.remove();
    toast(id ? '✓ Đã lưu thông tin văn bản' : '✓ Đã tạo văn bản (NHÁP) — thêm đơn vị, gõ số rồi Lưu bảng; làm xong bấm Ban hành','var(--success)');
    if(nd && nd.id) _PP.docId = nd.id;
    await ppReload(true);
    if(!id && nd && nd.id) ppEditStart();
  }catch(e){ toast('✗ Không lưu được văn bản: '+((e&&e.message)||e),'var(--danger)'); if(btn){ btn.disabled=false; btn.textContent = id?'Lưu':'Tạo văn bản'; } }
}
async function _ppErr(r){ var t=''; try{ t = await r.text(); }catch(e){ _swallow(e); } var m=t; try{ m = JSON.parse(t).message || t; }catch(e){ _swallow(e); } return String(m||('HTTP '+r.status)).slice(0,200); }
async function ppDocStatus(id, st){
  var d = _ppDocById(id); if(!d) return;
  var go = async function(){
    try{
      var r = await fetch(SUPA_URL+'/rest/v1/pp_docs?id=eq.'+encodeURIComponent(id), {method:'PATCH', headers:_ppHd({'Prefer':'return=minimal'}), body:JSON.stringify({status:st})});
      if(!r.ok){ var m = await _ppErr(r); throw new Error(/status/i.test(m) ? 'máy chủ chưa có chế độ Nháp/Ban hành — cần chạy sql/13_phan_phoi_nhap.sql' : m); }
      toast(st==='issued' ? '✓ Đã ban hành — đơn vị nhận thấy văn bản và số được đưa vào đối chiếu' : 'Đã mở lại ở dạng NHÁP — đơn vị nhận tạm thời không thấy văn bản này', st==='issued'?'var(--success)':'var(--warning)');
      await ppReload(true);
    }catch(e){ toast('✗ Không đổi được trạng thái: '+((e&&e.message)||e),'var(--danger)'); }
  };
  if(st === 'issued'){
    var n = _PP.lines.filter(function(l){ return l.doc_id===id; }).length;
    if(!n){ toast('Văn bản chưa có số liệu nào — nhập số trước khi ban hành','var(--warning)'); return; }
    _confirmModal('Ban hành văn bản?', '<b>'+_ppEsc(_ppDocLabel(d))+'</b> — '+n+' ô số liệu.<br><br>Sau khi ban hành: đơn vị nhận thấy văn bản, số được đưa vào đối chiếu với số nhập về. Muốn sửa phải bấm "Mở lại để sửa".', go, null, 'Ban hành');
  } else go();
}
function ppDocDelete(id){
  var d = _ppDocById(id); if(!d) return;
  var n = _PP.lines.filter(function(l){ return l.doc_id===id; }).length;
  _confirmModal('Xóa văn bản phân phối?', 'Xóa <b>'+_ppEsc(_ppDocLabel(d))+'</b> cùng <b>'+n+' ô số liệu</b> và mọi ghi nhận của đơn vị theo văn bản này.<br><br>Không khôi phục được. Báo cáo của các đơn vị KHÔNG bị thay đổi.',
    async function(){
      try{
        var r = await fetch(SUPA_URL+'/rest/v1/pp_docs?id=eq.'+encodeURIComponent(id), {method:'DELETE', headers:_ppHd({'Prefer':'return=minimal'})});
        if(!r.ok) throw new Error(await _ppErr(r));
        toast('Đã xóa văn bản','var(--warning)'); _PP.docId='all'; await ppReload(true);
      }catch(e){ toast('✗ Không xóa được: '+((e&&e.message)||e),'var(--danger)'); }
    }, null, 'Xóa văn bản');
}

// ── Sửa số liệu của 1 văn bản ──
function ppEditStart(preset){
  if(!_ppCanEdit() || _PP.docId==='all') return;
  if((_ppDocById(_PP.docId)||{}).status === 'issued'){ toast('Văn bản đã ban hành — bấm "Mở lại để sửa" trước khi đổi số','var(--warning)'); return; }
  var v = {};
  _PP.lines.forEach(function(l){ if(l.doc_id===_PP.docId) v[l.to_unit_id+'|'+_normStr(l.drug)] = Number(l.qty)||0; });
  if(preset) Object.keys(preset).forEach(function(k){ v[k] = preset[k]; (_PP_ADD[_PP.issuer] = _PP_ADD[_PP.issuer] || {})[k.slice(0, k.indexOf('|'))] = 1; });
  _PP.edit = {v:v};
  ppRender();
}
function ppEditCancel(){ _PP.edit = null; ppRender(); }
function ppGoCatalog(){
  var go = function(){ _PP.edit = null; nav('thuoc', document.getElementById('sb-thuoc')); };
  if(_PP.edit && Object.keys(_PP.edit.v).some(function(k){ return _PP.edit.v[k] > 0; }))
    _confirmModal('Rời bảng đang sửa?', 'Các số vừa gõ mà <b>chưa bấm Lưu bảng</b> sẽ mất. Nên bấm Hủy, lưu bảng trước rồi hãy sang Danh sách thuốc.', go, null, 'Vẫn chuyển');
  else go();
}
function ppEditInput(inp){
  if(!_PP.edit) return;
  var n = _ppNum(inp.value);
  if(inp.value !== '' && String(n) !== inp.value.replace(/[.,\s]/g,'')) inp.style.background = '#fee2e2'; else inp.style.background = '';
  _PP.edit.v[inp.getAttribute('data-k')] = n;
  var j = inp.getAttribute('data-j'), s = 0;
  document.querySelectorAll('#pp-root .pp-inp[data-j="'+j+'"]').forEach(function(e){ s += _ppNum(e.value); });
  var te = document.getElementById('pp-tot-'+j); if(te) te.textContent = s ? fmtNum(s) : '-';
  var g = inp.getAttribute('data-g'), se = document.getElementById('pp-sub-'+g+'-'+j);
  if(se){ var s2 = 0; document.querySelectorAll('#pp-root .pp-inp[data-j="'+j+'"][data-g="'+g+'"]').forEach(function(e){ s2 += _ppNum(e.value); }); se.textContent = s2 ? fmtNum(s2) : '-'; }
}
async function ppEditSave(){
  if(!_PP.edit || _PP.docId==='all') return;
  var docId = _PP.docId, v = _PP.edit.v, drugName = {};
  _ppDrugs().forEach(function(d){ drugName[_normStr(d)] = d; });
  var old = {}; _PP.lines.forEach(function(l){ if(l.doc_id===docId) old[l.to_unit_id+'|'+_normStr(l.drug)] = l; });
  var up = [], del = [];
  Object.keys(v).forEach(function(k){
    var q = v[k]||0, o = old[k], i = k.indexOf('|'), uid = k.slice(0,i), nd = k.slice(i+1);
    if(q>0){ if(!o || Number(o.qty)!==q) up.push({doc_id:docId, to_unit_id:uid, drug:(o?o.drug:(drugName[nd]||nd)), qty:q}); }
    else if(o) del.push(o.id);
  });
  if(!up.length && !del.length){ _PP.edit = null; ppRender(); toast('Không có thay đổi','#64748b'); return; }
  try{
    for(var i=0;i<up.length;i+=300){
      var r = await fetch(SUPA_URL+'/rest/v1/pp_lines?on_conflict=doc_id,to_unit_id,drug', {method:'POST',
        headers:_ppHd({'Prefer':'resolution=merge-duplicates,return=minimal'}), body:JSON.stringify(up.slice(i,i+300))});
      if(!r.ok) throw new Error(await _ppErr(r));
    }
    for(var j=0;j<del.length;j+=100){
      var r2 = await fetch(SUPA_URL+'/rest/v1/pp_lines?id=in.('+del.slice(j,j+100).join(',')+')', {method:'DELETE', headers:_ppHd({'Prefer':'return=minimal'})});
      if(!r2.ok) throw new Error(await _ppErr(r2));
    }
    _PP.edit = null;
    toast('✓ Đã lưu bảng phân phối ('+up.length+' ô ghi, '+del.length+' ô xóa)','var(--success)');
    await ppReload(true);
  }catch(e){ toast('✗ Chưa lưu được: '+((e&&e.message)||e)+' — số trên màn hình vẫn giữ, bấm Lưu bảng để thử lại.','var(--danger)'); }
}

// ── Excel: file mẫu / tải lên / xuất ──
// Đơn vị ĐANG CÓ trong bảng của kho lập bảng: đã có số trong văn bản của kho, hoặc vừa được thêm tay.
// Kho toàn quốc: tự gom theo MIỀN của đơn vị (dò ngược cây tới kho miền), mỗi miền có dòng cộng.
function _ppRegionOf(u){
  var g = 0;
  while(u && g++ < 20){ if(u.utype === 'kho_mien') return u; u = u.parent_id ? UNIT_BY_ID[u.parent_id] : null; }
  return null;
}
function _ppShownGroups(){
  var issuer = UNIT_BY_ID[_PP.issuer]; if(!issuer) return [];
  var units = _ppExtraUnits({});
  var byPath = function(a,b){ return String(a.path).localeCompare(String(b.path),'vi'); };
  if(issuer.utype !== 'kho_tq') return units.length ? [{label:'Đơn vị nhận', units:units.sort(byPath)}] : [];
  var reg = {}, other = [];
  units.forEach(function(u){
    var r = _ppRegionOf(u);
    if(r && r.id !== u.id) (reg[r.id] = reg[r.id] || {node:r, units:[]}).units.push(u); else other.push(u);
  });
  var out = Object.keys(reg).map(function(k){ return reg[k]; }).sort(function(a,b){ return byPath(a.node, b.node); })
    .map(function(x){ return {label:(_displayUnit(x.node.name)||x.node.name), units:x.units.sort(byPath), sub:true}; });
  if(other.length) out.push({label:'Đơn vị khác', units:other.sort(byPath), sub:out.length>0});
  return out;
}
function _ppShownUnits(){ var o = []; _ppShownGroups().forEach(function(g){ g.units.forEach(function(u){ o.push(u); }); }); return o; }
function _ppFlatUnits(){
  var out = [], known = {};
  _ppGroups(_PP.issuer).forEach(function(g){ g.units.forEach(function(u){ known[u.id]=1; out.push({u:u, self:!!g.self, label:_ppUnitLabel(u, g.self), group:g.label}); }); });
  _ppExtraUnits(known).forEach(function(u){ out.push({u:u, self:false, label:_ppUnitLabel(u, false), group:'Đơn vị thêm'}); });
  return out;
}
// Đơn vị ngoài danh sách mặc định của kho lập bảng: đã có số trong văn bản của kho này, hoặc vừa được thêm tay.
var _PP_ADD = {};   // issuerId → {unitId:1}  (thêm tay trong phiên; có số và Lưu thì thành cố định)
function _ppExtraUnits(known){
  var out = [], seen = Object.assign({}, known||{});
  var push = function(id){ var u = UNIT_BY_ID[id]; if(u && !seen[id]){ seen[id]=1; out.push(u); } };
  _PP.lines.forEach(function(l){ var d = _ppDocById(l.doc_id); if(d && d.from_unit_id===_PP.issuer) push(l.to_unit_id); });
  Object.keys(_PP_ADD[_PP.issuer]||{}).forEach(push);
  out.sort(function(a,b){ return String(a.path).localeCompare(String(b.path),'vi'); });
  return out;
}
function ppAddUnit(){
  if(!_PP.edit){ toast('Bấm "Sửa số liệu" trước rồi mới thêm đơn vị','var(--warning)'); return; }
  var old = document.getElementById('pp_ov'); if(old) old.remove();
  var shown = {}; _ppShownUnits().forEach(function(u){ shown[u.id]=1; });
  var all = UNITS_TREE.filter(function(u){ return u.active!==false && !shown[u.id] && u.id!==_PP.issuer; })
    .sort(function(a,b){ return String(a.path).localeCompare(String(b.path),'vi'); });
  var ov = document.createElement('div'); ov.id='pp_ov'; ov.className='app-popup';
  ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:999999;display:flex;align-items:center;justify-content:center';
  ov.innerHTML = '<div onclick="event.stopPropagation()" style="background:#fff;border-radius:14px;width:min(520px,94vw);max-height:86vh;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.3)">'
    + '<div style="padding:14px 18px 8px"><div style="font-size:15px;font-weight:800;color:#1e293b">Thêm đơn vị vào bảng phân phối</div>'
    + '<div style="font-size:12px;color:#64748b;margin:3px 0 10px">Chọn đơn vị có trong cây đơn vị của phần mềm. Bấm vào tên để thêm (thêm được nhiều đơn vị).</div>'
    + '<input id="pp-au-q" placeholder="Gõ tên đơn vị để tìm…" autocomplete="off" oninput="_ppAddUnitFilter()" style="width:100%;box-sizing:border-box;padding:9px 12px;border:1px solid #cbd5e1;border-radius:10px;font-size:13px"></div>'
    + '<div id="pp-au-quick" style="padding:0 18px 8px;display:flex;flex-wrap:wrap;gap:6px"></div>'
    + '<div id="pp-au-list" style="overflow:auto;padding:0 10px 6px"></div>'
    + '<div style="padding:10px 18px;border-top:1px solid #e2e8f0;display:flex;justify-content:space-between;align-items:center;gap:10px"><span style="font-size:11.5px;color:#64748b">Không thấy đơn vị cần thêm? Tạo đơn vị ở mục Quản lý tài khoản trước.</span>'
    + '<button class="btn btn-primary" style="font-size:13px;padding:8px 16px;border-radius:18px" onclick="document.getElementById(\'pp_ov\').remove()">Xong</button></div></div>';
  ov.onclick = function(){ ov.remove(); };
  document.body.appendChild(ov);
  window._ppAuAll = all;
  _ppAddUnitFilter();
  setTimeout(function(){ var e=document.getElementById('pp-au-q'); if(e) e.focus(); }, 60);
}
function _ppAddUnitFilter(){
  var box = document.getElementById('pp-au-list'); if(!box) return;
  var qk = document.getElementById('pp-au-quick');
  if(qk){
    var sh = {}; _ppShownUnits().forEach(function(u){ sh[u.id]=1; });
    qk.innerHTML = _ppGroups(_PP.issuer).map(function(g, gi){
      var left = g.units.filter(function(u){ return !sh[u.id]; }).length;
      return left ? '<button class="pp-mini" onclick="_ppAddUnitGroup('+gi+')">＋ Cả '+_ppEsc(g.label)+' ('+left+')</button>' : ''; }).join('');
  }
  var q = _cpNoMark((document.getElementById('pp-au-q')||{}).value||''), added = {}; _ppShownUnits().forEach(function(u){ added[u.id]=1; });
  var list = (window._ppAuAll||[]).filter(function(u){ return !added[u.id] && (!q || _cpNoMark(u.name).indexOf(q)>=0 || _cpNoMark(_unitDistinctName(u)).indexOf(q)>=0); });
  var more = list.length > 80; list = list.slice(0, 80);
  box.innerHTML = (list.map(function(u){
    var par = u.parent_id ? unitNameById(u.parent_id) : '';
    return '<div onclick="_ppAddUnitPick(\''+u.id+'\')" style="padding:8px 10px;border-bottom:1px solid #f1f5f9;cursor:pointer;font-size:13px" onmouseover="this.style.background=\'#eff6ff\'" onmouseout="this.style.background=\'\'">'
      + '<b>'+_ppEsc(_unitDistinctName(u)||u.name)+'</b>'+(par?' <span style="color:#94a3b8;font-size:11.5px">· thuộc '+_ppEsc(_displayUnit(par)||par)+'</span>':'')+'</div>'; }).join('')
    || '<div style="padding:16px;text-align:center;color:#94a3b8;font-size:13px">Không có đơn vị phù hợp</div>')
    + (more ? '<div style="padding:8px 10px;color:#94a3b8;font-size:12px">… còn nữa — gõ thêm chữ để thu hẹp</div>' : '');
}
// Thêm nhanh cả nhóm mặc định (vd mọi tỉnh của 1 miền / mọi đơn vị trực thuộc)
function _ppAddUnitGroup(gi){
  if(!_PP.edit) return;
  var g = _ppGroups(_PP.issuer)[gi]; if(!g) return;
  var A = (_PP_ADD[_PP.issuer] = _PP_ADD[_PP.issuer] || {}), n = 0;
  g.units.forEach(function(u){ if(!A[u.id]){ A[u.id]=1; n++; } });
  ppRender(); _ppAddUnitFilter();
  toast('Đã thêm '+n+' đơn vị của "'+g.label+'"','#1a5276');
}
function _ppAddUnitPick(id){
  if(!_PP.edit) return;
  (_PP_ADD[_PP.issuer] = _PP_ADD[_PP.issuer] || {})[id] = 1;
  ppRender(); _ppAddUnitFilter();
  toast('Đã thêm dòng "'+(unitNameById(id)||'')+'" — gõ số rồi bấm Lưu bảng','#1a5276');
}
function ppTemplate(){
  if(typeof XLSX==='undefined'){ toast('Chưa tải được thư viện Excel','var(--danger)'); return; }
  var drugs = _ppDrugs(), issuer = UNIT_BY_ID[_PP.issuer];
  var aoa = [['BẢNG PHÂN PHỐI THUỐC — '+_ppPerLabel()+' — '+(issuer?issuer.name:'')],
             ['Điền số lượng vào các ô (theo đơn vị tính ghi dưới tên thuốc). KHÔNG đổi tên đơn vị và tên thuốc. Ô trống = không phân.'], [],
             ['Stt','Tỉnh / Đơn vị'].concat(drugs), ['', '(đơn vị tính)'].concat(drugs.map(function(d){ return '('+_ppDvt(d)+')'; }))];
  _ppFlatUnits().forEach(function(x, i){ aoa.push([i+1, x.label].concat(drugs.map(function(){ return ''; }))); });
  var ws = XLSX.utils.aoa_to_sheet(aoa); ws['!cols'] = [{wch:5},{wch:38}].concat(drugs.map(function(){ return {wch:16}; }));
  var wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Phân phối');
  XLSX.writeFile(wb, 'Mau_PhanPhoiThuoc_'+_ppPeriod()+'.xlsx');
}
function ppImport(inp){
  var f = inp.files && inp.files[0]; inp.value = '';
  if(!f) return;
  if(_PP.docId==='all' || !_ppCanEdit()){ toast('Chọn 1 văn bản trước khi tải Excel','var(--warning)'); return; }
  var rd = new FileReader();
  rd.onload = function(e){
    try{
      var wb = XLSX.read(new Uint8Array(e.target.result), {type:'array'});
      var aoa = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], {header:1, defval:''});
      var hi = -1;
      for(var i=0;i<Math.min(aoa.length,30);i++){ if(aoa[i].some(function(c){ return /t[ỉi]nh\s*\/\s*[đd][ơo]n\s*v[ịi]/i.test(String(c)); })){ hi = i; break; } }
      if(hi<0){ toast('⛔ Không tìm thấy dòng tiêu đề có cột "Tỉnh / Đơn vị" — dùng File mẫu.','var(--danger)'); return; }
      var head = aoa[hi], uc = -1;
      head.forEach(function(c, j){ if(uc<0 && /t[ỉi]nh\s*\/\s*[đd][ơo]n\s*v[ịi]/i.test(String(c))) uc = j; });
      var dmap = {}; _ppDrugs().forEach(function(d){ dmap[_normStr(d)] = d; });
      var dcol = [], badDrug = [];
      head.forEach(function(c, j){ if(j<=uc) return; var s=_normStr(c); if(!s) return; if(dmap[s]) dcol.push({j:j, d:dmap[s]}); else badDrug.push(String(c)); });
      var key = function(s){ return _cpNoMark(String(s||'').replace(/\s+/g,' ')); };
      var umap = {}; _ppFlatUnits().forEach(function(x){ umap[key(x.label)] = x.u.id; if(!x.self && !(key(x.u.name) in umap)) umap[key(x.u.name)] = x.u.id; });
      var preset = {}, badUnit = [], badNum = [], n = 0;
      for(var r=hi+1;r<aoa.length;r++){
        var nm = String(aoa[r][uc]||'').trim(); if(!nm || /^t[ổo]ng/i.test(nm) || /^\(.*\)$/.test(nm)) continue;
        var uid = umap[key(nm)];
        var any = dcol.some(function(c){ return String(aoa[r][c.j]).trim() !== '' && String(aoa[r][c.j]).trim() !== '-'; });
        if(!uid){ if(any) badUnit.push(nm); continue; }
        dcol.forEach(function(c){
          var raw = String(aoa[r][c.j]).trim(); if(raw==='' || raw==='-') return;
          var cl = raw.replace(/[.,\s]/g,'');
          if(!/^\d+$/.test(cl)){ badNum.push(nm+' / '+c.d+': '+raw); return; }
          preset[uid+'|'+_normStr(c.d)] = parseInt(cl,10); n++;
        });
      }
      if(badUnit.length || badNum.length || badDrug.length){
        _confirmModal('⛔ File chưa nhập được', '<div style="line-height:1.7;font-size:12.5px">'
          + (badDrug.length ? '<b>Tên thuốc không có trong danh mục:</b> '+badDrug.slice(0,8).map(_ppEsc).join(', ')+'<br>' : '')
          + (badUnit.length ? '<b>Tên đơn vị không khớp:</b> '+badUnit.slice(0,8).map(_ppEsc).join(', ')+'<br>' : '')
          + (badNum.length ? '<b>Ô không phải số nguyên ≥ 0:</b> '+badNum.slice(0,8).map(_ppEsc).join('; ')+'<br>' : '')
          + '<br>Chưa ghi gì. Tải <b>File mẫu</b> (đúng tên đơn vị và tên thuốc), điền lại rồi tải lên.</div>', function(){}, null, 'Đã hiểu');
        return;
      }
      if(!n){ toast('File không có số lượng nào','var(--warning)'); return; }
      ppEditStart(preset);
      toast('Đã đọc '+n+' ô từ Excel — KIỂM TRA lại trên bảng rồi bấm "Lưu bảng".','#1a5276');
    }catch(err){ toast('⛔ Không đọc được file Excel: '+((err&&err.message)||err),'var(--danger)'); }
  };
  rd.readAsArrayBuffer(f);
}
function ppExport(){
  if(typeof XLSX==='undefined'){ toast('Chưa tải được thư viện Excel','var(--danger)'); return; }
  var cols = window._ppCols || _ppDrugs(), issuer = UNIT_BY_ID[_PP.issuer], one = (_PP.docId!=='all'), d = one ? _ppDocById(_PP.docId) : null;
  var aoa = [['BẢNG PHÂN PHỐI THUỐC CHƯƠNG TRÌNH CHỐNG LAO — '+_ppPerLabel().toUpperCase()],
             ['Kho lập bảng: '+(issuer?issuer.name:'')+' · '+(d ? _ppDocLabel(d)+(d.title?' — '+d.title:'') : 'Cộng các văn bản trong quý')], [],
             ['Stt','Tỉnh / Đơn vị'].concat(cols), ['', '(đơn vị tính)'].concat(cols.map(function(d){ return '('+_ppDvt(d)+')'; }))];
  var tot = cols.map(function(){ return 0; }), stt = 0;
  var gs = _ppShownGroups();
  gs.forEach(function(g){
    var sub = cols.map(function(){ return 0; }), n = 0;
    g.units.forEach(function(u){
      if(!_ppCanSeeUnit(u.id)) return;
      var vals = cols.map(function(dn){ return _ppQty(u.id, dn, 'view'); });
      if(!vals.some(function(v){ return v>0; })) return;
      if(!n && g.sub) aoa.push(['', g.label.toUpperCase()]);
      n++; vals.forEach(function(v, j){ tot[j] += v; sub[j] += v; });
      aoa.push([++stt, _ppUnitLabel(u, g.self)].concat(vals.map(function(v){ return v || ''; })));
    });
    if(n && g.sub) aoa.push(['', 'Cộng '+g.label].concat(sub));
  });
  aoa.push(['', 'TỔNG CỘNG'].concat(tot));
  if(!one){
    aoa.push([]); aoa.push(['ĐỐI CHIẾU CẢ QUÝ (chỉ các ô lệch hoặc đơn vị chưa nhập)']);
    aoa.push(['Đơn vị','Thuốc','Phân phối','Kho khai xuất','Đơn vị đã nhập','Chênh (nhập − phân phối)','Tình trạng']);
    _ppShownUnits().map(function(u){ return {u:u, label:_ppUnitLabel(u, false)}; }).forEach(function(x){ if(!_ppCanSeeUnit(x.u.id)) return; _ppDrugs().forEach(function(dn){
      var c = _ppCmp(x.u.id, dn, false); if(c.st==='ok' || c.st==='none') return;
      aoa.push([x.label, dn, c.ppAll, c.kx||'', c.nh, c.nh-c.ppAll, c.st==='bad'?'Lệch':'Đơn vị chưa nhập']); }); });
  }
  var ws = XLSX.utils.aoa_to_sheet(aoa); ws['!cols'] = [{wch:6},{wch:38}].concat(cols.map(function(){ return {wch:16}; }));
  var wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Phân phối');
  XLSX.writeFile(wb, 'PhanPhoiThuoc_'+_ppPeriod()+(d&&d.so_vb?'_VB'+String(d.so_vb).replace(/[^0-9A-Za-z]/g,''):'')+'.xlsx');
}

// ── Chi tiết 1 ô: từng văn bản + từng lô đơn vị đã nhập; đơn vị gắn lô ↔ văn bản, đánh dấu đã nhận đủ ──
function ppDetail(unitId, j){
  var drug = (window._ppCols||[])[j]; if(!drug) return;
  _ppDetailOpen(unitId, drug);
}
function _ppDetailOpen(unitId, drug){
  var u = UNIT_BY_ID[unitId]; if(!u) return;
  var old = document.getElementById('pp_ov'); if(old) old.remove();
  var nd = _normStr(drug), c = _ppCmp(unitId, drug, false), canRec = (isAdmin() || canWriteUnit(unitId));
  var TH='padding:6px 8px;background:#f1f5f9;font-size:11px;font-weight:700;color:#475569;text-align:left;border-bottom:1px solid #cbd5e1', TD='padding:6px 8px;border-bottom:1px solid #eef2f7;font-size:12px';
  var dl = [];   // văn bản có phân thuốc này cho đơn vị (mọi kho)
  _PP.docs.forEach(function(d){
    if(_ppIsDraft(d)) return;
    var q = 0; _PP.lines.forEach(function(l){ if(l.doc_id===d.id && l.to_unit_id===unitId && _normStr(l.drug)===nd) q += Number(l.qty)||0; });
    if(q>0) dl.push({d:d, q:q});
  });
  var t1 = dl.map(function(x){
    var lk = _ppLinked(x.d.id, unitId, drug), dn = _ppDone(x.d.id, unitId);
    return '<tr><td style="'+TD+';font-weight:700">'+_ppEsc(x.d.so_vb||'—')+'</td><td style="'+TD+'">'+_ppEsc(x.d.ngay_vb?_fmtDate(x.d.ngay_vb):'—')+'</td><td style="'+TD+'">'+_ppEsc(_displayUnit(unitNameById(x.d.from_unit_id))||'')+'</td>'
      + '<td style="'+TD+';text-align:right;font-weight:800;color:#0d6632">'+fmtNum(x.q)+'</td>'
      + '<td style="'+TD+';text-align:right;font-weight:700;color:'+(lk===x.q?'#16a34a':(lk>0?'#dc2626':'#94a3b8'))+'">'+(lk?fmtNum(lk):'—')+(lk===x.q?' ✓':'')+'</td>'
      + '<td style="'+TD+'">'+(dn ? '<span style="color:#16a34a;font-weight:700">✓ '+(dn.received_date?_fmtDate(dn.received_date):'đã nhận')+'</span>' : '<span style="color:#94a3b8">chưa đánh dấu</span>')
      + (canRec ? ' <button class="pp-mini'+(dn?'':' pri')+'" onclick="ppMarkDone(\''+x.d.id+'\',\''+unitId+'\','+(dn?'false':'true')+',\''+_jsEsc(drug)+'\')">'+(dn?'Bỏ':'Đã nhận đủ VB')+'</button>' : '')+'</td></tr>'; }).join('');
  var lots = ((_PP.n1[unitId+'|'+nd]||{}).lots||[]).slice().sort(function(a,b){ return String(a.period).localeCompare(String(b.period)) || String(a.lot).localeCompare(String(b.lot)); });
  var t2 = lots.map(function(L, i){
    var cur = _PP.recs.filter(function(x){ return x.kind==='link' && x.unit_id===unitId && _normStr(x.drug)===nd && x.period===L.period && x.lot===L.lot && (x.exp||'')===(L.exp||''); })[0];
    var sel = canRec
      ? '<select onchange="ppLinkLot(\''+unitId+'\',\''+_jsEsc(drug)+'\','+i+',this.value)" style="padding:4px 6px;border:1px solid #cbd5e1;border-radius:6px;font-size:12px;max-width:190px"><option value="">— chưa ghi —</option>'
        + dl.map(function(x){ return '<option value="'+x.d.id+'"'+(cur && cur.doc_id===x.d.id?' selected':'')+'>'+_ppEsc(_ppDocLabel(x.d))+'</option>'; }).join('')+'</select>'
      : (cur ? _ppEsc(_ppDocLabel(_ppDocById(cur.doc_id)||{})) : '<span style="color:#94a3b8">chưa ghi</span>');
    return '<tr><td style="'+TD+'">'+_ppEsc(_keyToLabel(L.period))+'</td><td style="'+TD+'">'+_ppEsc(L.lot)+'</td><td style="'+TD+'">'+_ppEsc(expToMMYYYY(L.exp))+'</td>'
      + '<td style="'+TD+';text-align:right;font-weight:800;color:#b91c1c">'+fmtNum(L.qty)+'</td><td style="'+TD+'">'+sel+'</td></tr>'; }).join('');
  window._ppDetLots = lots;
  var stTxt = {ok:'<span style="color:#16a34a">✓ KHỚP</span>', bad:'<span style="color:#dc2626">⚠ LỆCH '+fmtNum(c.nh-c.ppAll)+'</span>', wait:'<span style="color:#b45309">Đơn vị chưa nhập</span>', none:'—'}[c.st] || '';
  var box = function(lbl, v, col){ return '<div style="flex:1;min-width:120px;border:1px solid #e2e8f0;border-radius:10px;padding:8px 10px"><div style="font-size:11px;color:#64748b">'+lbl+'</div><div style="font-size:17px;font-weight:800;color:'+col+'">'+v+'</div></div>'; };
  var ov = document.createElement('div'); ov.id='pp_ov'; ov.className='app-popup';
  ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:999999;display:flex;align-items:center;justify-content:center';
  ov.innerHTML = '<div onclick="event.stopPropagation()" style="background:#fff;border-radius:14px;width:min(820px,95vw);max-height:90vh;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.3)">'
    + '<div style="padding:14px 18px;background:#1a5276;color:#fff;display:flex;justify-content:space-between;gap:10px"><div><div style="font-size:15px;font-weight:800">'+_ppEsc(drug)+'</div>'
    + '<div style="font-size:12px;opacity:.9;margin-top:2px">'+_ppEsc(_unitDistinctName(u)||u.name)+' · '+_ppEsc(_ppPerLabel())+'</div></div>'
    + '<button onclick="document.getElementById(\'pp_ov\').remove()" style="background:none;border:none;color:#fff;font-size:22px;cursor:pointer;line-height:1">&times;</button></div>'
    + '<div style="padding:14px 18px;overflow:auto">'
    + '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">'+box('Phân phối (mọi văn bản)', fmtNum(c.ppAll), '#0d6632')+box('Kho khai xuất (Cấp phát)', c.kx?fmtNum(c.kx):'chưa khai', '#1a5276')+box('Đơn vị đã nhập', fmtNum(c.nh), '#b91c1c')+box('Kết quả cả quý', stTxt, '#1e293b')+'</div>'
    + '<div style="font-size:13px;font-weight:800;color:#1e293b;margin-bottom:6px">1. Văn bản phân phối</div>'
    + '<div style="border:1px solid #e2e8f0;border-radius:10px;overflow:auto;margin-bottom:14px"><table style="width:100%;border-collapse:collapse"><thead><tr><th style="'+TH+'">Số VB</th><th style="'+TH+'">Ngày</th><th style="'+TH+'">Kho lập</th><th style="'+TH+';text-align:right">SL phân</th><th style="'+TH+';text-align:right">ĐV ghi nhận</th><th style="'+TH+'">Nhận đủ văn bản</th></tr></thead>'
    + '<tbody>'+(t1||'<tr><td colspan="6" style="'+TD+';text-align:center;color:#94a3b8">Không có văn bản nào phân thuốc này cho đơn vị trong quý</td></tr>')+'</tbody></table></div>'
    + '<div style="font-size:13px;font-weight:800;color:#1e293b;margin-bottom:6px">2. Đơn vị đã nhập <span style="font-weight:500;color:#64748b">(cột Nhập tuyến trên trong báo cáo — theo lô, hạn dùng)</span></div>'
    + '<div style="border:1px solid #e2e8f0;border-radius:10px;overflow:auto"><table style="width:100%;border-collapse:collapse"><thead><tr><th style="'+TH+'">Kỳ báo cáo</th><th style="'+TH+'">Số lô</th><th style="'+TH+'">Hạn dùng</th><th style="'+TH+';text-align:right">SL nhập</th><th style="'+TH+'">Nhận theo văn bản</th></tr></thead>'
    + '<tbody>'+(t2||'<tr><td colspan="5" style="'+TD+';text-align:center;color:#94a3b8">Đơn vị chưa nhập thuốc này trong quý</td></tr>')+'</tbody></table></div>'
    + '</div></div>';
  ov.onclick = function(){ ov.remove(); };
  document.body.appendChild(ov);
}
async function ppLinkLot(unitId, drug, i, docId){
  var L = (window._ppDetLots||[])[i]; if(!L) return;
  var nd = _normStr(drug);
  try{
    var olds = _PP.recs.filter(function(x){ return x.kind==='link' && x.unit_id===unitId && _normStr(x.drug)===nd && x.period===L.period && x.lot===L.lot && (x.exp||'')===(L.exp||''); });
    if(olds.length){
      var rd = await fetch(SUPA_URL+'/rest/v1/pp_receipts?id=in.('+olds.map(function(x){ return x.id; }).join(',')+')', {method:'DELETE', headers:_ppHd({'Prefer':'return=minimal'})});
      if(!rd.ok) throw new Error(await _ppErr(rd));
      _PP.recs = _PP.recs.filter(function(x){ return olds.indexOf(x)<0; });
    }
    if(docId){
      var r = await fetch(SUPA_URL+'/rest/v1/pp_receipts', {method:'POST', headers:_ppHd({'Prefer':'return=representation'}),
        body:JSON.stringify([{doc_id:docId, unit_id:unitId, kind:'link', period:L.period, drug:drug, lot:L.lot, exp:L.exp||'', qty:L.qty}])});
      if(!r.ok) throw new Error(await _ppErr(r));
      var rows = await r.json(); if(rows && rows[0]) _PP.recs.push(rows[0]);
    }
    toast(docId ? '✓ Đã ghi nhận lô theo văn bản' : 'Đã bỏ ghi nhận','var(--success)');
  }catch(e){ toast('✗ Chưa ghi được: '+((e&&e.message)||e),'var(--danger)'); }
  ppRender(); _ppDetailOpen(unitId, drug);
}
async function ppMarkDone(docId, unitId, on, drugForDetail){
  try{
    if(on){
      var r = await fetch(SUPA_URL+'/rest/v1/pp_receipts?on_conflict=doc_id,unit_id,kind,period,drug,lot,exp', {method:'POST',
        headers:_ppHd({'Prefer':'resolution=merge-duplicates,return=representation'}),
        body:JSON.stringify([{doc_id:docId, unit_id:unitId, kind:'done', period:'', drug:'', lot:'', exp:'', qty:0, received_date:_isoLocalPP(new Date())}])});
      if(!r.ok) throw new Error(await _ppErr(r));
      var rows = await r.json();
      _PP.recs = _PP.recs.filter(function(x){ return !(x.kind==='done' && x.doc_id===docId && x.unit_id===unitId); });
      if(rows && rows[0]) _PP.recs.push(rows[0]);
      toast('✓ Đã đánh dấu nhận đủ văn bản','var(--success)');
    } else {
      var r2 = await fetch(SUPA_URL+'/rest/v1/pp_receipts?doc_id=eq.'+encodeURIComponent(docId)+'&unit_id=eq.'+encodeURIComponent(unitId)+'&kind=eq.done', {method:'DELETE', headers:_ppHd({'Prefer':'return=minimal'})});
      if(!r2.ok) throw new Error(await _ppErr(r2));
      _PP.recs = _PP.recs.filter(function(x){ return !(x.kind==='done' && x.doc_id===docId && x.unit_id===unitId); });
      toast('Đã bỏ đánh dấu','var(--warning)');
    }
  }catch(e){ toast('✗ Chưa ghi được: '+((e&&e.message)||e),'var(--danger)'); }
  ppRender(); if(drugForDetail) _ppDetailOpen(unitId, drugForDetail);
}
// ── IN BẢNG PHÂN PHỐI theo mẫu văn bản (quốc hiệu, số VB, bảng thuốc × đơn vị, nơi nhận, chữ ký) ──
function _ppPrintCfg(){
  var issuer = UNIT_BY_ID[_PP.issuer] || {}, inf = (typeof UNIT_INFO!=='undefined' && UNIT_INFO[_PP.issuer]) || {}, saved = {};
  try{ saved = JSON.parse(localStorage.getItem('pp_print_'+_PP.issuer) || '{}') || {}; }catch(e){ _swallow(e); }
  var def = { org1:(issuer.utype==='kho_tq' ? 'BỘ Y TẾ' : ''), org2:String(issuer.name||'').toUpperCase(), place:(inf.place||''),
              signTitle:'GIÁM ĐỐC', signName:'', noiNhan:'- Theo danh sách;\n- Phòng: TCKT, Vật tư;\n- Lưu: VT.', orient:'auto' };
  Object.keys(def).forEach(function(k){ if(typeof saved[k] === 'string') def[k] = saved[k]; });
  return def;
}
function ppPrintForm(){
  var groups = _ppShownGroups();
  if(!groups.length){ toast('Bảng chưa có số liệu để in','var(--warning)'); return; }
  var c = _ppPrintCfg(), d = (_PP.docId!=='all') ? _ppDocById(_PP.docId) : null;
  var old = document.getElementById('pp_ov'); if(old) old.remove();
  var ov = document.createElement('div'); ov.id='pp_ov'; ov.className='app-popup';
  ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:999999;display:flex;align-items:center;justify-content:center';
  var F='width:100%;box-sizing:border-box;padding:7px 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;margin:3px 0 9px', L='font-size:12px;font-weight:700;color:#475569';
  ov.innerHTML = '<div onclick="event.stopPropagation()" style="background:#fff;border-radius:14px;width:min(520px,94vw);max-height:92vh;overflow:auto;padding:18px 20px;box-shadow:0 20px 60px rgba(0,0,0,.3)">'
    + '<div style="font-size:15px;font-weight:800;color:#1e293b;margin-bottom:3px">In bảng phân phối</div>'
    + '<div style="font-size:12px;color:#64748b;margin-bottom:12px">'+(d ? _ppEsc(_ppDocLabel(d)) : 'Cộng các văn bản trong '+_ppEsc(_ppPerLabel())+' (không ghi số văn bản)')+' · các ô dưới đây được nhớ cho lần in sau</div>'
    + '<label style="'+L+'">Cơ quan chủ quản (dòng trên, góc trái)</label><input id="pp-p-org1" style="'+F+'" value="'+_ppEsc(c.org1)+'">'
    + '<label style="'+L+'">Tên đơn vị ban hành</label><input id="pp-p-org2" style="'+F+'" value="'+_ppEsc(c.org2)+'">'
    + '<label style="'+L+'">Địa danh ghi ngày tháng (vd Hà Nội)</label><input id="pp-p-place" style="'+F+'" value="'+_ppEsc(c.place)+'">'
    + '<div style="display:flex;gap:10px"><div style="flex:1"><label style="'+L+'">Chức danh ký</label><input id="pp-p-st" style="'+F+'" value="'+_ppEsc(c.signTitle)+'"></div>'
    + '<div style="flex:1"><label style="'+L+'">Họ tên người ký (có thể để trống)</label><input id="pp-p-sn" style="'+F+'" value="'+_ppEsc(c.signName)+'"></div></div>'
    + '<label style="'+L+'">Nơi nhận (mỗi dòng một mục)</label><textarea id="pp-p-nn" rows="4" style="'+F+';font-family:inherit;resize:vertical">'+_ppEsc(c.noiNhan)+'</textarea>'
    + '<label style="'+L+'">Khổ giấy A4</label><select id="pp-p-or" style="'+F+'"><option value="auto">Tự chọn (ngang khi nhiều hơn 9 thuốc)</option><option value="portrait">Dọc</option><option value="landscape">Ngang</option></select>'
    + '<div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn btn-outline" style="font-size:13px;padding:8px 16px;border-radius:18px" onclick="document.getElementById(\'pp_ov\').remove()">Hủy</button>'
    + '<button class="btn btn-primary" style="font-size:13px;padding:8px 16px;border-radius:18px" onclick="ppPrint()">🖨 In</button></div></div>';
  ov.onclick = function(){ ov.remove(); };
  document.body.appendChild(ov);
  document.getElementById('pp-p-or').value = c.orient;
}
// Dựng trang in (HTML hoàn chỉnh) — tách riêng để thử được
function _ppPrintHtml(c){
  var d = (_PP.docId!=='all') ? _ppDocById(_PP.docId) : null, E = _ppEsc;
  var groups = _ppShownGroups(), drugs = _ppDrugs();
  var seeU = function(u){ return _ppCanSeeUnit(u.id); };
  var cols = drugs.filter(function(dn){ return groups.some(function(g){ return g.units.some(function(u){ return seeU(u) && _ppQty(u.id, dn, 'view')>0; }); }); });
  var num = function(v){ return v>0 ? fmtNum(v) : '-'; };
  var liveGroups = groups.map(function(g){ return {g:g, us:g.units.filter(function(u){ return seeU(u) && cols.some(function(dn){ return _ppQty(u.id, dn, 'view')>0; }); })}; }).filter(function(x){ return x.us.length; });
  var multi = liveGroups.length > 1, stt = 0, tot = cols.map(function(){ return 0; }), body = '';
  liveGroups.forEach(function(x){
    var sub = cols.map(function(){ return 0; });
    if(multi) body += '<tr><td class="grp" colspan="'+(cols.length+2)+'">'+E(x.g.label)+'</td></tr>';
    x.us.forEach(function(u){
      body += '<tr><td class="c">'+(++stt)+'</td><td class="l">'+E(_ppUnitLabel(u, false))+'</td>'
        + cols.map(function(dn, j){ var q = _ppQty(u.id, dn, 'view'); tot[j] += q; sub[j] += q; return '<td class="n">'+num(q)+'</td>'; }).join('')+'</tr>';
    });
    if(multi) body += '<tr class="sub"><td></td><td class="l">Cộng '+E(x.g.label)+'</td>'+sub.map(function(v){ return '<td class="n">'+num(v)+'</td>'; }).join('')+'</tr>';
  });
  var dt = (d && d.ngay_vb) ? String(d.ngay_vb).slice(0,10).split('-') : null;
  var dateTxt = (c.place ? c.place+', ' : '')+(dt ? ('ngày '+parseInt(dt[2],10)+' tháng '+parseInt(dt[1],10)+' năm '+dt[0]) : 'ngày ..... tháng ..... năm .......');
  var qTxt = _ppIsYear() ? ('NĂM '+_PP.year) : ('QUÝ '+_PP.q+' NĂM '+_PP.year);
  var land = c.orient==='landscape' || (c.orient!=='portrait' && cols.length > 9);
  var fs = cols.length > 12 ? 9.5 : (cols.length > 9 ? 10.5 : 11.5);
  var note = (d && d.note) ? d.note : '';
  return '<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Bảng phân phối thuốc '+E(_ppPerLabel())+(d&&d.so_vb?' - '+E(d.so_vb):'')+'</title><style>'
    + '@page{size:A4 '+(land?'landscape':'portrait')+';margin:14mm 12mm 14mm 16mm}'
    + '*{box-sizing:border-box}body{font-family:"Times New Roman",Times,serif;color:#000;font-size:13px;margin:0}'
    + '.hd{display:flex;justify-content:space-between;gap:20px;text-align:center}.hd .a{width:40%}.hd .b{width:56%}'
    + '.hd .u{font-weight:bold}.hd .ln{display:inline-block;border-bottom:1px solid #000;padding-bottom:2px}'
    + '.so{margin-top:8px}.dt{margin-top:8px;font-style:italic}'
    + 'h1{font-size:15px;text-align:center;margin:18px 0 2px;font-weight:bold}.sb{text-align:center;font-style:italic;margin-bottom:10px}'
    + 'table{width:100%;border-collapse:collapse;font-size:'+fs+'px}th,td{border:1px solid #000;padding:2px 5px}'
    + 'thead th{font-weight:bold;text-align:center;vertical-align:middle}'
    + 'th.v{padding:4px 3px;vertical-align:middle;white-space:normal;line-height:1.2}th.v div{margin:0 auto}'
    + 'th.dv{font-weight:normal}td.c{text-align:center;width:34px}td.l{text-align:left;white-space:nowrap}td.n{text-align:right;white-space:nowrap}'
    + 'td.grp{font-weight:bold;font-style:italic;text-align:left;background:#f2f2f2}tr.sub td{font-weight:bold;font-style:italic}tr.tot td{font-weight:bold}'
    + 'thead{display:table-header-group}tr{page-break-inside:avoid}'
    + '.gc{margin-top:6px;font-style:italic}.ft{display:flex;justify-content:space-between;margin-top:18px;page-break-inside:avoid}'
    + '.nn{font-size:11.5px;width:50%}.nn b{font-style:italic}.nn div{padding-left:14px}.ky{width:40%;text-align:center}.ky .t{font-weight:bold;font-size:14px}.ky .n{font-weight:bold;margin-top:86px}'
    + '@media print{td.grp{-webkit-print-color-adjust:exact;print-color-adjust:exact}}'
    + '</style></head><body>'
    + '<div class="hd"><div class="a">'+(c.org1?'<div>'+E(c.org1)+'</div>':'')+'<div class="u"><span class="ln">'+E(c.org2)+'</span></div>'
      + '<div class="so">Số: '+(d&&d.so_vb ? E(d.so_vb) : '............')+'</div></div>'
    + '<div class="b"><div class="u">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div><div class="u"><span class="ln">Độc lập - Tự do - Hạnh phúc</span></div>'
      + '<div class="dt">'+E(dateTxt)+'</div></div></div>'
    + '<h1>BẢNG PHÂN PHỐI THUỐC CHƯƠNG TRÌNH CHỐNG LAO - '+E(qTxt)+'</h1>'
    + '<div class="sb">'+(d&&d.title ? '('+E(d.title)+')' : (d ? '' : '(Tổng hợp các văn bản phân phối trong '+(_ppIsYear()?'năm':'quý')+')'))+'</div>'
    + '<table><thead><tr><th rowspan="2" style="width:34px">Stt</th><th rowspan="2">Tỉnh/ Đơn vị</th>'
      + cols.map(function(dn){ return '<th class="v"><div>'+E(dn)+'</div></th>'; }).join('')+'</tr>'
      + '<tr>'+cols.map(function(dn){ return '<th class="dv">('+E(_ppDvt(dn))+')</th>'; }).join('')+'</tr></thead><tbody>'
      + body + '<tr class="tot"><td></td><td class="l">TỔNG CỘNG</td>'+tot.map(function(v){ return '<td class="n">'+num(v)+'</td>'; }).join('')+'</tr></tbody></table>'
    + '<div class="gc"><b>Ghi chú:</b> '+E(note)+'</div>'
    + '<div class="ft"><div class="nn"><b>Nơi nhận:</b>'+String(c.noiNhan||'').split(/\n/).filter(function(x){ return x.trim(); }).map(function(x){ return '<div>'+E(x.trim())+'</div>'; }).join('')+'</div>'
      + '<div class="ky"><div class="t">'+E(c.signTitle)+'</div><div class="n">'+E(c.signName)+'</div></div></div>'
    + '</body></html>';
}
function ppPrint(){
  var g = function(id){ var e = document.getElementById(id); return e ? e.value : ''; };
  var c = { org1:g('pp-p-org1').trim(), org2:g('pp-p-org2').trim(), place:g('pp-p-place').trim(), signTitle:g('pp-p-st').trim(), signName:g('pp-p-sn').trim(), noiNhan:g('pp-p-nn'), orient:g('pp-p-or')||'auto' };
  try{ localStorage.setItem('pp_print_'+_PP.issuer, JSON.stringify(c)); }catch(e){ _swallow(e); }
  var html = _ppPrintHtml(c);
  var w = window.open('', '_blank', 'width=1000,height=800');
  if(!w){ toast('Trình duyệt đang chặn cửa sổ in — cho phép cửa sổ bật lên (pop-up) cho trang này rồi bấm In lại','var(--danger)'); return; }
  var ov = document.getElementById('pp_ov'); if(ov) ov.remove();
  w.document.open(); w.document.write(html); w.document.close();
  setTimeout(function(){ try{ w.focus(); w.print(); }catch(e){ _swallow(e); } }, 350);
}

function _isoLocalPP(d){ return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2); }

// ── Ngay lúc đơn vị gõ số vào ô Nhập tuyến trên ở tab Báo cáo: hỏi "nhận theo văn bản nào" ──
//   Chỉ hỏi khi quý đó có văn bản phân thuốc này cho đơn vị và lô chưa được ghi nhận. Có nút Bỏ qua (không hỏi lại lô đó trong phiên).
var _ppAskSkip = {}, _ppAskCache = {};
async function _ppDocsForUnit(unitId, period){
  var ck = unitId+'|'+period, c = _ppAskCache[ck];
  if(c && Date.now()-c.ts < 120000) return c.v;
  var out = {docs:[], lines:[], recs:[]};
  try{
    var rd = await fetch(SUPA_URL+'/rest/v1/pp_lines?to_unit_id=eq.'+encodeURIComponent(unitId)+'&select=doc_id,drug,qty', {headers:_supaHdr, cache:'no-store'});
    if(!rd.ok){ _ppAskCache[ck] = {ts:Date.now(), v:null}; return null; }
    var lines = await rd.json(), ids = {}; lines.forEach(function(l){ ids[l.doc_id]=1; });
    var list = Object.keys(ids);
    if(list.length){
      var r2 = await fetch(SUPA_URL+'/rest/v1/pp_docs?id='+_ppIn(list)+'&period=eq.'+encodeURIComponent(period)+'&select=*', {headers:_supaHdr, cache:'no-store'});
      out.docs = (r2.ok ? await r2.json() : []).filter(function(d){ return !_ppIsDraft(d); });
      var ok = {}; out.docs.forEach(function(d){ ok[d.id]=1; });
      out.lines = lines.filter(function(l){ return ok[l.doc_id]; });
      if(out.docs.length){
        var r3 = await fetch(SUPA_URL+'/rest/v1/pp_receipts?unit_id=eq.'+encodeURIComponent(unitId)+'&kind=eq.link&doc_id='+_ppIn(out.docs.map(function(d){ return d.id; }))+'&select=*', {headers:_supaHdr, cache:'no-store'});
        out.recs = r3.ok ? await r3.json() : [];
      }
    }
  }catch(e){ return null; }
  _ppAskCache[ck] = {ts:Date.now(), v:out};
  return out;
}
async function _ppAskLink(row, qty){
  try{
    if(!_supaOnline || !row || !(qty>0)) return;
    var uid = _rowUid(row); if(!uid || !(isAdmin() || canWriteUnit(uid))) return;
    var per = row.bcMonth || _currentPeriodKey(); if(!per) return;
    var qk = _isQKey(per) ? per : (String(per).slice(0,4)+'-Q'+(Math.floor((parseInt(String(per).slice(5,7),10)-1)/3)+1));
    var sk = uid+'|'+per+'|'+_normStr(row.drug)+'|'+row.lot+'|'+(row.exp||'');
    if(_ppAskSkip[sk]) return;
    var D = await _ppDocsForUnit(uid, qk); if(!D || !D.docs.length) return;
    var nd = _normStr(row.drug);
    var cand = D.docs.filter(function(d){ return D.lines.some(function(l){ return l.doc_id===d.id && _normStr(l.drug)===nd; }); });
    if(!cand.length) return;
    var cur = D.recs.filter(function(x){ return _normStr(x.drug)===nd && x.period===per && x.lot===row.lot && (x.exp||'')===(row.exp||''); })[0];
    if(cur && Number(cur.qty)===qty) return;
    if(document.getElementById('pp_ask')) return;
    var ov = document.createElement('div'); ov.id='pp_ask'; ov.className='app-popup';
    ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:999999;display:flex;align-items:center;justify-content:center';
    ov.innerHTML = '<div style="background:#fff;border-radius:14px;width:min(440px,94vw);padding:18px 20px;box-shadow:0 20px 60px rgba(0,0,0,.3)">'
      + '<div style="font-size:15px;font-weight:800;color:#1e293b;margin-bottom:6px">Nhập theo văn bản phân phối nào?</div>'
      + '<div style="font-size:12.5px;color:#475569;line-height:1.6;margin-bottom:10px">Vừa nhập <b>'+fmtNum(qty)+'</b> · <b>'+_ppEsc(row.drug)+'</b> · lô <b>'+_ppEsc(row.lot)+'</b> ('+_ppEsc(_keyToLabel(per))+').</div>'
      + '<select id="pp-ask-sel" style="width:100%;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;margin-bottom:14px">'
      + cand.map(function(d){ var q=0; D.lines.forEach(function(l){ if(l.doc_id===d.id && _normStr(l.drug)===nd) q+=Number(l.qty)||0; });
          return '<option value="'+d.id+'"'+(cur&&cur.doc_id===d.id?' selected':'')+'>'+_ppEsc(_ppDocLabel(d))+' — phân '+fmtNum(q)+'</option>'; }).join('')
      + '</select><div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn btn-outline" id="pp-ask-no" style="font-size:13px;padding:8px 16px;border-radius:18px">Bỏ qua</button>'
      + '<button class="btn btn-primary" id="pp-ask-ok" style="font-size:13px;padding:8px 16px;border-radius:18px">Ghi nhận</button></div></div>';
    document.body.appendChild(ov);
    document.getElementById('pp-ask-no').onclick = function(){ _ppAskSkip[sk]=1; ov.remove(); };
    document.getElementById('pp-ask-ok').onclick = async function(){
      var docId = document.getElementById('pp-ask-sel').value; ov.remove();
      try{
        var olds = D.recs.filter(function(x){ return _normStr(x.drug)===nd && x.period===per && x.lot===row.lot && (x.exp||'')===(row.exp||''); });
        if(olds.length){ await fetch(SUPA_URL+'/rest/v1/pp_receipts?id=in.('+olds.map(function(x){ return x.id; }).join(',')+')', {method:'DELETE', headers:_ppHd({'Prefer':'return=minimal'})}); }
        var r = await fetch(SUPA_URL+'/rest/v1/pp_receipts', {method:'POST', headers:_ppHd({'Prefer':'return=minimal'}),
          body:JSON.stringify([{doc_id:docId, unit_id:uid, kind:'link', period:per, drug:row.drug, lot:row.lot, exp:row.exp||'', qty:qty}])});
        if(!r.ok) throw new Error(await _ppErr(r));
        delete _ppAskCache[uid+'|'+qk]; _PP.key = '';
        toast('✓ Đã ghi nhận theo văn bản','var(--success)');
      }catch(e){ toast('✗ Chưa ghi nhận được theo văn bản: '+((e&&e.message)||e),'var(--danger)'); }
    };
  }catch(e){ console.warn('[phân phối] hỏi văn bản lỗi', e); }
}
(function(){
  if(typeof window.updField !== 'function' || window.updField._pp) return;
  var orig = window.updField;
  var wrapped = function(prefix, rowIdx, field, val){
    var row = null, before = null;
    if(field === 'n1'){ try{ var arr = prefix==='bvph' ? bvphData : bcData, i = getReal(prefix, rowIdx); if(i>=0){ row = arr[i]; before = Number(row.n1)||0; } }catch(e){ _swallow(e); } }
    var res = orig.apply(this, arguments);
    if(row){ var after = Number(row.n1)||0; if(after>0 && after!==before) setTimeout(function(){ _ppAskLink(row, after); }, 300); }
    return res;
  };
  wrapped._pp = true; window.updField = wrapped;
})();
