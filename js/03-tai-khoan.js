const REGIONS={bac:'Miền Bắc',trung:'Miền Trung',dong:'Miền Đông',tay:'Miền Tây'};
// Tên kho miền / kho toàn quốc: lấy từ cây đơn vị trên Supabase (không viết cứng)
function _treeUnitName(pred, fallback){
  try{ var u = (window.UNITS_TREE || []).find(pred); return (u && u.name) ? u.name : fallback; }catch(e){ return fallback; }
}
function _khoMienLabel(r){ return _treeUnitName(function(u){ return u.utype==='kho_mien' && u.mien===r; }, 'Kho miền '+(REGIONS[r]||r).replace(/^Miền /,'')); }
function _khoTqLabel(){ return _treeUnitName(function(u){ return u.utype==='kho_tq' || !u.parent_id; }, 'Kho toàn quốc'); }
const ROLES=[
  {val:'kho_tq',      label:'C1 — Kho toàn quốc',                    prefix:'tq'},
  {val:'kho_mien',    label:'C2 — Kho miền',                         prefix:'km'},
  {val:'bv_dm_mien',  label:'C3.1 — Bệnh viện đầu mối miền',         prefix:'bvm'},
  {val:'bv_ngoai',    label:'C3.2 — Bệnh viện ngoài',                prefix:'bvn'},
  {val:'ttksbt_mien', label:'C3.3 — Trung tâm KSBT đầu mối miền',    prefix:'ttm'},
  {val:'bv_dm_tinh',  label:'C3.4 — Bệnh viện đầu mối tỉnh/TP',      prefix:'bvt'},
  {val:'bv_kv_tinh',  label:'C4.1 — Bệnh viện đầu mối khu vực',      prefix:'bvkv'},
  {val:'ttksbt_tinh', label:'C4.2 — Trung tâm KSBT tỉnh',            prefix:'ttt'},
  {val:'kho_noitru',  label:'C5.1 — Kho nội trú bệnh viện',          prefix:'nt'},
  {val:'dvcs',        label:'C5.2 — Đơn vị cơ sở',                   prefix:'dvcs'},
];
const RC={
  kho_tq:     {color:'#185070',bg:'#E1F5EE'},
  kho_mien:   {color:'#2880B8',bg:'#E1F5EE'},
  bv_dm_mien: {color:'#185FA5',bg:'#E6F1FB'},
  bv_ngoai:   {color:'#5F5E5A',bg:'#F1EFE8'},
  ttksbt_mien:{color:'#0E7490',bg:'#E0F2F7'},
  bv_dm_tinh: {color:'#993C1D',bg:'#FAECE7'},
  bv_kv_tinh: {color:'#B45309',bg:'#FAEEDA'},
  ttksbt_tinh:{color:'#0891B2',bg:'#E5F6FB'},
  kho_noitru: {color:'#5F5E5A',bg:'#F1EFE8'},
  dvcs:       {color:'#7C3AED',bg:'#EDE9FE'}
};
const TINH_63 = {
  bac: [
    'TP. Hà Nội','TP. Hải Phòng','Tỉnh Quảng Ninh','Tỉnh Bắc Giang','Tỉnh Bắc Ninh',
    'Tỉnh Thái Nguyên','Tỉnh Lạng Sơn','Tỉnh Cao Bằng','Tỉnh Hà Giang','Tỉnh Tuyên Quang',
    'Tỉnh Yên Bái','Tỉnh Lào Cai','Tỉnh Điện Biên','Tỉnh Lai Châu','Tỉnh Sơn La',
    'Tỉnh Hòa Bình','Tỉnh Phú Thọ','Tỉnh Vĩnh Phúc','Tỉnh Bắc Kạn',
    'Tỉnh Hải Dương','Tỉnh Hưng Yên','Tỉnh Hà Nam','Tỉnh Nam Định','Tỉnh Ninh Bình','Tỉnh Thái Bình',
    'Tỉnh Thanh Hóa','Tỉnh Nghệ An','Tỉnh Hà Tĩnh',
  ],
  trung: [
    'TP. Đà Nẵng','Tỉnh Thừa Thiên Huế','Tỉnh Quảng Nam','Tỉnh Quảng Ngãi','Tỉnh Quảng Bình','Tỉnh Quảng Trị',
    'Tỉnh Bình Định','Tỉnh Phú Yên','Tỉnh Khánh Hòa','Tỉnh Ninh Thuận','Tỉnh Bình Thuận',
    'Tỉnh Kon Tum','Tỉnh Gia Lai','Tỉnh Đắk Lắk','Tỉnh Đắk Nông','Tỉnh Lâm Đồng',
  ],
  dong: [
    'TP. Hồ Chí Minh','Tỉnh Bình Dương','Tỉnh Đồng Nai','Tỉnh Bà Rịa-Vũng Tàu',
    'Tỉnh Bình Phước','Tỉnh Tây Ninh','Tỉnh Long An',
  ],
  tay: [
    'TP. Cần Thơ','Tỉnh An Giang','Tỉnh Kiên Giang','Tỉnh Đồng Tháp','Tỉnh Tiền Giang',
    'Tỉnh Vĩnh Long','Tỉnh Bến Tre','Tỉnh Trà Vinh','Tỉnh Sóc Trăng',
    'Tỉnh Hậu Giang','Tỉnh Bạc Liêu','Tỉnh Cà Mau',
  ],
};

const TINH_34 = {
  bac: [
    'TP. Hà Nội','TP. Hải Phòng','Tỉnh Quảng Ninh',
    'Tỉnh Bắc Ninh',    // Bắc Giang + Bắc Ninh
    'Tỉnh Thái Nguyên', // Bắc Kạn + Thái Nguyên
    'Tỉnh Lạng Sơn','Tỉnh Cao Bằng',
    'Tỉnh Lào Cai',     // Lào Cai + Yên Bái
    'Tỉnh Tuyên Quang', // Hà Giang + Tuyên Quang
    'Tỉnh Điện Biên','Tỉnh Lai Châu','Tỉnh Sơn La',
    'Tỉnh Phú Thọ',     // Hòa Bình + Vĩnh Phúc + Phú Thọ
    'Tỉnh Hưng Yên',    // Hưng Yên + Thái Bình
    'Tỉnh Ninh Bình',   // Hà Nam + Nam Định + Ninh Bình
    'Tỉnh Thanh Hóa','Tỉnh Nghệ An','Tỉnh Hà Tĩnh',
  ],
  trung: [
    'TP. Đà Nẵng',      // Đà Nẵng + Quảng Nam
    'TP. Huế',          // Thừa Thiên Huế
    'Tỉnh Quảng Trị',   // Quảng Bình + Quảng Trị
    'Tỉnh Quảng Ngãi',  // Quảng Ngãi + Kon Tum
    'Tỉnh Gia Lai',     // Gia Lai + Bình Định
    'Tỉnh Đắk Lắk',    // Đắk Lắk + Phú Yên
    'Tỉnh Lâm Đồng',   // Đắk Nông + Lâm Đồng
    'Tỉnh Khánh Hòa',  // Khánh Hòa + Ninh Thuận
  ],
  dong: [
    'TP. Hồ Chí Minh',  // HCM + Bình Dương + BR-VT
    'Tỉnh Đồng Nai',    // Đồng Nai + Bình Phước
    'Tỉnh Tây Ninh',    // Tây Ninh + Long An
  ],
  tay: [
    'TP. Cần Thơ',      // Cần Thơ + Sóc Trăng + Hậu Giang
    'Tỉnh An Giang',    // Kiên Giang + An Giang
    'Tỉnh Đồng Tháp',  // Đồng Tháp + Tiền Giang
    'Tỉnh Vĩnh Long',  // Vĩnh Long + Bến Tre + Trà Vinh
    'Tỉnh Cà Mau',     // Cà Mau + Bạc Liêu
  ],
};

// ══════════════════════════════════════════════════════════════
// BẢN ĐỒ GHÉP TỈNH 63 → 34 (Nghị quyết 202/2025/QH15, hiệu lực 01/07/2025)
// key = tên tỉnh MỚI (đúng chuỗi trong TINH_34) · value = danh sách tỉnh CŨ đã gộp vào.
// Chỉ liệt kê tỉnh có ≥2 tiền thân; 11 tỉnh giữ nguyên không cần.
// ══════════════════════════════════════════════════════════════
const MERGE_MAP = {
  'TP. Hải Phòng':    ['TP. Hải Phòng','Tỉnh Hải Dương'],
  'Tỉnh Bắc Ninh':    ['Tỉnh Bắc Ninh','Tỉnh Bắc Giang'],
  'Tỉnh Thái Nguyên': ['Tỉnh Thái Nguyên','Tỉnh Bắc Kạn'],
  'Tỉnh Lào Cai':     ['Tỉnh Lào Cai','Tỉnh Yên Bái'],
  'Tỉnh Tuyên Quang': ['Tỉnh Tuyên Quang','Tỉnh Hà Giang'],
  'Tỉnh Phú Thọ':     ['Tỉnh Phú Thọ','Tỉnh Vĩnh Phúc','Tỉnh Hòa Bình'],
  'Tỉnh Hưng Yên':    ['Tỉnh Hưng Yên','Tỉnh Thái Bình'],
  'Tỉnh Ninh Bình':   ['Tỉnh Ninh Bình','Tỉnh Nam Định','Tỉnh Hà Nam'],
  'TP. Đà Nẵng':      ['TP. Đà Nẵng','Tỉnh Quảng Nam'],
  'Tỉnh Quảng Trị':   ['Tỉnh Quảng Trị','Tỉnh Quảng Bình'],
  'Tỉnh Quảng Ngãi':  ['Tỉnh Quảng Ngãi','Tỉnh Kon Tum'],
  'Tỉnh Gia Lai':     ['Tỉnh Gia Lai','Tỉnh Bình Định'],
  'Tỉnh Đắk Lắk':    ['Tỉnh Đắk Lắk','Tỉnh Phú Yên'],
  'Tỉnh Lâm Đồng':   ['Tỉnh Lâm Đồng','Tỉnh Đắk Nông','Tỉnh Bình Thuận'],
  'Tỉnh Khánh Hòa':  ['Tỉnh Khánh Hòa','Tỉnh Ninh Thuận'],
  'TP. Hồ Chí Minh':  ['TP. Hồ Chí Minh','Tỉnh Bình Dương','Tỉnh Bà Rịa-Vũng Tàu'],
  'Tỉnh Đồng Nai':    ['Tỉnh Đồng Nai','Tỉnh Bình Phước'],
  'Tỉnh Tây Ninh':    ['Tỉnh Tây Ninh','Tỉnh Long An'],
  'TP. Cần Thơ':      ['TP. Cần Thơ','Tỉnh Sóc Trăng','Tỉnh Hậu Giang'],
  'Tỉnh Vĩnh Long':   ['Tỉnh Vĩnh Long','Tỉnh Bến Tre','Tỉnh Trà Vinh'],
  'Tỉnh Đồng Tháp':   ['Tỉnh Đồng Tháp','Tỉnh Tiền Giang'],
  'Tỉnh Cà Mau':      ['Tỉnh Cà Mau','Tỉnh Bạc Liêu'],
  'Tỉnh An Giang':    ['Tỉnh An Giang','Tỉnh Kiên Giang'],
};
// Cấp có gắn tỉnh → bắt buộc chọn "tỉnh trước sáp nhập" khi tỉnh là tỉnh ghép
const CAP_CO_TINH = ['bv_dm_tinh','bv_kv_tinh','ttksbt_tinh','kho_noitru','dvcs'];



// ══════════════════════════════════════════════════════════════
// QUẢN LÝ TÊN TỈNH/TP — lớp "override" (đổi tên không cần sửa code)
// key = tên GỐC trong code (bất biến) · value = tên hiển thị mới.
// Hiện lưu trong RAM. Khi nối Supabase: chỉ sửa 2 hàm load/persist bên dưới.
// ══════════════════════════════════════════════════════════════
let PROVINCE_OVERRIDES = {};   // vd: { 'Tỉnh Quảng Ninh': 'TP. Quảng Ninh' }

function tinhDisplay(orig){ return PROVINCE_OVERRIDES[orig] || orig; }
function esc(s){ return _escH(s); }   // ARC-03: một hàm escape duy nhất (_escH)

// ── Lưu trên Supabase: settings.key = 'province_names' → {tên gốc: tên hiển thị} ──
async function loadProvinceNames(){
  const v = await _tkSettingsGet('province_names');
  if(v && typeof v==='object' && !Array.isArray(v)){
    PROVINCE_OVERRIDES = {};
    Object.keys(v).forEach(k=>{ if(v[k] && v[k]!==k) PROVINCE_OVERRIDES[k]=String(v[k]); });
    try{ refreshTinhEverywhere(); }catch(e){ _swallow(e); }
  }
}
let _pnSaveTimer=null;
async function persistProvinceName(orig, disp){
  // Gom các thay đổi trong cùng 1 lần bấm Lưu → ghi 1 lần cả bảng
  clearTimeout(_pnSaveTimer);
  _pnSaveTimer=setTimeout(function(){
    _tkSettingsPut('province_names', PROVINCE_OVERRIDES)
      .catch(e=>showToast('❌ Chưa lưu được tên tỉnh lên hệ thống: '+(e.message||e)));
  }, 200);
}

// ── Editor UI ──
let _peMode='63';
function openProvinceEditor(mode){ _peMode = mode || _sapNhapMode || '63'; renderProvinceEditor(); document.getElementById('pe-overlay').style.display='flex'; }
function closeProvinceEditor(){ document.getElementById('pe-overlay').style.display='none'; }
function setPeMode(m){ _peMode = m; renderProvinceEditor(); }

function renderProvinceEditor(){
  const setAct=(id,on)=>{const e=document.getElementById(id); if(e) e.classList.toggle('act',on);};
  setAct('pe-tab-63',_peMode==='63'); setAct('pe-tab-34',_peMode==='34');
  setAct('pe-tab-merge',_peMode==='merge'); setAct('pe-tab-ugroup',_peMode==='ugroup'); setAct('pe-tab-umerge',_peMode==='umerge');
  if(_peMode==='merge'){ renderMergeEditor(); return; }
  if(_peMode==='ugroup'){ renderUnitGroupEditor(); return; }
  if(_peMode==='umerge'){ renderUnitMergeEditor(); return; }
  const src = (_peMode==='34') ? TINH_34 : TINH_63;
  let html='', changed=0;
  ['bac','trung','dong','tay'].forEach(r=>{
    const list = src[r] || [];
    html += `<div class="pe-region">${REGIONS[r]} <span class="pe-count">${list.length}</span></div>`;
    list.forEach((orig,i)=>{
      const disp = tinhDisplay(orig);
      const isChanged = disp!==orig; if(isChanged) changed++;
      const id = `pe_${r}_${i}`;
      html += `<div class="pe-row${isChanged?' pe-row-changed':''}" id="${id}_row">
        <div class="pe-orig" title="Tên gốc trong hệ thống">${esc(orig)}</div>
        <span class="pe-arrow">→</span>
        <input class="fi pe-inp" id="${id}" value="${esc(disp)}" data-orig="${esc(orig)}" oninput="onPeInput(this)">
        <button class="btn btn-ghost pe-reset" title="Khôi phục tên gốc" onclick="peResetRow('${id}')">↺</button>
      </div>`;
    });
  });
  document.getElementById('pe-body').innerHTML = html;
  document.getElementById('pe-changed').textContent = changed;
  document.getElementById('pe-foot-r').style.display='';
  document.getElementById('pe-foot-hint').style.display='';
}
function renderMergeEditor(){
  let html=`<div class="pe-region">Nhóm miền đã gộp <span class="pe-count">${REGION_MERGES.length}</span></div>`;
  if(!REGION_MERGES.length){
    html+=`<div class="rm-empty">Chưa có nhóm gộp nào. Tạo nhóm mới bên dưới.</div>`;
  } else {
    REGION_MERGES.forEach(g=>{
      const mems=g.members.map(k=>REGIONS[k]||k).join('  +  ');
      html+=`<div class="rm-item">
        <div><div class="rm-title">🗺️ ${esc(g.name)}</div><div class="rm-sub">${esc(mems)}</div></div>
        <button class="btn btn-ghost rm-undo" onclick="removeRegionMerge('${g.id}')">↩ Bỏ gộp</button>
      </div>`;
    });
  }
  const avail=BASE_REGIONS.filter(k=>!mergeOf(k));
  html+=`<div class="pe-region" style="margin-top:16px">Tạo nhóm gộp mới</div>`;
  if(avail.length<2){
    html+=`<div class="rm-empty">Không còn đủ 2 miền chưa gộp để tạo nhóm mới.</div>`;
  } else {
    html+=`<div class="rm-checks">${avail.map(k=>`<label class="rm-chk"><input type="checkbox" class="rm-mem" value="${k}"> ${REGIONS[k]}</label>`).join('')}</div>
      <div class="rm-name-row">
        <input class="fi" id="rgn-name" placeholder="Tên miền mới (vd: Miền Nam)">
        <button class="btn btn-pri" onclick="addRegionMerge()">🗺️ Gộp</button>
      </div>`;
  }
  html+=`<div class="rm-hint">Gộp chỉ đổi cách hiển thị &amp; nhóm — dữ liệu gốc (miền của từng tài khoản) giữ nguyên, bỏ gộp là quay lại như cũ.</div>`;
  document.getElementById('pe-body').innerHTML=html;
  document.getElementById('pe-changed').textContent='0';
  document.getElementById('pe-foot-r').style.display='none'; // ẩn nút Lưu tên (gộp áp dụng ngay)
  document.getElementById('pe-foot-hint').style.display='none';
}

// ── Bộ chọn đơn vị dùng chung ──
function hideFoot(){ document.getElementById('pe-foot-r').style.display='none'; document.getElementById('pe-foot-hint').style.display='none'; }
function capsPresent(){ return CAP_ORDER.filter(c=>accounts.some(a=>a.cap===c && !isAbsorbed(a.id))); }
function unitsByCap(cap){ return accounts.filter(a=>!isAbsorbed(a.id) && a.cap===cap).sort((x,y)=>String(x.ten).localeCompare(String(y.ten),'vi')); }
function fillCapSelect(id){
  const sel=document.getElementById(id); if(!sel)return; const cur=sel.value;
  const caps=capsPresent();
  sel.innerHTML=caps.length?caps.map(c=>`<option value="${c}">${capLabel(c)}</option>`).join(''):'<option value="">(chưa có đơn vị)</option>';
  if([...sel.options].some(o=>o.value===cur)) sel.value=cur;
}
function fillUnitChecks(prefix){
  const cap=document.getElementById(prefix+'-cap').value;
  const list=unitsByCap(cap);
  document.getElementById(prefix+'-list').innerHTML = list.length
    ? list.map(a=>`<label class="u-chk"><input type="checkbox" class="${prefix}-mem" value="${a.id}"> ${esc(a.ten)} <span class="u-user">@${a.username}</span></label>`).join('')
    : '<div class="rm-empty">Không có đơn vị ở cấp này.</div>';
}
function fillMergePicker(){
  const cap=document.getElementById('um-cap').value;
  const list=unitsByCap(cap);
  const surv=document.getElementById('um-survivor'); const curS=surv.value;
  surv.innerHTML='<option value="">-- Chọn đơn vị giữ lại --</option>'+list.map(a=>`<option value="${a.id}">${esc(a.ten)} (@${a.username})</option>`).join('');
  if([...surv.options].some(o=>o.value===curS)) surv.value=curS;
  const sv=+surv.value||0;
  const others=list.filter(a=>a.id!==sv);
  document.getElementById('um-list').innerHTML = others.length
    ? others.map(a=>`<label class="u-chk"><input type="checkbox" class="um-abs" value="${a.id}"> ${esc(a.ten)} <span class="u-user">@${a.username}</span></label>`).join('')
    : '<div class="rm-empty">Không có đơn vị khác cùng cấp.</div>';
}

// ── Tab "Gom đơn vị" ──
function renderUnitGroupEditor(){
  hideFoot();
  let html=`<div class="pe-region">Nhóm hiển thị đã tạo <span class="pe-count">${UNIT_GROUPS.length}</span></div>`;
  if(!UNIT_GROUPS.length) html+=`<div class="rm-empty">Chưa có nhóm nào.</div>`;
  else UNIT_GROUPS.forEach(g=>{
    const names=g.members.map(id=>{const a=acc(id);return a?a.ten:'(đã xóa)';}).join('  +  ');
    html+=`<div class="rm-item"><div><div class="rm-title">🔗 ${esc(g.name)}</div><div class="rm-sub">${esc(names)}</div></div>
      <button class="btn btn-ghost rm-undo" onclick="removeUnitGroup('${g.id}')">↩ Bỏ gom</button></div>`;
  });
  html+=`<div class="pe-region" style="margin-top:16px">Tạo nhóm hiển thị mới</div>
    <div class="rm-hint" style="margin:0 0 8px">Gom 2+ đơn vị CÙNG CẤP cho gọn sơ đồ. Vẫn là các tài khoản riêng — bỏ gom là về như cũ.</div>
    <div class="u-caprow"><span class="u-lbl">Cấp:</span><select class="fi u-cap" id="ug-cap" onchange="fillUnitChecks('ug')"></select></div>
    <div class="u-list" id="ug-list"></div>
    <div class="rm-name-row"><input class="fi" id="ug-name" placeholder="Tên nhóm (vd: Cụm BV phía Tây)"><button class="btn btn-pri" onclick="addUnitGroup()">🔗 Gom</button></div>`;
  document.getElementById('pe-body').innerHTML=html;
  fillCapSelect('ug-cap'); fillUnitChecks('ug');
}

// ── Tab "Hợp nhất đơn vị" ──
function renderUnitMergeEditor(){
  hideFoot();
  let html=`<div class="pe-region">Đã hợp nhất <span class="pe-count">${UNIT_MERGES.length}</span></div>`;
  if(!UNIT_MERGES.length) html+=`<div class="rm-empty">Chưa có hợp nhất nào.</div>`;
  else UNIT_MERGES.forEach(m=>{
    const s=acc(m.survivorId); const abs=m.absorbed.map(x=>{const a=acc(x.id);return a?a.ten:'?';}).join(', ');
    html+=`<div class="rm-item"><div><div class="rm-title">⛙ Giữ lại: ${esc(s?s.ten:'?')}</div>
      <div class="rm-sub">Đã nhập: ${esc(abs)} · ${m.date}</div></div>
      <button class="btn btn-ghost rm-undo" onclick="undoUnitMerge('${m.id}')">↩ Tách lại</button></div>`;
  });
  html+=`<div class="pe-region" style="margin-top:16px">Hợp nhất đơn vị mới</div>
    <div class="rm-hint" style="margin:0 0 8px">Chọn cấp → đơn vị GIỮ LẠI và các đơn vị BỊ HỢP NHẤT (cùng cấp). Cấp dưới tự trỏ về đơn vị giữ lại; Tách lại bất cứ lúc nào.</div>
    <div class="u-caprow"><span class="u-lbl">Cấp:</span><select class="fi u-cap" id="um-cap" onchange="fillMergePicker()"></select></div>
    <div class="u-caprow"><span class="u-lbl">Giữ lại:</span><select class="fi" id="um-survivor" style="flex:1" onchange="fillMergePicker()"></select></div>
    <div class="u-sublbl">Đơn vị bị hợp nhất:</div>
    <div class="u-list" id="um-list"></div>
    <div class="rm-name-row" style="justify-content:flex-end"><button class="btn btn-pri" onclick="doUnitMerge()">⛙ Hợp nhất</button></div>`;
  document.getElementById('pe-body').innerHTML=html;
  fillCapSelect('um-cap'); fillMergePicker();
}
function onPeInput(inp){
  const orig = inp.getAttribute('data-orig');
  const val = inp.value.trim();
  const row = document.getElementById(inp.id+'_row');
  if(row) row.classList.toggle('pe-row-changed', val!==orig && val!=='');
  document.getElementById('pe-changed').textContent = document.querySelectorAll('#pe-body .pe-row-changed').length;
}
function peResetRow(id){ const inp=document.getElementById(id); if(!inp) return; inp.value = inp.getAttribute('data-orig'); onPeInput(inp); }

// Dựng lại mọi nơi đang hiển thị tên tỉnh (dropdown đang mở + bảng + cây)
function refreshTinhEverywhere(){
  const r = document.getElementById('sel-region')?.value;
  if(r){ try{ fillTinh(r,_sapNhapMode); }catch(e){ _swallow(e); } }
  updateStats(); renderTree(); renderTable();
}

function saveProvinceEditor(){
  const inps = document.querySelectorAll('#pe-body .pe-inp');
  let applied=0; const cascade=[];
  inps.forEach(inp=>{
    const orig   = inp.getAttribute('data-orig');
    const oldDisp= tinhDisplay(orig);              // tên đang lưu/đang hiển thị
    const newDisp= inp.value.trim() || orig;       // rỗng ⇒ quay về tên gốc
    if(newDisp === oldDisp) return;
    if(newDisp === orig) delete PROVINCE_OVERRIDES[orig];
    else                 PROVINCE_OVERRIDES[orig] = newDisp;
    persistProvinceName(orig, newDisp);            // stub Supabase
    cascade.push({oldDisp, newDisp});
    applied++;
  });
  // Cascade: cập nhật tài khoản đã tạo đang gắn tên tỉnh cũ (khớp chính xác)
  let touched=0;
  cascade.forEach(c=>{
    accounts.forEach(a=>{
      if(a.parent === c.oldDisp){ a.parent = c.newDisp; touched++; }
      if(a.tinh   === c.oldDisp){ a.tinh   = c.newDisp; }
      if(a.tinhCu === c.oldDisp){ a.tinhCu = c.newDisp; }
    });
  });
  refreshTinhEverywhere();
  renderProvinceEditor();
  showToast(applied ? `✅ Đã cập nhật ${applied} tên tỉnh/TP${touched?` · ${touched} tài khoản`:''}` : 'Không có thay đổi nào');
  if(applied) closeProvinceEditor();
}

let accounts=[],nextId=1,usedNames=new Set(),filterMien='',curPage=1;
const PAGE_SZ=10;
let passMode='auto',suggs=[],rmId=null,rmPass='',_sapNhapMode='34';
// Quyền admin lấy từ tài khoản đang đăng nhập (không cứng)
Object.defineProperty(window,'IS_ADMIN',{get:function(){ return !!(window.currentUser && window.currentUser.role==='admin'); }, configurable:true});

// ══ STATS ══
// ══ STATS ══
// ── PHẠM VI TÀI KHOẢN theo vai trò (module NTP dùng mảng `accounts`) ──
// admin: tất cả · hub C3/C4 (không phải cấp lá): chính mình + cây con ·
// cấp lá dvcs/kho nội trú: CHỈ chính mình + tổ tiên (để biết ai quản lý).
function _acctVisible(a){
  var cu = window.currentUser;
  if(!cu || cu.role==='admin') return true;
  if(!a) return false;
  var myId = cu.unitId || '';
  if(myId && a.node_id && a.node_id===myId) return true;             // chính mình (theo node)
  if(cu.user && a.username && a.username===cu.user) return true;     // hoặc theo username
  var me = cu.path || (myId && UNIT_BY_ID[myId] ? UNIT_BY_ID[myId].path : '');
  if(!me) return false;
  var au = a.node_id ? UNIT_BY_ID[a.node_id] : null;
  var ap = au ? au.path : '';
  if(!ap) return false;
  var selfOrDesc = (ap===me || ap.indexOf(me+'/')===0);
  var myNode = myId ? UNIT_BY_ID[myId] : null;
  var isLeaf = !!(myNode && typeof _isLeafLevel==='function' && _isLeafLevel(myNode));
  if(!isLeaf) return selfOrDesc;                                     // hub: chính mình + cây con
  var ancestor = (me===ap || me.indexOf(ap+'/')===0);               // a là tổ tiên của mình
  return (ap===me) || ancestor;                                     // lá: chính mình + tổ tiên
}
function _acctIsOwn(a){
  var cu = window.currentUser; if(!cu||!a) return false;
  if(cu.role==='admin') return true;
  return (cu.unitId && a.node_id===cu.unitId) || (cu.user && a.username===cu.user);
}
// Dòng tài khoản của CHÍNH người đang đăng nhập (kể cả admin)
function _acctIsSelf(a){
  var cu = window.currentUser; return !!(cu && a && a.username && a.username===cu.user);
}
var TK_PASS_MIN = 8;   // độ dài mật khẩu tối thiểu (máy chủ cũng kiểm tra — sql/08)
// Vai trò gửi lên máy chủ: GIỮ NGUYÊN vai trò hiện có của tài khoản (bản cũ luôn gửi
// 'don_vi' → admin sửa/khoá dòng của chính mình là tự mất quyền quản trị).
function _tkDbRole(a){
  var r = (a && a.role) || 'don_vi';
  return r === 'donvi' ? 'don_vi' : r;
}
function _tkErr(code){
  var M = { ERR_AUTH:'Sai phiên đăng nhập hoặc mật khẩu — hãy đăng nhập lại', ERR_FORBIDDEN:'Không đủ quyền',
    ERR_DUP:'Trùng tên đăng nhập / mã đơn vị', ERR_EMPTY_PASS:'Mật khẩu không được để trống',
    ERR_WEAK_PASS:'Mật khẩu phải có ít nhất '+TK_PASS_MIN+' ký tự', ERR_NOT_FOUND:'Không tìm thấy tài khoản',
    ERR_SELF:'Không thể xoá tài khoản đang đăng nhập', ERR_IS_ADMIN:'Không thể xoá tài khoản quản trị',
    ERR_HAS_CHILD:'Còn đơn vị cấp dưới — xoá chúng trước', ERR_HAS_DATA:'Đơn vị đã có dữ liệu báo cáo' };
  return M[code] || String(code||'lỗi không rõ');
}
// Tham số upsert_account giữ nguyên mọi trường hiện có, chỉ đổi những gì truyền trong o
function _tkUpsertArgs(a, o){
  o = o || {};
  return {
    p_actor: window._authUser, p_actor_pass: window._authPass,
    p_user: a.username, p_name: ('name' in o) ? o.name : (a.accName || a.ten),
    p_unit_id: a.node_id, p_role: _tkDbRole(a),
    p_new_pass: o.pass || '', p_email: ('email' in o) ? o.email : (a.email||''),
    p_phone: ('phone' in o) ? o.phone : (a.phone||''),
    p_status: ('status' in o) ? o.status : (a.status==='no_account' ? 'active' : (a.status||'active'))
  };
}
// Lưu / đọc cấu hình nhỏ dạng JSON trong bảng settings (giống cấu hình miền 'regions')
// Hiện mật khẩu vừa tạo để admin sao chép và báo cho người phụ trách (không có máy chủ gửi email)
function _tkShowNewPass(ten, user, pass){
  var html = 'Tài khoản <b>@'+_escH(user)+'</b> ('+_escH(ten)+')<br><br>Mật khẩu:'
    + '<div style="font:700 18px monospace;background:#f1f5f9;border-radius:8px;padding:10px 14px;margin:8px 0;user-select:all;letter-spacing:1px">'+_escH(pass)+'</div>'
    + '<span style="font-size:12px;color:#b45309">⚠ Hãy sao chép và báo trực tiếp cho người phụ trách. Mật khẩu chỉ hiện 1 lần này.</span>';
  try{ navigator.clipboard && navigator.clipboard.writeText(pass).catch(_swallow); }catch(e){ _swallow(e); }
  _confirmModal('🔑 Mật khẩu tài khoản mới', html, function(){}, null, 'Đã sao chép');
}
async function _tkSettingsGet(key){
  if(!window._supaOnline) return null;
  try{
    var r = await fetch(SUPA_URL+'/rest/v1/settings?key=eq.'+encodeURIComponent(key)+'&select=value&limit=1',{headers:_supaHdr,cache:'no-store'});
    if(!r.ok) return null;
    var j = await r.json();
    return (j && j[0]) ? j[0].value : null;
  }catch(e){ console.warn('[settings] đọc '+key+' lỗi', e); return null; }
}
async function _tkSettingsPut(key, value){
  var hd = Object.assign({}, _supaHdr, {'Content-Type':'application/json','Prefer':'resolution=merge-duplicates,return=minimal'});
  var r = await fetch(SUPA_URL+'/rest/v1/settings?on_conflict=key',{method:'POST',headers:hd,
    body:JSON.stringify([{key:key, value:value}])});
  if(!r.ok){ var t = await r.text().catch(function(){return '';}); throw new Error('HTTP '+r.status+' '+t.slice(0,80)); }
}
function _tkGateButtons(){
  var isAdmin = !!(window.currentUser && window.currentUser.role==='admin');
  document.querySelectorAll('.tk-admin-btn').forEach(function(b){ b.style.display = isAdmin ? '' : 'none'; });
}
function updateStats(){
  var _L = accounts.filter(_acctVisible);
  var _U = _L.filter(a=>a.status!=='merged');                 // đơn vị còn hiệu lực
  var _A = _U.filter(a=>a.username && a.status!=='no_account'); // chỉ đơn vị ĐÃ có tài khoản
  document.getElementById('s-total').textContent=_A.length;
  document.getElementById('s-active').textContent=_L.filter(a=>a.status==='active').length;
  document.getElementById('s-locked').textContent=_L.filter(a=>a.status==='locked').length;
  document.getElementById('s-pending').textContent=_L.filter(a=>a.status==='pending').length;
  document.getElementById('s-units').textContent=_U.length;
  document.getElementById('sb-cnt').textContent=_A.length;
  try{ _tkGateButtons(); }catch(e){ _swallow(e); }
}


// ══ TREE ══
// ══ TREE ══
// Nhãn cấp đầy đủ (từ ROLES) cho cây sơ đồ
function capLabel(c){ const r=ROLES.find(x=>x.val===c); return r?r.label:c; }
// Mã cấp ngắn, vd "C4.1"
function capCode(c){ const r=ROLES.find(x=>x.val===c); return r?r.label.split(' — ')[0].trim():''; }
// Thứ tự cấp (để sắp xếp cây)
const CAP_ORDER=['kho_tq','kho_mien','bv_dm_mien','bv_ngoai','ttksbt_mien','bv_dm_tinh','bv_kv_tinh','ttksbt_tinh','kho_noitru','dvcs'];

// ══════════════════════════════════════════════════════════════
// GỘP MIỀN — lớp phủ hiển thị (không đổi dữ liệu gốc, đảo lại được)
// RAM hôm nay; Supabase sau (chỉ sửa load/persist bên dưới)
// ══════════════════════════════════════════════════════════════
const BASE_REGIONS=['bac','trung','dong','tay'];
let REGION_MERGES=[];   // [{id:'rm_...', name:'Miền Nam', members:['dong','tay']}]
function mergeOf(baseKey){ return REGION_MERGES.find(g=>g.members.includes(baseKey)); }
function regionDispName(baseKey){ const g=mergeOf(baseKey); return g?g.name:(REGIONS[baseKey]||baseKey); }
function regionTokenName(token){ const g=REGION_MERGES.find(x=>x.id===token); return g?g.name:(REGIONS[token]||token); }
function regionMembers(token){ const g=REGION_MERGES.find(x=>x.id===token); return g?g.members.slice():(token?[token]:[]); }
// Các KEY miền CÓ THẬT trong dữ liệu (ưu tiên thứ tự 4 miền chuẩn, rồi tới miền mới).
// Nhờ vậy cây hiện đúng số miền đang có: 3 thì 3, thêm miền thứ 4 thì tự thành 4.
function _liveRegionKeys(){
  const present={};
  (window.accounts||[]).forEach(a=>{ if(a.mien) present[a.mien]=1; });
  if(!Object.keys(present).length){ (window.UNITS_TREE||[]).forEach(u=>{ if(u.mien) present[u.mien]=1; }); }
  const ordered=[];
  BASE_REGIONS.forEach(k=>{ if(present[k]){ ordered.push(k); delete present[k]; } });
  Object.keys(present).sort((x,y)=>String(REGIONS[x]||x).localeCompare(String(REGIONS[y]||y),'vi')).forEach(k=>ordered.push(k));
  return ordered;
}
// Lấy TÊN miền từ node "Kho miền" trong cây đơn vị → REGIONS luôn khớp dữ liệu
// (vd key 'nam' → "Miền Nam"). Gọi sau mỗi lần nạp cây.
function _syncRegionNames(){
  (window.UNITS_TREE||[]).forEach(m=>{
    if(m.utype!=='kho_mien'||!m.path) return;
    if(m.mien){ REGIONS[m.mien]=m.name; return; }
    const child=(window.UNITS_TREE||[]).find(u=>u.mien && u.path && u.path.indexOf(m.path+'/')===0);
    if(child && child.mien) REGIONS[child.mien]=m.name;
  });
}
// Danh sách miền để hiển thị/chọn (đã gộp)
function displayRegions(){
  const out=[], seen=new Set();
  _liveRegionKeys().forEach(k=>{
    const g=mergeOf(k);
    if(g){ if(!seen.has(g.id)){ seen.add(g.id); out.push({key:g.id,name:g.name,members:g.members.slice(),merged:true}); } }
    else out.push({key:k,name:(REGIONS[k]||k),members:[k],merged:false});
  });
  return out;
}
// Tỉnh (tên gốc) → miền gốc
function provBaseRegion(orig){ for(const k of BASE_REGIONS){ if((TINH_34[k]||[]).includes(orig)||(TINH_63[k]||[]).includes(orig)) return k; } return ''; }
// Miền GỐC suy từ form: token có thể là miền gộp ⇒ lấy theo tỉnh đang chọn
function formBaseRegion(){
  const rv=document.getElementById('sel-region').value;
  if(BASE_REGIONS.includes(rv)) return rv;
  const sel=document.getElementById('sel-tinh'); const opt=sel.options[sel.selectedIndex];
  const orig=opt?(opt.dataset.orig||opt.value):''; return provBaseRegion(orig);
}
// Điền dropdown Miền theo cấu hình gộp hiện tại
function fillRegions(){
  const sel=document.getElementById('sel-region'); if(!sel)return;
  const cur=sel.value;
  sel.innerHTML='<option value="">-- Chọn miền --</option>';
  displayRegions().forEach(r=>{const o=document.createElement('option');o.value=r.key;o.textContent=r.name+(r.merged?' (gộp)':'');sel.appendChild(o);});
  if([...sel.options].some(o=>o.value===cur)) sel.value=cur; else sel.value='';
}
// ── Điểm nối Supabase cho gộp miền (RAM hôm nay) ──
async function loadRegionMerges(){
  const v = await _tkSettingsGet('region_merges');
  if(Array.isArray(v)) REGION_MERGES = v.filter(g=>g && g.id && Array.isArray(g.members));
}
async function persistRegionMerges(){
  try{ await _tkSettingsPut('region_merges', REGION_MERGES); }
  catch(e){ showToast('❌ Chưa lưu được nhóm gộp miền: '+(e.message||e)); }
}

// ── Thao tác gộp / bỏ gộp ──
function addRegionMerge(){
  const name=(document.getElementById('rgn-name')?.value||'').trim();
  const mem=[...document.querySelectorAll('.rm-mem:checked')].map(c=>c.value);
  if(!name){ showToast('⚠ Nhập tên miền mới'); return; }
  if(mem.length<2){ showToast('⚠ Chọn ít nhất 2 miền để gộp'); return; }
  REGION_MERGES.push({id:'rm_'+Date.now(), name, members:mem});
  persistRegionMerges();
  renderProvinceEditor(); fillRegions(); renderTree(); renderTable();
  showToast(`✅ Đã gộp thành "${name}"`);
}
function removeRegionMerge(id){
  const g=REGION_MERGES.find(x=>x.id===id);
  REGION_MERGES=REGION_MERGES.filter(x=>x.id!==id);
  persistRegionMerges();
  renderProvinceEditor(); fillRegions(); renderTree(); renderTable();
  showToast(`↩️ Đã bỏ gộp "${g?g.name:''}"`);
}


// ══════════════════════════════════════════════════════════════
// QUẢN LÝ MIỀN (thêm / đổi tên / xoá miền · chuyển tỉnh sang miền khác)
// Cấu hình miền → tỉnh lưu ở settings.key='regions'; đơn vị chuyển miền qua RPC
// move_units_region (sql/03_quan_ly_mien.sql). Dữ liệu báo cáo theo unit_id ⇒ đi theo đơn vị.
// ══════════════════════════════════════════════════════════════
const TINH_34_GOC = JSON.parse(JSON.stringify(TINH_34));
const TINH_63_GOC = JSON.parse(JSON.stringify(TINH_63));
const _TINH63_ALIAS = {'Tỉnh Thừa Thiên Huế':'TP. Huế'};
let REGION_CFG = null;          // [{key,name,provinces:[tên tỉnh 34]}]
let _rmCfgFromCloud = false;

function _rmSlug(s){ return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[đĐ]/g,'d').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,''); }
function _rmKhoNodes(){ return (window.UNITS_TREE||[]).filter(u=>u.utype==='kho_mien'); }
function _rmKhoKey(u){ return u.mien || (String(u.slug||'').indexOf('mien-')===0 ? String(u.slug).slice(5) : ''); }
function _rmKhoOf(key){ return _rmKhoNodes().find(u=>_rmKhoKey(u)===key); }
function _rmDefaultCfg(){
  const keys=[]; _rmKhoNodes().forEach(u=>{ const k=_rmKhoKey(u); if(k && !keys.includes(k)) keys.push(k); });
  _liveRegionKeys().forEach(k=>{ if(!keys.includes(k)) keys.push(k); });
  const order=['bac','trung','nam','dong','tay'];
  keys.sort((a,b)=>{ const ia=order.indexOf(a), ib=order.indexOf(b); return (ia<0?99:ia)-(ib<0?99:ib) || String(a).localeCompare(String(b)); });
  const cfg=keys.map(k=>{
    const kho=_rmKhoOf(k);
    let prov = TINH_34_GOC[k] ? TINH_34_GOC[k].slice() : (k==='nam' ? [].concat(TINH_34_GOC.dong||[], TINH_34_GOC.tay||[]) : []);
    return {key:k, name:(kho&&kho.name)||REGIONS[k]||k, provinces:prov};
  });
  // Dữ liệu thật thắng danh mục tĩnh: tỉnh đang có đơn vị ở miền nào thì thuộc miền đó
  const all34=[].concat(...Object.values(TINH_34_GOC));
  (window.UNITS_TREE||[]).forEach(u=>{
    if(!u.tinh || u.utype==='kho_mien') return;
    const kho=_rmKhoNodes().find(x=>x.id===u.parent_id); if(!kho) return;
    const rk=_rmKhoKey(kho); const r=cfg.find(x=>x.key===rk); if(!r) return;
    const canon=all34.find(p=>_vmNorm(p)===_vmNorm(u.tinh)); if(!canon) return;
    cfg.forEach(x=>{ if(x!==r) x.provinces=x.provinces.filter(p=>p!==canon); });
    if(!r.provinces.includes(canon)) r.provinces.push(canon);
  });
  return cfg;
}
// Áp cấu hình vào các bảng dùng chung (REGIONS, BASE_REGIONS, TINH_34, TINH_63)
function _rmApply(cfg){
  if(!cfg || !cfg.length) return;
  REGION_CFG = cfg;
  BASE_REGIONS.length = 0;
  Object.keys(TINH_34).forEach(k=>delete TINH_34[k]);
  Object.keys(TINH_63).forEach(k=>delete TINH_63[k]);
  const p2r = {};
  cfg.forEach(r=>{
    BASE_REGIONS.push(r.key); REGIONS[r.key]=r.name;
    TINH_34[r.key]=r.provinces.slice(); TINH_63[r.key]=[];
    r.provinces.forEach(p=>p2r[p]=r.key);
  });
  Object.keys(TINH_63_GOC).forEach(gk=>{
    TINH_63_GOC[gk].forEach(o=>{
      const all34=Object.keys(p2r);
      const p = _TINH63_ALIAS[o] || all34.find(p=>(MERGE_MAP[p]||[p]).includes(o));
      const rk = p ? p2r[p] : (TINH_63[gk] ? gk : null);
      if(rk && !TINH_63[rk].includes(o)) TINH_63[rk].push(o);
    });
  });
}
async function _rmLoadCfg(){
  let cfg=null; _rmCfgFromCloud=false;
  try{
    const r = await fetch(SUPA_URL+'/rest/v1/settings?key=eq.regions&select=value&limit=1',{headers:_supaHdr,cache:'no-store'});
    if(r.ok){ const j=await r.json(); if(j && j[0] && j[0].value && Array.isArray(j[0].value.list)){ cfg=j[0].value.list; _rmCfgFromCloud=true; } }
  }catch(e){ console.warn('[regions] tải cấu hình lỗi', e); }
  if(!cfg) cfg=_rmDefaultCfg();
  // miền có Kho miền thật nhưng chưa có trong cấu hình → bổ sung
  _rmKhoNodes().forEach(u=>{ const k=_rmKhoKey(u); if(k && !cfg.some(x=>x.key===k)) cfg.push({key:k,name:u.name,provinces:[]}); });
  cfg.forEach(x=>{ const kho=_rmKhoOf(x.key); if(kho) x.name=kho.name; });
  _rmApply(cfg);
}
async function _rmSaveCfg(){
  const hd = Object.assign({}, _supaHdr, {'Content-Type':'application/json','Prefer':'resolution=merge-duplicates,return=minimal'});
  const r = await fetch(SUPA_URL+'/rest/v1/settings?on_conflict=key',{method:'POST',headers:hd,
    body:JSON.stringify([{key:'regions', value:{list:REGION_CFG, updatedAt:new Date().toISOString(), by:(window.currentUser&&window.currentUser.user)||''}}])});
  if(!r.ok) throw new Error('Lưu cấu hình miền lỗi HTTP '+r.status);
  _rmCfgFromCloud=true;
}
function _rmUnitsOf(key){ return (window.UNITS_TREE||[]).filter(u=>u.mien===key && u.utype!=='kho_mien'); }
// Tỉnh của miền: theo cấu hình + tỉnh thực có trong dữ liệu (gộp theo tên chuẩn hoá)
function _rmProvRows(key){
  const r=(REGION_CFG||[]).find(x=>x.key===key); const rows=[]; const byN={};
  (r?r.provinces:[]).forEach(p=>{ const o={name:p,raw:[],n:0}; rows.push(o); byN[_vmNorm(p)]=o; });
  const kho=_rmKhoOf(key);
  (window.UNITS_TREE||[]).filter(u=>kho && u.parent_id===kho.id && u.tinh).forEach(u=>{
    const nk=_vmNorm(u.tinh); let o=byN[nk];
    if(!o){ o={name:u.tinh,raw:[],n:0,extra:true}; rows.push(o); byN[nk]=o; }
    if(!o.raw.includes(u.tinh)) o.raw.push(u.tinh);
  });
  rows.forEach(o=>{ o.n=_rmUnitsOf(key).filter(u=>_vmNorm(u.tinh)===_vmNorm(o.name)).length; });
  return rows;
}

let _rmFrom='', _rmTo='';
async function openRegionManager(){
  if(!(window.currentUser&&window.currentUser.role==='admin')){ showToast('⚠ Chỉ quản trị viên được quản lý miền'); return; }
  document.getElementById('rgm-overlay').style.display='flex';
  document.getElementById('rgm-body').innerHTML='<div class="rm-empty">Đang tải…</div>';
  try{ await window._loadUnitsTree(); }catch(e){ _swallow(e); }
  await _rmLoadCfg();
  renderRegionManager();
}
function closeRegionManager(){ document.getElementById('rgm-overlay').style.display='none'; }
function renderRegionManager(){
  const cfg=REGION_CFG||[];
  const needSql=_rmKhoNodes().some(u=>!u.mien);
  if(!cfg.some(r=>r.key===_rmFrom)) _rmFrom=(cfg[0]||{}).key||'';
  if(!cfg.some(r=>r.key===_rmTo) || _rmTo===_rmFrom) _rmTo=((cfg.find(r=>r.key!==_rmFrom))||{}).key||'';
  let h='';
  if(needSql) h+=`<div class="rgm-warn">⚠ Cơ sở dữ liệu chưa chạy <b>sql/03_quan_ly_mien.sql</b>. Đổi tên được, nhưng <b>chuyển tỉnh</b> cần chạy file này trong Supabase → SQL Editor trước.</div>`;
  h+=`<div class="pe-region">Các miền <span class="pe-count">${cfg.length}</span></div><div class="rgm-list">`;
  cfg.forEach((r,i)=>{
    const nu=_rmUnitsOf(r.key).length, np=r.provinces.length;
    h+=`<div class="rgm-item">
      <span class="rgm-ord">${i+1}</span>
      <input class="fi rgm-name" id="rgm-n-${esc(r.key)}" value="${esc(r.name)}">
      <span class="rgm-meta">${np} tỉnh · ${nu} đơn vị</span>
      <button class="btn btn-ghost rgm-btn" title="Lên" onclick="rmMove('${esc(r.key)}',-1)" ${i===0?'disabled':''}>↑</button>
      <button class="btn btn-ghost rgm-btn" title="Xuống" onclick="rmMove('${esc(r.key)}',1)" ${i===cfg.length-1?'disabled':''}>↓</button>
      <button class="btn btn-ghost rgm-btn" onclick="rmRename('${esc(r.key)}')">💾 Lưu tên</button>
      <button class="btn btn-ghost rgm-btn rgm-del" onclick="rmDelete('${esc(r.key)}')" ${(nu||np)?'disabled title="Còn tỉnh/đơn vị — chuyển hết tỉnh sang miền khác trước"':''}>🗑</button>
    </div>`;
  });
  h+=`</div><div class="rm-name-row" style="margin-top:10px">
      <input class="fi" id="rgm-new" placeholder="Tên miền mới (vd: Miền Đông)">
      <button class="btn btn-pri" onclick="rmAdd()">＋ Thêm miền</button></div>`;
  // Chuyển tỉnh
  const opt=(sel)=>cfg.map(r=>`<option value="${esc(r.key)}" ${r.key===sel?'selected':''}>${esc(r.name)}</option>`).join('');
  h+=`<div class="pe-region" style="margin-top:18px">Chuyển tỉnh sang miền khác</div>
    <div class="rgm-move">
      <label>Từ <select class="fi" onchange="_rmFrom=this.value;renderRegionManager()">${opt(_rmFrom)}</select></label>
      <span class="rgm-arrow">→</span>
      <label>Sang <select class="fi" onchange="_rmTo=this.value;renderRegionManager()">${cfg.filter(r=>r.key!==_rmFrom).map(r=>`<option value="${esc(r.key)}" ${r.key===_rmTo?'selected':''}>${esc(r.name)}</option>`).join('')}</select></label>
    </div>`;
  const rows=_rmFrom?_rmProvRows(_rmFrom):[];
  if(!rows.length) h+=`<div class="rm-empty">Miền này chưa có tỉnh nào.</div>`;
  else{
    h+=`<div class="rgm-chk-all"><label><input type="checkbox" onchange="document.querySelectorAll('.rgm-p').forEach(c=>c.checked=this.checked)"> Chọn tất cả</label></div><div class="rgm-prov">`;
    rows.forEach((o,i)=>{ h+=`<label class="rgm-pi"><input type="checkbox" class="rgm-p" value="${i}"> <span>${esc(o.name)}</span>${o.n?`<em>${o.n} đơn vị</em>`:'<em class="z">chưa có đơn vị</em>'}</label>`; });
    h+=`</div><div class="rm-name-row" style="justify-content:flex-end"><button class="btn btn-pri" onclick="rmMoveProv()" ${_rmTo?'':'disabled'}>⇄ Chuyển tỉnh đã chọn</button></div>`;
  }
  h+=`<div class="rm-hint">Chuyển tỉnh sẽ chuyển luôn các đơn vị của tỉnh đó (cả nhánh con) sang Kho miền mới. Phiếu, báo cáo các kỳ trước đi theo đơn vị. Người dùng thuộc đơn vị bị chuyển nên đăng nhập lại.<br>Tách miền (vd Miền Nam → Đông + Tây): thêm 2 miền mới → chuyển từng tỉnh → xoá miền cũ khi đã trống.</div>`;
  document.getElementById('rgm-body').innerHTML=h;
  window.__rmRows=rows;
}
async function _rmAfterChange(msg){
  try{ await window._loadUnitsTree(); }catch(e){ _swallow(e); }
  await _rmLoadCfg();
  try{ await window.tkLoadFromCloud(); }catch(e){ _swallow(e); }
  try{ fillRegions(); }catch(e){ _swallow(e); }
  renderRegionManager(); if(msg) showToast(msg);
}
async function rmRename(key){
  const name=(document.getElementById('rgm-n-'+key)||{}).value.trim();
  if(!name){ showToast('⚠ Tên miền không được trống'); return; }
  const kho=_rmKhoOf(key);
  try{
    if(kho){
      const r=await window._rpc('update_unit',{p_actor:window._authUser,p_actor_pass:window._authPass,p_id:kho.id,p_name:name,p_utype:'kho_mien',p_mien:null,p_tinh:null,p_tinh_cu:null,p_status:kho.status||'active'});
      if(typeof r==='string' && r.indexOf('ERR')===0) throw new Error(r);
    }
    const c=REGION_CFG.find(x=>x.key===key); if(c) c.name=name;
    await _rmSaveCfg(); await _rmAfterChange('✅ Đã đổi tên: '+name);
  }catch(e){ showToast('❌ Đổi tên lỗi: '+(e.message||e)); }
}
async function rmMove(key,dir){
  const i=REGION_CFG.findIndex(x=>x.key===key), j=i+dir; if(i<0||j<0||j>=REGION_CFG.length) return;
  const t=REGION_CFG[i]; REGION_CFG[i]=REGION_CFG[j]; REGION_CFG[j]=t;
  try{ await _rmSaveCfg(); _rmApply(REGION_CFG); renderRegionManager(); renderTree(); fillRegions(); }catch(e){ showToast('❌ '+(e.message||e)); }
}
async function rmAdd(){
  const name=(document.getElementById('rgm-new').value||'').trim();
  if(!name){ showToast('⚠ Nhập tên miền mới'); return; }
  let key=_rmSlug(name).replace(/^mien-/,'').replace(/-/g,'_').slice(0,20);
  if(!key){ showToast('⚠ Tên không hợp lệ'); return; }
  if((REGION_CFG||[]).some(x=>x.key===key) || _rmKhoOf(key)){ showToast('⚠ Miền "'+name+'" đã có'); return; }
  const tq=(window.UNITS_TREE||[]).find(u=>u.utype==='kho_tq');
  if(!tq){ showToast('❌ Không tìm thấy Kho toàn quốc'); return; }
  try{
    const id=await window._rpc('create_unit',{p_actor:window._authUser,p_actor_pass:window._authPass,
      p_slug:'mien-'+key.replace(/_/g,'-'),p_name:name,p_parent_id:tq.id,p_utype:'kho_mien',p_mien:key,p_tinh:'',p_tinh_cu:''});
    if(typeof id==='string' && id.indexOf('ERR')===0) throw new Error(id+(id==='ERR_DUP'?' (trùng mã)':''));
    REGION_CFG.push({key,name,provinces:[]});
    await _rmSaveCfg(); await _rmAfterChange('✅ Đã thêm '+name);
  }catch(e){ showToast('❌ Thêm miền lỗi: '+(e.message||e)); }
}
async function rmDelete(key){
  const c=REGION_CFG.find(x=>x.key===key); if(!c) return;
  if(_rmUnitsOf(key).length || c.provinces.length){ showToast('⚠ Miền còn tỉnh/đơn vị — chuyển hết tỉnh sang miền khác trước'); return; }
  if(!(await window._confirmAsync('Xoá miền', 'Xoá "'+c.name+'"? Kho miền này sẽ bị xoá khỏi cây.', 'Xoá'))) return;
  const kho=_rmKhoOf(key);
  try{
    if(kho){
      const r=await window._rpc('delete_unit',{p_actor:window._authUser,p_actor_pass:window._authPass,p_id:kho.id});
      if(r==='ERR_HAS_DATA') throw new Error('Kho miền đã có dữ liệu báo cáo — không xoá được');
      if(r==='ERR_HAS_CHILD') throw new Error('Kho miền còn đơn vị con');
      if(typeof r==='string' && r.indexOf('ERR')===0) throw new Error(r);
    }
    REGION_CFG=REGION_CFG.filter(x=>x.key!==key);
    await _rmSaveCfg(); await _rmAfterChange('🗑️ Đã xoá '+c.name);
  }catch(e){ showToast('❌ Xoá lỗi: '+(e.message||e)); }
}
async function rmMoveProv(){
  const rows=window.__rmRows||[]; const sel=[...document.querySelectorAll('.rgm-p:checked')].map(c=>rows[+c.value]).filter(Boolean);
  if(!sel.length){ showToast('⚠ Chọn ít nhất 1 tỉnh'); return; }
  const from=REGION_CFG.find(x=>x.key===_rmFrom), to=REGION_CFG.find(x=>x.key===_rmTo);
  if(!from||!to){ showToast('⚠ Chọn miền nguồn và đích'); return; }
  const nUnits=sel.reduce((s,o)=>s+o.n,0);
  if(!(await window._confirmAsync('Chuyển tỉnh sang miền khác', `Chuyển ${sel.length} tỉnh (${nUnits} đơn vị) từ ${from.name} sang ${to.name}?\n\n${sel.map(o=>'• '+o.name).join('\n')}`))) return;
  try{
    const raw=[].concat(...sel.map(o=>o.raw));
    if(raw.length){
      if(!_rmKhoOf(to.key) || !(_rmKhoOf(to.key).mien) || !(_rmKhoOf(from.key).mien)) throw new Error('Cần chạy sql/03_quan_ly_mien.sql trước');
      const r=await window._rpc('move_units_region',{p_actor:window._authUser,p_actor_pass:window._authPass,p_from:from.key,p_to:to.key,p_tinh:raw});
      if(typeof r==='string' && r.indexOf('ERR')===0) throw new Error(r);
    }
    const names=sel.filter(o=>!o.extra).map(o=>o.name);
    from.provinces=from.provinces.filter(p=>!names.includes(p));
    names.forEach(p=>{ if(!to.provinces.includes(p)) to.provinces.push(p); });
    await _rmSaveCfg(); await _rmAfterChange(`✅ Đã chuyển ${sel.length} tỉnh sang ${to.name}`);
  }catch(e){
    const m=String(e.message||e);
    showToast('❌ Chuyển lỗi: '+(/404|move_units_region/.test(m)&&!/ERR_/.test(m)?'chưa chạy sql/03_quan_ly_mien.sql':m));
    try{ await _rmAfterChange(); }catch(e2){ _swallow(e2); }
  }
}

// ══════════════════════════════════════════════════════════════
// ĐƠN VỊ: GOM HIỂN THỊ (overlay) & HỢP NHẤT VẬN HÀNH (có nhật ký, đảo được)
// ══════════════════════════════════════════════════════════════
let UNIT_GROUPS=[];  // gom hiển thị: [{id,name,members:[accId,...]}]
let UNIT_MERGES=[];  // hợp nhất: [{id,survivorId,absorbed:[{id,oldStatus}],movedChildren:[{childId,oldPuid}],date}]
function unitGroupOf(id){ return UNIT_GROUPS.find(g=>g.members.includes(id)); }
function isAbsorbed(id){ return UNIT_MERGES.some(m=>m.absorbed.some(x=>x.id===id)); }
function absorbedCountOf(survId){ let n=0; UNIT_MERGES.forEach(m=>{ if(m.survivorId===survId) n+=m.absorbed.length; }); return n; }
function acc(id){ return accounts.find(a=>a.id===id); }   // (gọi theo thao tác người dùng, không nằm trong vòng lặp vẽ)
// ── Stub Supabase ──
// Gom đơn vị lưu ở settings.key = 'unit_groups' theo unit_id thật (id số trong bảng đổi mỗi lần tải)
async function persistUnitGroups(){
  const nodeOf=id=>{ const a=acc(id); return a? a.node_id : null; };
  const v=UNIT_GROUPS.map(g=>({id:g.id, name:g.name, members:g.members.map(nodeOf).filter(Boolean)}));
  try{ await _tkSettingsPut('unit_groups', v); }
  catch(e){ showToast('❌ Chưa lưu được nhóm đơn vị: '+(e.message||e)); }
}
// "Hợp nhất đơn vị" cần chuyển đơn vị con sang cha mới trên máy chủ — chưa có hàm máy chủ nên
// tạm tắt (bản cũ chỉ đổi trong RAM, tải lại là mất, số liệu không đi theo).
async function persistUnitMerges(){ return; }
async function loadUnitStructure(){
  const v = await _tkSettingsGet('unit_groups');
  if(!Array.isArray(v)) return;
  const idOf={}; (window.accounts||[]).forEach(a=>{ if(a.node_id) idOf[a.node_id]=a.id; });
  UNIT_GROUPS = v.map(g=>({id:g.id, name:g.name, members:(g.members||[]).map(n=>idOf[n]).filter(Boolean)}))
                 .filter(g=>g.members.length>=2);
}

// ── Gom hiển thị (overlay, không đụng dữ liệu) ──
function addUnitGroup(){
  const name=(document.getElementById('ug-name')?.value||'').trim();
  const ids=[...document.querySelectorAll('.ug-mem:checked')].map(c=>+c.value);
  if(!name){ showToast('⚠ Nhập tên nhóm'); return; }
  if(ids.length<2){ showToast('⚠ Chọn ít nhất 2 đơn vị cùng cấp'); return; }
  UNIT_GROUPS.push({id:'ug_'+Date.now(), name, members:ids});
  persistUnitGroups(); renderProvinceEditor(); renderTree(); renderTable();
  showToast(`✅ Đã gom "${name}"`);
}
function removeUnitGroup(id){
  const g=UNIT_GROUPS.find(x=>x.id===id);
  UNIT_GROUPS=UNIT_GROUPS.filter(x=>x.id!==id);
  persistUnitGroups(); renderProvinceEditor(); renderTree(); renderTable();
  showToast(`↩️ Đã bỏ gom "${g?g.name:''}"`);
}

// ── Hợp nhất vận hành (survivor + trỏ lại cấp dưới + nhật ký) ──
function doUnitMerge(){
  showToast('⚠ Hợp nhất đơn vị tạm chưa hỗ trợ (chưa lưu được lên hệ thống)'); return;
  const survId=+(document.getElementById('um-survivor')?.value||0);
  const absIds=[...document.querySelectorAll('.um-abs:checked')].map(c=>+c.value);
  if(!survId){ showToast('⚠ Chọn đơn vị giữ lại'); return; }
  if(!absIds.length){ showToast('⚠ Chọn đơn vị bị hợp nhất'); return; }
  if(absIds.includes(survId)){ showToast('⚠ Đơn vị giữ lại không thể tự hợp nhất'); return; }
  const absorbed=[], movedChildren=[];
  absIds.forEach(aid=>{
    const a=acc(aid); if(!a)return;
    absorbed.push({id:aid, oldStatus:a.status});
    a.status='merged'; a.mergedInto=survId;
    accounts.forEach(c=>{ if(parseInt(c.puid)===aid){ movedChildren.push({childId:c.id, oldPuid:c.puid}); c.puid=String(survId); } });
  });
  UNIT_MERGES.push({id:'um_'+Date.now(), survivorId:survId, absorbed, movedChildren, date:new Date().toLocaleDateString('vi-VN')});
  persistUnitMerges(); renderProvinceEditor(); renderTree(); renderTable(); updateStats();
  const s=acc(survId);
  showToast(`✅ Đã hợp nhất ${absorbed.length} đơn vị vào "${s?s.ten:''}"`);
}
function undoUnitMerge(id){
  const m=UNIT_MERGES.find(x=>x.id===id); if(!m)return;
  m.absorbed.forEach(x=>{ const a=acc(x.id); if(a){ a.status=x.oldStatus; delete a.mergedInto; } });
  m.movedChildren.forEach(x=>{ const c=acc(x.childId); if(c){ c.puid=x.oldPuid; } });
  UNIT_MERGES=UNIT_MERGES.filter(x=>x.id!==id);
  persistUnitMerges(); renderProvinceEditor(); renderTree(); renderTable(); updateStats();
  showToast('↩️ Đã tách lại (khôi phục nguyên trạng)');
}

// Tên rút gọn cho cây (tên đầy đủ ở tooltip): Bệnh viện → BV, Trung tâm Y tế → TTYT…
function _treeShort(n,parent){
  n=String(n||'');
  // Bỏ hậu tố " – Hà Nội" nếu trùng địa danh của đơn vị cha (đã thấy qua cây)
  var m=n.match(/\s+[–-]\s+([^–-]+)$/);
  if(m && parent && String(parent).indexOf(m[1].trim())>=0) n=n.slice(0,m.index);
  return n
    .replace(/^Bệnh viện\s+/i,'BV ')
    .replace(/^Trung tâm Y tế\s+/i,'TTYT ')
    .replace(/^Trung tâm Kiểm soát bệnh tật\s+/i,'TTKSBT ')
    .replace(/^Thành phố\s+/,'TP. ');
}
function renderTree(){
  const body=document.getElementById('tree-body');
  if(!accounts.length){body.innerHTML='<div style="color:var(--muted);font-size:12px;padding:20px;text-align:center">Chưa có tài khoản</div>';return;}
  const lvl=a=>{const i=CAP_ORDER.indexOf(a.cap);return i<0?99:i;};
  const sortFn=(x,y)=> lvl(x)-lvl(y) || String(x.ten).localeCompare(String(y.ten),'vi');
  const renderNode=(a,kids)=>{
    const rc=RC[a.cap]||{};
    const kv=a.tinhCu?` — KV ${tinhCuLabel(a.tinhCu)} cũ`:'';
    const absN=absorbedCountOf(a.id);
    const badge=absN?` <span class="tr-lv" style="color:#7C5CFC;border-color:#D6CCFB" title="Đã hợp nhất ${absN} đơn vị">⛙ +${absN}</span>`:'';
    const nk=(kids[a.id]||[]).length;
    const kv2=a.tinhCu?` · KV ${tinhCuLabel(a.tinhCu)} cũ`:'';
    let s=`<div class="tr-children"><div class="tr-row tr-unit" onclick="openEdit(${+a.id})" title="${esc(capLabel(a.cap))}\n${esc(a.ten)}${a.username?' (@'+esc(a.username)+')':''}${esc(kv)}">
      <div class="tr-dot tr-dot-sm" style="background:${rc.color||'#888'}"></div>
      <div class="tr-name tr-uname"><b>${esc(_treeShort(a.ten,a.parent))}${badge}</b><span class="tr-uunit${a.username?'':' noacc'}">${a.username?'@'+esc(a.username):'chưa có tài khoản'}${esc(kv2)}</span></div>
      ${nk?`<span class="tr-kids" title="${nk} đơn vị trực thuộc">${nk}</span>`:''}
      <div class="tr-cap" style="color:${rc.color||'#888'}">${capCode(a.cap)}</div></div>`;
    s+=renderSiblings(kids[a.id]||[], kids);
    s+=`</div>`;
    return s;
  };
  // Dựng danh sách anh-em: gom các đơn vị cùng "nhóm hiển thị" vào 1 node
  const renderSiblings=(sibs,kids)=>{
    let s=''; const done=new Set();
    sibs.slice().sort(sortFn).forEach(a=>{
      if(done.has(a.id))return;
      const g=unitGroupOf(a.id);
      const mem = g ? sibs.filter(x=>g.members.includes(x.id)) : null;
      if(g && mem.length>1){
        mem.forEach(x=>done.add(x.id));
        s+=`<div class="tr-children"><div class="tr-row" title="Nhóm hiển thị">
          <div class="tr-dot" style="background:#7C5CFC"></div>
          <div class="tr-name"><b>${esc(g.name)}</b> <span class="tr-lv" style="color:#7C5CFC;border-color:#D6CCFB">nhóm</span></div>
          <div class="tr-cnt">${mem.length}</div></div>`;
        mem.forEach(x=> s+=renderNode(x,kids));
        s+=`</div>`;
      } else { done.add(a.id); s+=renderNode(a,kids); }
    });
    return s;
  };
  // Các miền (đơn vị lồng cha–con), bỏ C1 và đơn vị đã hợp nhất; gom theo cấu hình gộp
  const renderRegions=()=>{
    let s='';
    displayRegions().forEach(rg=>{
      const list=accounts.filter(a=>rg.members.includes(a.mien) && a.cap!=='kho_tq' && a.cap!=='kho_mien' && a.status!=='merged' && _acctVisible(a));
      if(!list.length)return;
      s+=`<div class="tr-children"><div class="tr-row tr-region ${filterMien===rg.key?'sel':''}" onclick="setFilter('${rg.key}')">
        <div class="tr-dot" style="background:var(--t2)"></div>
        <div class="tr-name">${rg.name}${rg.merged?' <span class="tr-lv">gộp</span>':''}</div>
        <div class="tr-cnt">${list.length}</div></div>`;
      const byId={}; list.forEach(a=>byId[a.id]=a);
      const kids={}; const roots=[];
      list.forEach(a=>{ const pid=parseInt(a.puid); if(a.puid&&byId[pid]){(kids[pid]=kids[pid]||[]).push(a);} else roots.push(a); });
      s+=renderSiblings(roots,kids);
      s+='</div>';
    });
    return s;
  };

  let h=`<div class="tr-row tr-root ${filterMien===''?'sel':''}" onclick="setFilter('')">
    <div class="tr-dot" style="background:var(--t1)"></div>
    <div class="tr-name">Toàn bộ hệ thống</div>
    <div class="tr-cnt">${accounts.length}</div></div>`;

  const c1=accounts.find(a=>a.cap==='kho_tq');
  if(c1){
    // C1 ở đỉnh, bao tất cả các miền
    const rc=RC.kho_tq||{};
    h+=`<div class="tr-children"><div class="tr-row tr-unit" onclick="openEdit(${+c1.id})" title="Kho toàn quốc · ${esc(c1.ten)} — bao quát toàn hệ thống">
        <div class="tr-dot" style="background:${rc.color||'#185070'}"></div>
        <div class="tr-name tr-uname"><b>${esc(c1.ten)}</b><span class="tr-uunit">@${esc(c1.username)} · ${_liveRegionKeys().length} miền</span></div>
        <div class="tr-cap" style="color:${rc.color||'#185070'}">${capCode('kho_tq')}</div></div>`;
    h+=renderRegions();
    h+='</div>';
  } else {
    h+=renderRegions();
  }
  body.innerHTML=h;
  setupTreeCollapse();
  // Lá (không có con): chèn ô trống bằng chiều rộng mũi tên để mọi dòng thẳng hàng
  body.querySelectorAll('.tr-row').forEach(r=>{ if(!r.querySelector('.tr-chev,.tr-chev-sp')){ const sp=document.createElement('span'); sp.className='tr-chev-sp'; r.insertBefore(sp,r.firstChild); } });
}

// Thu gọn/sổ cây: bấm vào 1 đơn vị quản lý sẽ sổ ra các đơn vị con của nó.
// Giữ trạng thái đã-sổ trong window.treeExpanded để không mất khi cây vẽ lại.
function setupTreeCollapse(){
  const body=document.getElementById('tree-body'); if(!body) return;
  const ES = window.treeExpanded || (window.treeExpanded=new Set());
  const keyOf = row=>{
    const oc=row.getAttribute('onclick')||row.dataset.oc||'';
    let m=oc.match(/openEdit\((\d+)\)/); if(m) return 'u:'+m[1];
    m=oc.match(/setFilter\('([^']*)'\)/); if(m) return 'r:'+m[1];
    return 't:'+(((row.querySelector('.tr-name')||{}).textContent)||'').trim();
  };
  // Lần đầu: mặc định sổ cấp đỉnh (Kho toàn quốc) để 4 miền hiện ra, các cấp dưới thu gọn.
  if(!window.__treeInit){
    window.__treeInit=true;
    const top=body.querySelector('.tr-children');
    const trow=top&&[...top.children].find(c=>c.classList&&c.classList.contains('tr-row'));
    if(trow) ES.add(keyOf(trow));
  }
  [...body.querySelectorAll('.tr-children')].forEach(wrap=>{
    const row=[...wrap.children].find(c=>c.classList&&c.classList.contains('tr-row'));
    const subs=[...wrap.children].filter(c=>c.classList&&c.classList.contains('tr-children'));
    if(!row||!subs.length) return;                 // lá (không có con) → giữ hành vi cũ (mở Sửa)
    const key=keyOf(row);
    row.dataset.tkey=key;
    row.classList.add('tr-haskids');
    if(!row.querySelector('.tr-chev')){ const sp=row.querySelector('.tr-chev-sp'); if(sp) sp.remove(); const c=document.createElement('span'); c.className='tr-chev'; c.textContent='›'; row.insertBefore(c,row.firstChild); }
    wrap.classList.toggle('tr-collapsed', !ES.has(key));
    const oc=row.getAttribute('onclick')||''; const fm=oc.match(/setFilter\('([^']*)'\)/);
    if(oc) row.dataset.oc=oc;
    row.removeAttribute('onclick');
    row.onclick=function(ev){
      ev.stopPropagation();
      if(ES.has(key)) ES.delete(key); else ES.add(key);
      if(fm){ setFilter(fm[1]); }                   // miền: vừa sổ vừa lọc bảng (vẽ lại vẫn giữ trạng thái)
      else { wrap.classList.toggle('tr-collapsed'); }
    };
  });
}

function setFilter(m){
  filterMien=m;curPage=1;renderTree();renderTable();
  const mem=regionMembers(m);
  const n=m?regionTokenName(m):'Toàn bộ hệ thống';
  const cnt=m?accounts.filter(a=>mem.includes(a.mien)).length:accounts.length;
  document.getElementById('tb-name').textContent=n;
  document.getElementById('tb-meta').textContent=`Hiển thị ${cnt} tài khoản`;
}

function setFilterCap(m,c){
  filterMien=m;document.getElementById('f-cap').value=c;curPage=1;renderTree();renderTable();
  document.getElementById('tb-name').textContent=REGIONS[m]+' · '+c;
  document.getElementById('tb-meta').textContent=`Lọc theo: ${c}`;
}

function filterTree(q){
  document.querySelectorAll('#tree-body .tr-row').forEach(r=>{
    const wrap=r.parentElement;
    wrap.style.display=(!q||r.querySelector('.tr-name').textContent.toLowerCase().includes(q.toLowerCase()))?'':'none';
  });
}


// ══ TABLE ══
// ══ TABLE ══
function getFiltered(){
  const q=document.getElementById('search-inp').value.trim().toLowerCase();
  const cap=document.getElementById('f-cap').value;
  const sts=document.getElementById('f-sts').value;
  return accounts.filter(a=>{
    if(!_acctVisible(a))return false;   // chỉ hiện tài khoản trong phạm vi vai trò
    if(filterMien && !regionMembers(filterMien).includes(a.mien))return false;
    if(cap&&a.cap!==cap)return false;
    if(sts&&a.status!==sts)return false;
    if(q&&!a.ten.toLowerCase().includes(q)&&!a.username.toLowerCase().includes(q)&&!(a.email||'').toLowerCase().includes(q))return false;
    return true;
  });
}

// Bộ icon SVG cho nút thao tác & cột liên hệ (nét mảnh, hiện đại)
const _SVA='xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
const IC={
  edit:`<svg ${_SVA}><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>`,
  key:`<svg ${_SVA}><circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.5 12.5 9-9M17 6l3 3"/></svg>`,
  power:`<svg ${_SVA}><path d="M18.4 6.6a9 9 0 1 1-12.8 0"/><line x1="12" y1="2" x2="12" y2="12"/></svg>`,
  lock:`<svg ${_SVA}><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`,
  unlock:`<svg ${_SVA}><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg>`,
  trash:`<svg ${_SVA}><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M10 11v6M14 11v6"/></svg>`,
  mail:`<svg ${_SVA}><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m2 6 10 7L22 6"/></svg>`,
  phone:`<svg ${_SVA}><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg>`
};
// Chuẩn hoá tên tỉnh cũ cho nhãn "(khu vực … cũ)": "Tỉnh X" → "tỉnh X"
function tinhCuLabel(s){ return String(s||'').replace(/^Tỉnh /,'tỉnh '); }

function renderTable(){
  const filtered=getFiltered();
  const tbody=document.getElementById('table-body');
  const empty=document.getElementById('empty-state');
  const page=filtered.slice((curPage-1)*PAGE_SZ,curPage*PAGE_SZ);
  if(!filtered.length){tbody.innerHTML='';empty.style.display='block';}
  else{
    empty.style.display='none';
    const sm={active:['active','Hoạt động'],locked:['locked','Đã khóa'],pending:['pending','Chờ kích hoạt'],no_account:['pending','Chưa có tài khoản'],merged:['merged','Đã hợp nhất']};
    tbody.innerHTML=page.map(a=>{
      const rc=RC[a.cap]||{};
      const [sc,sl]=sm[a.status]||['pending','Chờ'];
      const actToggle = a.status==='merged'
        ? `<span class="ib" style="color:#7C5CFC;cursor:default" title="Đã hợp nhất — dùng 'Tách lại' trong modal Sửa tên tỉnh/TP & Miền">⛙</span>`
        : a.status==='no_account'
        ? `<button class="ib ib-on" title="Tạo tài khoản đăng nhập cho đơn vị này" onclick="toggleLock(${+a.id})">${IC.power}</button>`
        : a.status==='locked'
        ? `<button class="ib ib-on" title="Mở khóa" onclick="toggleLock(${+a.id})">${IC.unlock}</button>`
        : a.status==='pending'
          ? `<button class="ib ib-on" title="Kích hoạt tài khoản" onclick="toggleLock(${+a.id})">${IC.power}</button>`
          : `<button class="ib ib-warn" title="Khóa tài khoản" onclick="toggleLock(${+a.id})">${IC.lock}</button>`;
      let scope=`<span class="sc-tag">${esc(regionDispName(a.mien))}</span>`;
      if(a.parent && a.parent!==regionDispName(a.mien) && a.parent!==REGIONS[a.mien])scope+=`<span class="sc-sep">›</span><span class="sc-tag">${esc(a.parent)}</span>`;
      if(a.tinh||a.tinhCu){
        const locHtml = a.tinhCu
          ? `📍 ${a.tinh?esc(a.tinh):''}<span class="sc-loc-sub">(khu vực ${esc(tinhCuLabel(a.tinhCu))} cũ)</span>`
          : `📍 ${esc(a.tinh)}`;
        scope+=`<span class="sc-sep">›</span><span class="sc-tag sc-loc" title="Địa bàn quản lý">${locHtml}</span>`;
      }
      const contact = (a.email||a.phone)
        ? `${a.email?`<div class="ct-row" title="Email">${IC.mail}<span>${esc(a.email)}</span></div>`:''}${a.phone?`<div class="ct-row" title="Số điện thoại">${IC.phone}<span>${esc(a.phone)}</span></div>`:''}`
        : `<span class="ct-empty">— chưa có —</span>`;
      // Quyền thao tác: admin làm mọi thứ · cấp dưới CHỈ sửa/đổi mật khẩu tài khoản CHÍNH MÌNH ·
      // tài khoản quản lý mình (tổ tiên) chỉ để xem.
      const _isAdminRow = !window.currentUser || window.currentUser.role==='admin';
      const _ownRow = _acctIsOwn(a);
      let _acts;
      if(_isAdminRow){
        const _self = _acctIsSelf(a);   // dòng của chính mình: không tự khoá / tự xoá
        _acts = `<button class="ib ib-edit" title="Sửa thông tin" onclick="openEdit(${+a.id})">${IC.edit}</button>
          ${a.username?`<button class="ib ib-reset" title="${_self?'Đổi mật khẩu':'Đặt lại mật khẩu'}" onclick="openRM(${+a.id})">${IC.key}</button>`:''}
          ${_self?'':actToggle}
          ${_self?'':`<button class="ib ib-del" title="Xóa đơn vị / tài khoản" onclick="confirmDelete(${+a.id})">${IC.trash}</button>`}`;
      } else if(_ownRow){
        _acts = `<button class="ib ib-edit" title="Sửa thông tin" onclick="openEdit(${+a.id})">${IC.edit}</button>
          <button class="ib ib-reset" title="Đổi mật khẩu" onclick="openRM(${+a.id})">${IC.key}</button>`;
      } else {
        _acts = `<span style="color:var(--muted);font-size:11px" title="Tài khoản quản lý bạn — chỉ xem">quản lý bạn</span>`;
      }
      return `<tr>
        <td><div style="font-weight:600">${esc(a.ten)}</div><div style="font-size:11px;color:var(--muted)">${a.username?'@'+esc(a.username):'<i>— chưa có username —</i>'}</div></td>
        <td><span class="rb" title="${esc(capLabel(a.cap))}" style="color:${rc.color};border-color:${rc.color};background:${rc.bg};white-space:nowrap"><span class="rd" style="background:${rc.color}"></span>${esc(capCode(a.cap)||a.cap)}</span></td>
        <td><div class="sc">${scope}</div></td>
        <td><div class="ct">${contact}</div></td>
        <td><span class="sts ${sc}"><span class="sts-dot"></span>${sl}</span></td>
        <td style="font-size:12px;color:var(--muted)">${esc(a.createdAt||'')}</td>
        <td><div class="ar">${_acts}</div></td>
      </tr>`;
    }).join('');
  }
  const total=filtered.length,pages=Math.ceil(total/PAGE_SZ);
  document.getElementById('pg-info').textContent=`${total} tài khoản`;
  const pb=document.getElementById('pg-btns');
  if(pages<=1){pb.innerHTML='';return;}
  pb.innerHTML=Array.from({length:pages},(_,i)=>
    `<button class="pg-btn ${i+1===curPage?'active':''}" onclick="goPage(${i+1})">${i+1}</button>`
  ).join('');
}

function goPage(p){curPage=p;renderTable();}
function toggleLock(id){
  if(!(window.currentUser&&window.currentUser.role==='admin')){ if(typeof toast==='function') toast('Chỉ quản trị viên mới khóa/mở tài khoản.','var(--warning)'); return; }
  const a=accounts.find(x=>x.id===id);if(!a)return;
  if(!a.username){ if(window.showToast) showToast('Đơn vị chưa có tài khoản — nhập tên đăng nhập + mật khẩu để tạo'); openEdit(id); return; }
  const prev=a.status;
  const next=prev==='active'?'locked':'active';
  if(next==='locked' && _acctIsSelf(a)){ showToast('❌ Không thể tự khoá tài khoản đang đăng nhập'); return; }
  if(a._busy) return; a._busy=true;
  // Lưu THẬT lên Supabase (upsert_account giữ nguyên mật khẩu khi p_new_pass rỗng), rồi mới đổi giao diện.
  // GIỮ vai trò hiện có (bản cũ ép 'don_vi' → khoá/mở khoá tài khoản admin là làm mất quyền admin).
  window._rpc('upsert_account', _tkUpsertArgs(a, { status:next }))
  .then(function(r){
    if(typeof r==='string' && r!=='OK') throw new Error(r);
    a.status=next; updateStats();renderTree();renderTable();
    return window.tkLoadFromCloud && window.tkLoadFromCloud();
  })
  .then(function(){
    const b=(accounts.find(x=>x.id===id)||{});
    if(b.status!==next) throw new Error('Máy chủ không ghi nhận trạng thái mới');
    if(window.showToast) showToast((next==='active'?'✅ Đã kích hoạt: ':'🔒 Đã khóa: ')+a.username);
  })
  .catch(function(e){
    a.status=prev; updateStats();renderTree();renderTable();
    if(window.showToast) showToast('❌ Không lưu được trạng thái: '+(e.message||e));
  })
  .finally(function(){ a._busy=false; });
}


// ══ CREATE MODAL ══
function openCreate(){ if(!(window.currentUser&&window.currentUser.role==='admin')){ if(typeof toast==='function') toast('Chỉ quản trị viên mới tạo tài khoản.','var(--warning)'); return; } fillRegions();document.getElementById('create-overlay').style.display='flex';}
function closeCreate(){document.getElementById('create-overlay').style.display='none';resetForm();}

function onRegion(){
  const r=document.getElementById('sel-region').value;
  // Reset toàn bộ downstream
  document.getElementById('sel-tinh').innerHTML='<option value="">-- Chọn tỉnh/TP --</option>';
  document.getElementById('sel-role').innerHTML='<option value="">-- Chọn cấp độ --</option>';
  document.getElementById('sel-parent').innerHTML='<option value="">-- Tự động lọc --</option>';
  document.getElementById('grp-tinh').style.display='none';
  document.getElementById('grp-role').style.display='none';
  document.getElementById('grp-parent').style.display='none';
  document.getElementById('grp-c3').style.display='none';
  document.getElementById('grp-tinhcu').style.display='none';
  document.getElementById('sel-tinhcu').value='';
  document.getElementById('block2').style.display='none';
  hidePbox(); checkReady();
  if(!r)return;
  // Bước 2: hiện Tỉnh/TP
  fillTinh(r,_sapNhapMode);
  document.getElementById('grp-tinh').style.display='';
  document.getElementById('create-sub').textContent='Tạo tài khoản cho '+regionTokenName(r);
}

function fillTinh(r,mode){
  if(mode)_sapNhapMode=mode;
  const src=_sapNhapMode==='34'?TINH_34:TINH_63;
  let tinh=[]; regionMembers(r).forEach(k=>{ tinh=tinh.concat(src[k]||[]); });
  const sel=document.getElementById('sel-tinh');
  sel.innerHTML='<option value="">-- Chọn tỉnh/TP --</option>';
  (tinh||[]).forEach(t=>{const d=tinhDisplay(t);const o=document.createElement('option');o.value=d;o.textContent=d;o.dataset.orig=t;sel.appendChild(o);});
}

function onSapNhap(mode){
  _sapNhapMode=mode||'63';
  const r=document.getElementById('sel-region').value;
  if(!r)return;
  fillTinh(r,_sapNhapMode);
  // Reset downstream
  document.getElementById('sel-role').innerHTML='<option value="">-- Chọn cấp độ --</option>';
  document.getElementById('grp-role').style.display='none';
  document.getElementById('grp-parent').style.display='none';
  document.getElementById('grp-c3').style.display='none';
  document.getElementById('block2').style.display='none';
  hidePbox(); checkReady();
}

// Lấy tên GỐC của tỉnh đang chọn (option.dataset.orig do fillTinh gắn)
function selectedTinhOrig(){
  const sel=document.getElementById('sel-tinh');
  const opt=sel.options[sel.selectedIndex];
  return opt ? (opt.dataset.orig || opt.value) : '';
}
// Đổ danh sách "tỉnh trước sáp nhập" nếu tỉnh mới là tỉnh ghép (≥2 tỉnh cũ)
function fillTinhCu(){
  const grp=document.getElementById('grp-tinhcu');
  const sc=document.getElementById('sel-tinhcu');
  const orig=selectedTinhOrig();
  const olds=(orig && MERGE_MAP[orig] && MERGE_MAP[orig].length>=2) ? MERGE_MAP[orig] : null;
  const keep=sc.value;
  sc.innerHTML='<option value="">-- Chọn tỉnh trước sáp nhập --</option>';
  if(!olds){ grp.style.display='none'; return; }
  olds.forEach(t=>{const d=tinhDisplay(t);const o=document.createElement('option');o.value=d;o.textContent=d;o.dataset.orig=t;sc.appendChild(o);});
  // giữ lựa chọn cũ nếu vẫn hợp lệ
  if(keep && olds.map(tinhDisplay).includes(keep)) sc.value=keep;
  grp.style.display='';
}
function onTinhCu(){ autoSuggest(); checkReady(); }
// Có bắt buộc chọn tỉnh cũ không? (đang hiện dropdown + cấp thuộc nhóm có tỉnh)
function tinhCuRequired(){
  const grp=document.getElementById('grp-tinhcu');
  const rv=document.getElementById('sel-role')?.value;
  return !!grp && grp.style.display!=='none' && CAP_CO_TINH.includes(rv);
}

function onTinh(){
  const r=document.getElementById('sel-region').value;
  const tinh=document.getElementById('sel-tinh').value;
  const sr=document.getElementById('sel-role');
  // Reset downstream
  sr.innerHTML='<option value="">-- Chọn cấp độ --</option>';
  document.getElementById('sel-parent').innerHTML='<option value="">-- Tự động lọc --</option>';
  document.getElementById('grp-role').style.display='none';
  document.getElementById('grp-parent').style.display='none';
  document.getElementById('grp-c3').style.display='none';
  document.getElementById('grp-tinhcu').style.display='none';
  document.getElementById('sel-tinhcu').value='';
  document.getElementById('block2').style.display='none';
  fillTinhCu();               // hiện "tỉnh cũ" nếu là tỉnh ghép
  hidePbox(); checkReady();
  if(!tinh)return;
  // Bước 3: hiện Cấp độ
  ROLES.forEach(ro=>{const o=document.createElement('option');o.value=ro.val;o.textContent=ro.label;sr.appendChild(o);});
  document.getElementById('grp-role').style.display='';
}

function onRole(){
  const r=formBaseRegion();
  const rv=document.getElementById('sel-role').value;
  const tinh=document.getElementById('sel-tinh').value;
  document.getElementById('grp-c3').style.display='none';
  document.getElementById('grp-parent').style.display='none';
  document.getElementById('block2').style.display='none';
  // Cấp miền không gắn tỉnh → ẩn 'tỉnh cũ'; cấp có tỉnh → hiện lại nếu là tỉnh ghép
  if(rv && !CAP_CO_TINH.includes(rv)){ document.getElementById('grp-tinhcu').style.display='none'; }
  else { fillTinhCu(); }
  hidePbox(); checkReady();
  if(!rv||!r)return;

  // C4.x: phải chọn BV đầu mối tỉnh (C3.4)
  if(rv==='bv_kv_tinh'||rv==='ttksbt_tinh'){
    const gc3=document.getElementById('grp-c3');
    gc3.style.display='block';
    const sc3=document.getElementById('sel-c3parent');
    sc3.innerHTML='<option value="">-- Chọn BV đầu mối tỉnh --</option>';
    const c3list=accounts.filter(a=>a.cap==='bv_dm_tinh'&&a.mien===r);
    if(c3list.length){
      c3list.forEach(a=>{const o=document.createElement('option');o.value=a.id;o.textContent=a.ten+' (@'+a.username+')';sc3.appendChild(o);});
    } else {
      const o=document.createElement('option');o.value='none';
      o.textContent='⚠ Chưa có BV đầu mối tỉnh trong '+REGIONS[r];
      sc3.appendChild(o);
    }
    checkReady(); return;
  }

  buildParent(r,rv,tinh);
  document.getElementById('grp-parent').style.display='';
  document.getElementById('block2').style.display='block';
  checkReady();
}

function onC3Parent(){
  const v=document.getElementById('sel-c3parent').value;
  if(!v||v==='none'){checkReady();return;}
  const a=accounts.find(x=>x.id===parseInt(v));
  const sp=document.getElementById('sel-parent');
  sp.innerHTML='';
  if(a){
    const o=document.createElement('option');o.value=a.id;o.textContent=a.ten;o.selected=true;
    sp.appendChild(o);
    showPbox('Đơn vị khu vực',a.ten);
  }
  document.getElementById('grp-parent').style.display='';
  document.getElementById('block2').style.display='block';
  checkReady();
}

function buildParent(r,rv,tinh){
  const sp=document.getElementById('sel-parent');
  sp.innerHTML='<option value="">-- Tự động lọc --</option>';
  // C1 ← NTP
  if(rv==='kho_tq'){
    sp.innerHTML='<option value="ntp" selected>NTP (Trung ương)</option>';
    showPbox('Kho toàn quốc','NTP'); return;
  }
  // C2 ← C1
  if(rv==='kho_mien'){
    sp.innerHTML='<option value="kho_tq" selected>'+_escH(_khoTqLabel())+'</option>';
    showPbox('Kho miền '+REGIONS[r],'Kho toàn quốc'); return;
  }
  // C3.x ← C2 (kho miền)
  if(['bv_dm_mien','bv_ngoai','ttksbt_mien','bv_dm_tinh'].includes(rv)){
    const lbl=_khoMienLabel(r);
    sp.innerHTML='<option value="kho_'+r+'" selected>'+_escH(lbl)+'</option>';
    showPbox(tinh||ROLES.find(x=>x.val===rv).label, lbl); return;
  }
  // C4.x ← C3.4 (BV đầu mối tỉnh)
  if(['bv_kv_tinh','ttksbt_tinh'].includes(rv)){
    const list=accounts.filter(a=>a.cap==='bv_dm_tinh'&&a.mien===r);
    if(list.length){
      list.forEach(a=>{const o=document.createElement('option');o.value=a.id;o.textContent='BV đầu mối tỉnh · '+a.ten;sp.appendChild(o);});
    } else {
      sp.innerHTML='<option value="none">⚠ Chưa có BV đầu mối tỉnh trong '+REGIONS[r]+'</option>';
    }
    return;
  }
  // C5.1 kho nội trú ← chỉ các đơn vị CÓ điều trị
  if(rv==='kho_noitru'){
    const list=accounts.filter(a=>['bv_dm_mien','bv_dm_tinh','bv_kv_tinh'].includes(a.cap)&&a.mien===r);
    if(list.length){
      list.forEach(a=>{const o=document.createElement('option');o.value=a.id;o.textContent=a.cap+' · '+a.ten;sp.appendChild(o);});
    } else {
      sp.innerHTML='<option value="none">⚠ Chưa có bệnh viện cấp trên trong '+REGIONS[r]+'</option>';
    }
    return;
  }
  // C5.2 ĐVCS ← mọi đơn vị đầu mối (kể cả TTKSBT)
  if(rv==='dvcs'){
    const list=accounts.filter(a=>['bv_dm_mien','ttksbt_mien','bv_dm_tinh','bv_kv_tinh','ttksbt_tinh'].includes(a.cap)&&a.mien===r);
    if(list.length){
      list.forEach(a=>{const o=document.createElement('option');o.value=a.id;o.textContent=a.cap+' · '+a.ten;sp.appendChild(o);});
    } else {
      sp.innerHTML='<option value="none">⚠ Chưa có đơn vị đầu mối trong '+REGIONS[r]+'</option>';
    }
    return;
  }
}

function onParent(){
  const sp=document.getElementById('sel-parent');
  const opt=sp.options[sp.selectedIndex];
  if(!opt||!opt.value){checkReady();return;}
  const r=document.getElementById('sel-region').value;
  showPbox(document.getElementById('sel-tinh').value||opt.textContent,opt.textContent);
  autoSuggest();checkReady();
}

function showPbox(n,p){document.getElementById('pbox-name').textContent=n;document.getElementById('pbox-path').textContent=p;document.getElementById('pbox-wrap').style.display='flex';}
function hidePbox(){document.getElementById('pbox-wrap').style.display='none';}

function slugify(s){
  return s.toLowerCase()
    .replace(/tp\.\s*/g,'tp_').replace(/tỉnh\s*/g,'').replace(/trạm y tế/g,'tyt').replace(/bệnh viện/g,'bv')
    .replace(/[àáạảãâầấậẩẫăằắặẳẵ]/g,'a').replace(/[èéẹẻẽêềếệểễ]/g,'e').replace(/[ìíịỉĩ]/g,'i')
    .replace(/[òóọỏõôồốộổỗơờớợởỡ]/g,'o').replace(/[ùúụủũưừứựửữ]/g,'u').replace(/[ỳýỵỷỹ]/g,'y').replace(/đ/g,'d')
    .replace(/\s+/g,'_').replace(/[^a-z0-9_]/g,'').replace(/_+/g,'_').replace(/^_|_$/g,'').substring(0,20);
}

function autoSuggest(){
  const org=document.getElementById('inp-org').value.trim();
  const rv=document.getElementById('sel-role').value;
  const tinhCu=document.getElementById('sel-tinhcu')?.value||'';
  // C4.1 (BV đầu mối khu vực): mã địa lý lấy theo TỈNH CŨ (quy ước bvkv_yb…)
  const geoBase=(rv==='bv_kv_tinh'&&tinhCu)?tinhCu:org;
  if(!geoBase){document.getElementById('sug-wrap').style.display='none';return;}
  const ro=ROLES.find(x=>x.val===rv);
  const prefix=ro?ro.prefix:'tk';
  const slug=slugify(geoBase);
  const words=slug.split('_').filter(w=>w.length>0);
  suggs=[(prefix+'_'+words.map(w=>w.substring(0,2)).join('')).substring(0,12)];
  const s2=(prefix+'_'+words.map(w=>w[0]).join('')).substring(0,12);
  if(s2!==suggs[0]&&s2.length>prefix.length+1)suggs.push(s2);
  const wrap=document.getElementById('sug-wrap');
  const uname=document.getElementById('inp-uname');
  if(!uname.value||usedNames.has(uname.value)){
    wrap.style.display='flex';
    document.getElementById('sug-0').textContent=suggs[0];
    if(suggs[1]){document.getElementById('sug-1').textContent=suggs[1];document.getElementById('sug-1').style.display='';}
    else document.getElementById('sug-1').style.display='none';
    if(!uname.value){uname.value=suggs[0];onUname();}
  }else wrap.style.display='none';
}
function applySug(i){document.getElementById('inp-uname').value=suggs[i]||'';onUname();}
function onOrg(){autoSuggest();checkReady();}
function onUname(){
  const v=document.getElementById('inp-uname').value.trim();
  const hint=document.getElementById('uname-hint');
  const inp=document.getElementById('inp-uname');
  if(!v){hint.textContent='';inp.className='fi';checkReady();return;}
  if(usedNames.has(v)){hint.textContent='⚠ Tên đăng nhập đã tồn tại';hint.className='fh err';inp.className='fi err2';document.getElementById('sug-wrap').style.display='flex';}
  else{hint.textContent='✓ Hợp lệ';hint.className='fh ok';inp.className='fi ok2';document.getElementById('sug-wrap').style.display='none';}
  checkReady();
}
function setPassMode(m){
  passMode=m;
  document.getElementById('pm-auto').classList.toggle('act',m==='auto');
  document.getElementById('pm-manual').classList.toggle('act',m==='manual');
  document.getElementById('pass-auto').style.display=m==='auto'?'flex':'none';
  document.getElementById('pass-manual').style.display=m==='manual'?'flex':'none';
  // (bản cũ điền sẵn mật khẩu chung 'Ctclqg@2026' → mọi tài khoản dễ dùng chung 1 mật khẩu ai cũng biết)
  if(m==='manual'){const inp=document.getElementById('inp-pass');if(inp){inp.placeholder='Tối thiểu '+TK_PASS_MIN+' ký tự';}}
  checkReady();
}
function genPass(){document.getElementById('inp-pass').value=genRandPass();checkReady();}
function onToggleSts(cb){
  document.getElementById('sts-badge').textContent=cb.checked?'Hoạt động':'Vô hiệu hóa';
  document.getElementById('sts-badge').className='sts-badge '+(cb.checked?'sts-on':'sts-off');
}

function checkReady(){
  const r=document.getElementById('sel-region').value;
  const tinh=document.getElementById('sel-tinh').value;
  const rv=document.getElementById('sel-role').value;
  const p=document.getElementById('sel-parent').value;
  const org=document.getElementById('inp-org').value.trim();
  const u=document.getElementById('inp-uname').value.trim();
  const uok=u&&!usedNames.has(u);
  const pok=passMode==='auto'||(document.getElementById('inp-pass')?.value?.trim().length>=8);
  const c3v=document.getElementById('sel-c3parent')?.value;
  const msg=document.getElementById('val-msg');
  let ok=false;
  if(!r)msg.textContent='Vui lòng chọn Miền';
  else if(!tinh)msg.textContent='Vui lòng chọn Tỉnh/Thành phố';
  else if(!rv)msg.textContent='Vui lòng chọn Cấp độ / Vai trò';
  else if(tinhCuRequired()&&!document.getElementById('sel-tinhcu').value)msg.textContent='Vui lòng chọn Tỉnh/TP trước sáp nhập';
  else if((rv==='bv_kv_tinh'||rv==='ttksbt_tinh')&&(!c3v||c3v==='none'))msg.textContent='Vui lòng chọn BV đầu mối tỉnh (C3)';
  else if(!p||p==='none')msg.textContent='Vui lòng chọn Đơn vị quản lý';
  else if(!org)msg.textContent='Vui lòng nhập Tên cơ sở';
  else if(!uok)msg.textContent=usedNames.has(u)?'⚠ Tên đăng nhập đã tồn tại':'Vui lòng nhập Tên đăng nhập';
  else if(!pok)msg.textContent='Vui lòng nhập mật khẩu (≥8 ký tự)';
  else{msg.textContent='✓ Sẵn sàng tạo tài khoản';ok=true;}
  msg.className='mf-hint'+(ok?' ok':'');
  ['btn-save','btn-sc'].forEach(id=>{document.getElementById(id).disabled=!ok;});
}

function saveAccount(andContinue=false){
  const r=formBaseRegion();   // luôn lưu miền GỐC (bac/trung/dong/tay), kể cả khi đang chọn miền gộp
  const rv=document.getElementById('sel-role').value;
  const tinh=document.getElementById('sel-tinh').value;
  const sp=document.getElementById('sel-parent');
  const parent=sp.options[sp.selectedIndex]?.textContent||tinh||'';
  const org=document.getElementById('inp-org').value.trim();
  const u=document.getElementById('inp-uname').value.trim();
  const email=document.getElementById('inp-email').value.trim();
  const phone=document.getElementById('inp-phone').value.trim();
  const now=new Date();
  const dt=`${now.getDate().toString().padStart(2,'0')}/${(now.getMonth()+1).toString().padStart(2,'0')}/${now.getFullYear()}`;
  const tinhCu=(document.getElementById('grp-tinhcu').style.display!=='none') ? (document.getElementById('sel-tinhcu').value||'') : '';
  const puid=sp.value;   // id đơn vị cấp trên (số) với C4/C5; khoá tổng hợp với C1/C2/C3
  usedNames.add(u);
  accounts.push({id:nextId++,ten:org,username:u,email,phone,cap:rv,mien:r,tinh,tinhCu,parent,puid,status:'pending',createdAt:dt});
  showToast(`✅ Đã tạo: ${org} (@${u})`);
  updateStats();renderTree();renderTable();
  if(andContinue){
    ['inp-org','inp-uname','inp-email','inp-phone'].forEach(id=>{const el=document.getElementById(id);if(el)el.value='';});
    document.getElementById('uname-hint').textContent='';document.getElementById('inp-uname').className='fi';
    document.getElementById('sug-wrap').style.display='none';
    const p=document.getElementById('inp-pass');if(p)p.value='';
    checkReady();
  }else{closeCreate();}
}
function saveAndContinue(){saveAccount(true);}

function resetForm(){
  document.getElementById('sel-region').value='';
  document.getElementById('sel-tinh').innerHTML='<option value="">-- Chọn tỉnh/TP --</option>';
  document.getElementById('sel-role').innerHTML='<option value="">-- Chọn cấp độ --</option>';
  document.getElementById('sel-parent').innerHTML='<option value="">-- Tự động lọc --</option>';
  document.getElementById('sel-c3parent').innerHTML='<option value="">-- Chọn BV đầu mối tỉnh --</option>';
  document.getElementById('grp-tinh').style.display='none';
  document.getElementById('grp-role').style.display='none';
  document.getElementById('grp-parent').style.display='none';
  document.getElementById('grp-c3').style.display='none';
  document.getElementById('grp-tinhcu').style.display='none';
  document.getElementById('sel-tinhcu').value='';
  document.getElementById('block2').style.display='none';
  hidePbox();
  ['inp-org','inp-uname','inp-email','inp-phone'].forEach(id=>{const el=document.getElementById(id);if(el)el.value='';});
  document.getElementById('uname-hint').textContent='';
  document.getElementById('inp-uname').className='fi';
  document.getElementById('sug-wrap').style.display='none';
  const p=document.getElementById('inp-pass');if(p)p.value='';
  _sapNhapMode='34';
  document.getElementById('create-sub').textContent='Chọn Miền để bắt đầu';
  document.getElementById('val-msg').textContent='Vui lòng chọn Miền để bắt đầu';
  document.getElementById('val-msg').className='mf-hint';
  ['btn-save','btn-sc'].forEach(id=>{document.getElementById(id).disabled=true;});
}

// ══ EDIT ACCOUNT ══
// ══ EDIT ACCOUNT ══
let editId = null;

const RC_COLORS = {
  kho_tq:'#185070',kho_mien:'#2880B8',bv_dm_mien:'#185FA5',bv_ngoai:'#5F5E5A',
  ttksbt_mien:'#0E7490',bv_dm_tinh:'#993C1D',bv_kv_tinh:'#B45309',
  ttksbt_tinh:'#0891B2',kho_noitru:'#888780',dvcs:'#7C3AED'
};
const RC_LABELS = {
  kho_tq:'C1 · Kho toàn quốc',kho_mien:'C2 · Kho miền',
  bv_dm_mien:'C3.1 · BV đầu mối miền',bv_ngoai:'C3.2 · BV ngoài',
  ttksbt_mien:'C3.3 · TTKSBT miền',bv_dm_tinh:'C3.4 · BV đầu mối tỉnh',
  bv_kv_tinh:'C4.1 · BV đầu mối khu vực',ttksbt_tinh:'C4.2 · TTKSBT tỉnh',
  kho_noitru:'C5.1 · Kho nội trú',dvcs:'C5.2 · Đơn vị cơ sở'
};

function openEdit(id){
  const _aGuard = accounts.find(x=>x.id===id);
  if(window.currentUser && window.currentUser.role!=='admin' && !(_aGuard && _acctIsOwn(_aGuard))){
    if(typeof toast==='function') toast('Bạn chỉ sửa được tài khoản của chính đơn vị mình.','var(--warning)'); return;
  }
  editId = id;
  const a = accounts.find(x=>x.id===id); if(!a) return;

  // Điền thông tin
  document.getElementById('edit-sub').textContent = 'Chỉnh sửa: ' + a.ten;
  document.getElementById('edit-ten').value   = a.ten   || '';
  const unameEl = document.getElementById('edit-uname');
  unameEl.value = a.username || '';
  if(IS_ADMIN){
    unameEl.classList.remove('readonly'); unameEl.removeAttribute('readonly');
    document.getElementById('uname-note').textContent='⚡ Quyền admin: có thể thay đổi username';
    document.getElementById('uname-note').style.color='#534AB7';
    document.getElementById('uname-admin-badge').style.display='inline';
  } else {
    unameEl.classList.add('readonly'); unameEl.setAttribute('readonly','');
    document.getElementById('uname-note').textContent='🔒 Chỉ admin mới có thể thay đổi username';
    document.getElementById('uname-note').style.color='var(--muted)';
    document.getElementById('uname-admin-badge').style.display='inline';
  }
  document.getElementById('edit-email').value = a.email || '';
  document.getElementById('edit-phone').value = a.phone || '';
  document.getElementById('edit-mien-display').value = (REGIONS[a.mien]||a.mien) + (a.parent?' · '+a.parent:'') + (a.tinhCu?' · (địa bàn cũ: '+a.tinhCu+')':'');

  // Role display
  const col = RC_COLORS[a.cap]||'#888';
  const lbl = RC_LABELS[a.cap]||a.cap;
  document.getElementById('edit-role-dot').style.background = col;
  document.getElementById('edit-role-text').textContent = a.cap;
  document.getElementById('edit-role-text').style.color = col;
  document.getElementById('edit-role-sub').textContent = lbl;

  // Admin-only: nếu là admin thì hiện select thay vì display
  if(IS_ADMIN){
    document.getElementById('edit-role-display').style.display='none';
    const sel = document.getElementById('edit-cap');
    sel.style.display=''; sel.disabled=false; sel.value=a.cap;
    document.getElementById('edit-cap-note').textContent='⚡ Quyền admin: có thể thay đổi cấp độ';
    document.getElementById('edit-cap-note').style.color='#534AB7';
  } else {
    document.getElementById('edit-role-display').style.display='flex';
    const sel = document.getElementById('edit-cap');
    sel.style.display='none'; sel.value=a.cap;   // ô ẩn vẫn mang đúng cấp hiện tại (bản cũ để mặc định 'kho_tq')
    document.getElementById('edit-cap-note').textContent='🔒 Chỉ admin mới có thể thay đổi';
    document.getElementById('edit-cap-note').style.color='var(--muted)';
  }
  // Cấp dưới chỉ sửa email / số điện thoại của mình; tên đơn vị + trạng thái do admin quản lý
  const tenEl = document.getElementById('edit-ten');
  if(IS_ADMIN){ tenEl.removeAttribute('readonly'); tenEl.classList.remove('readonly'); }
  else { tenEl.setAttribute('readonly',''); tenEl.classList.add('readonly'); }

  // Trạng thái
  const isActive = a.status==='active' || a.status==='no_account';
  const tog = document.getElementById('edit-sts-tog');
  tog.checked = isActive;
  tog.disabled = !IS_ADMIN || _acctIsSelf(a);   // không tự khoá mình; cấp dưới không đổi trạng thái
  document.getElementById('edit-sts-badge').textContent = isActive?'Hoạt động':a.status==='locked'?'Đã khóa':'Chờ kích hoạt';
  document.getElementById('edit-sts-badge').className = 'sts-badge ' + (isActive?'sts-on':'sts-off');
  document.getElementById('edit-sts-sub').textContent = isActive?'Tài khoản đang hoạt động':'Tài khoản bị tạm khóa';

  document.getElementById('edit-overlay').style.display='flex';
}

function closeEdit(){
  document.getElementById('edit-overlay').style.display='none';
  editId = null;
}

function onEditToggleSts(cb){
  const on = cb.checked;
  document.getElementById('edit-sts-badge').textContent = on?'Hoạt động':'Đã khóa';
  document.getElementById('edit-sts-badge').className = 'sts-badge '+(on?'sts-on':'sts-off');
  document.getElementById('edit-sts-sub').textContent = on?'Tài khoản đang hoạt động':'Tài khoản bị tạm khóa';
}

function saveEdit(){
  const a = accounts.find(x=>x.id===editId); if(!a) return;
  const ten = document.getElementById('edit-ten').value.trim();
  if(!ten){ document.getElementById('edit-hint').textContent='⚠ Vui lòng nhập tên cơ sở'; document.getElementById('edit-hint').style.color='var(--err)'; return; }

  // Kiểm tra username trùng nếu admin đổi
  if(IS_ADMIN){
    const newU = document.getElementById('edit-uname').value.trim();
    if(newU && newU !== a.username){
      if(usedNames.has(newU)){ document.getElementById('edit-hint').textContent='⚠ Username đã tồn tại'; document.getElementById('edit-hint').style.color='var(--err)'; return; }
      usedNames.delete(a.username);
      usedNames.add(newU);
      a.username = newU;
    }
  }
  a.ten   = ten;
  a.email = document.getElementById('edit-email').value.trim();
  a.phone = document.getElementById('edit-phone').value.trim();
  a.status= document.getElementById('edit-sts-tog').checked?'active':'locked';
  if(IS_ADMIN) a.cap = document.getElementById('edit-cap').value;

  showToast('✅ Đã cập nhật: ' + a.ten);
  closeEdit();
  updateStats(); renderTree(); renderTable();
}



// ══ XÓA TÀI KHOẢN ══
// ══ XÓA TÀI KHOẢN ══
function confirmDelete(id){
  if(!(window.currentUser&&window.currentUser.role==='admin')){ if(typeof toast==='function') toast('Chỉ quản trị viên mới xóa tài khoản.','var(--warning)'); return; }
  const a=accounts.find(x=>x.id===id);if(!a)return;
  // Mini confirm overlay
  const ov=document.createElement('div');
  ov.style.cssText='position:fixed;inset:0;background:rgba(15,25,40,.5);display:flex;align-items:center;justify-content:center;z-index:300;backdrop-filter:blur(2px)';
  ov.innerHTML=`<div style="background:#fff;border-radius:12px;padding:28px 32px;max-width:400px;width:90%;box-shadow:0 8px 32px rgba(0,0,0,.18)">
    <div style="font-size:28px;margin-bottom:12px;text-align:center">⚠️</div>
    <div style="font-size:16px;font-weight:700;text-align:center;margin-bottom:8px">Xác nhận xóa tài khoản</div>
    <div style="font-size:13px;color:#7A8899;text-align:center;margin-bottom:20px">Bạn có chắc muốn xóa tài khoản <strong style="color:#1A2332">${a.ten}</strong> (@${a.username})?<br>Hành động này <strong style="color:#DC2626">không thể hoàn tác</strong>.</div>
    <div style="display:flex;gap:10px;justify-content:center">
      <button onclick="this.closest('div[style*=fixed]').remove()" style="padding:9px 20px;border-radius:8px;border:1px solid #E3E8EF;background:#fff;font-size:13px;font-weight:600;cursor:pointer;color:#7A8899">Hủy</button>
      <button onclick="tkDeleteAccount(${id});this.closest('div[style*=fixed]').remove()" style="padding:9px 20px;border-radius:8px;border:none;background:#DC2626;color:#fff;font-size:13px;font-weight:600;cursor:pointer">🗑️ Xóa tài khoản</button>
    </div>
  </div>`;
  (document.getElementById('tk-app')||document.body).appendChild(ov);
}

function tkDeleteAccount(id){
  const a=accounts.find(x=>x.id===id);if(!a)return;
  usedNames.delete(a.username);
  accounts=accounts.filter(x=>x.id!==id);
  showToast(`🗑️ Đã xóa tài khoản: ${a.ten} (@${a.username})`);
  updateStats();renderTree();renderTable();
}


// ══ RESET MK ══
// ══ RESET MK ══
function genRandPass(){
  // Dùng bộ sinh số ngẫu nhiên an toàn của trình duyệt (Math.random đoán được)
  const c='ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789@#!';
  const lim=256-(256%c.length); let p='';
  while(p.length<12){
    const buf=new Uint8Array(32); crypto.getRandomValues(buf);
    for(let i=0;i<buf.length && p.length<12;i++){ if(buf[i]<lim) p+=c[buf[i]%c.length]; }
  }
  return p;
}
function openRM(id){
  const _aRM = accounts.find(x=>x.id===id);
  if(window.currentUser && window.currentUser.role!=='admin' && !(_aRM && _acctIsOwn(_aRM))){
    if(typeof toast==='function') toast('Bạn chỉ đổi mật khẩu tài khoản của chính mình.','var(--warning)'); return;
  }
  rmId=id;const a=accounts.find(x=>x.id===id);if(!a)return;
  if(!a.username){ showToast('⚠ Đơn vị chưa có tài khoản — bấm "Sửa thông tin", nhập tên đăng nhập để tạo'); return; }
  const self=_acctIsSelf(a);
  document.getElementById('rm-title').textContent = self ? '🔑 Đổi mật khẩu của bạn' : '🔑 Đặt lại mật khẩu';
  document.getElementById('rm-warn').style.display = self ? 'none' : '';
  document.getElementById('rm-name').textContent=a.ten+' (@'+a.username+')';
  document.getElementById('rm-meta').textContent=`${a.cap} · ${REGIONS[a.mien]||a.mien}${a.parent?' › '+a.parent:''}`;
  rmPass=genRandPass();
  document.getElementById('rm-pass').value=rmPass;
  document.getElementById('rm-copy').textContent='📋 Copy';
  document.getElementById('rm-copy').style.cssText='';
  const ok=document.getElementById('rm-ok'); if(ok){ ok.disabled=false; ok.textContent='✓ Lưu mật khẩu mới'; }
  document.getElementById('rm-overlay').style.display='flex';
}
function closeRM(){document.getElementById('rm-overlay').style.display='none';rmId=null;}
function regenPass(){rmPass=genRandPass();document.getElementById('rm-pass').value=rmPass;document.getElementById('rm-copy').textContent='📋 Copy';}
function copyPass(){
  const v=document.getElementById('rm-pass').value;
  navigator.clipboard.writeText(v).catch(()=>{
    const el=document.createElement('textarea');el.value=v;document.body.appendChild(el);el.select();document.execCommand('copy');document.body.removeChild(el);
  });
  const btn=document.getElementById('rm-copy');
  btn.textContent='✓ Đã copy';btn.style.borderColor='var(--ok)';btn.style.color='var(--ok)';
}
// Lưu mật khẩu mới LÊN MÁY CHỦ (bản cũ chỉ đổi trong RAM rồi báo "đã reset" — mật khẩu cũ vẫn dùng được)
//  • Tài khoản của chính mình → change_password (máy chủ kiểm tra mật khẩu hiện tại của phiên)
//  • Admin đặt lại cho người khác → upsert_account (giữ nguyên tên, vai trò, liên hệ, trạng thái)
async function confirmReset(){
  const a=accounts.find(x=>x.id===rmId);if(!a)return;
  const np=(document.getElementById('rm-pass').value||'').trim();
  if(np.length<TK_PASS_MIN){ showToast('⚠ Mật khẩu tối thiểu '+TK_PASS_MIN+' ký tự'); return; }
  if(!window._supaOnline){ showToast('⚠ Đang offline — chưa lưu được'); return; }
  const self=_acctIsSelf(a);
  if(!self && !(window.currentUser && window.currentUser.role==='admin')){ showToast('❌ Chỉ admin đặt lại mật khẩu cho tài khoản khác'); return; }
  // Đổi mật khẩu của chính mình: máy chủ yêu cầu mật khẩu HIỆN TẠI (app không lưu mật khẩu)
  let curPw = null;
  if(self){
    curPw = await _askPassword('Xác nhận đổi mật khẩu', 'Nhập mật khẩu HIỆN TẠI của bạn');
    if(curPw === null) return;
  }
  const ok=document.getElementById('rm-ok'); if(ok){ ok.disabled=true; ok.textContent='Đang lưu...'; }
  try{
    const res = self
      ? await window._rpc('change_password', { p_actor:window._authUser, p_actor_pass:curPw, p_new_pass:np })
      : await window._rpc('upsert_account', _tkUpsertArgs(a, { pass:np }));
    curPw = null;
    if(res!=='OK') throw new Error(res==='ERR_AUTH' && self ? 'Mật khẩu hiện tại không đúng' : _tkErr(res));
    closeRM();
    showToast(self ? '✅ Đã đổi mật khẩu — lần đăng nhập sau dùng mật khẩu mới'
                   : '✅ Đã đặt lại mật khẩu cho @'+a.username+' — có hiệu lực ngay');
  }catch(e){
    showToast('❌ Chưa đổi được mật khẩu: '+(e.message||e));
    if(ok){ ok.disabled=false; ok.textContent='✓ Lưu mật khẩu mới'; }
  }
}


// ══ CSV + TOAST ══
// ══ CSV + TOAST ══
function exportCSV(){
  if(!accounts.length){alert('Chưa có tài khoản.');return;}
  const rows=[['Tên đơn vị','Username','Email','SĐT','Phân cấp','Miền','Đơn vị cha','Trạng thái','Ngày tạo']];
  accounts.forEach(a=>rows.push([a.ten,a.username,a.email||'',a.phone||'',a.cap,REGIONS[a.mien]||a.mien,a.parent||'',a.status,a.createdAt]));
  const csv=rows.map(r=>r.map(v=>`"${v}"`).join(',')).join('\n');
  const blob=new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8'});
  const url=URL.createObjectURL(blob);
  const el=document.createElement('a');el.href=url;el.download='tai_khoan_ntp.csv';el.click();
}
function showToast(msg){
  try{ if(window._friendlyErr && /ERR_|PGRST|\{"|Could not find|Failed to fetch|_chk/.test(String(msg))) msg = window._friendlyErr(msg); }catch(e){ _swallow(e); }
  const t=document.createElement('div');
  t.textContent=msg;
  t.style.cssText='position:fixed;bottom:28px;right:28px;background:#1A2332;color:#fff;padding:13px 20px;border-radius:10px;font-size:13px;font-weight:600;z-index:999;box-shadow:0 4px 20px rgba(0,0,0,.25)';
  (document.getElementById('tk-app')||document.body).appendChild(t);setTimeout(()=>t.remove(),3000);
}






// ══ CHUYỂN TRANG ══
function showPage(p){
  /* nav-* của sidebar NTP đã bỏ khi nhúng → bảo vệ null */
  var _q=function(id){return document.getElementById(id);};
  document.querySelectorAll('#tk-app .tk-page').forEach(el=>el.classList.remove('active'));
  document.querySelectorAll('#tk-app .sb-item').forEach(el=>el.classList.remove('active'));
  var _pg=_q('page-'+p); if(!_pg) return;
  _pg.classList.add('active');
  var _nv=_q('nav-'+p); if(_nv) _nv.classList.add('active');
  const tb=document.querySelector('#tk-app .topbar-left');
  const acts=document.querySelector('#tk-app .topbar-right');
  if(p==='guide'){
    tb.innerHTML='<div class="bc">Trợ giúp \u203a Hướng dẫn sử dụng</div><h1>Hướng dẫn sử dụng</h1>';
    acts.style.display='none';
  }else{
    tb.innerHTML='<div class="bc">Hệ thống \u203a Quản lý tài khoản</div><h1>Quản lý tài khoản</h1>';
    acts.style.display='flex';
  }
}

// ══ TẢI FILE MẪU EXCEL ══
function downloadTemplate(){
  if(typeof XLSX==='undefined'){ showToast('⚠ Chưa tải được thư viện Excel, thử lại sau'); return; }

  const wb = XLSX.utils.book_new();

  // ─────── SHEET 1: DANH SÁCH TÀI KHOẢN ───────
  const head = ['STT','Tên đơn vị','Tên đăng nhập','Cấp','Miền','Tỉnh / Thành phố','Đơn vị quản lý','Email','Số điện thoại'];
  const rows = [
    [1,'Kho toàn quốc - BV Phổi Trung ương','tq_bvptw','kho_tq','bac','','','kho.tw@bvptw.vn','0243822xxxx'],
    [2,'Kho miền Bắc - BV Phổi Trung ương','km_bac','kho_mien','bac','','tq_bvptw','kho.mienbac@bvptw.vn','0243822xxxx'],
    [3,'BV Phổi Trung ương','bvm_bac','bv_dm_mien','bac','TP. Hà Nội','km_bac','bvptw@moh.gov.vn','0243822xxxx'],
    [4,'Bệnh viện Quân y 103','bvn_103','bv_ngoai','bac','TP. Hà Nội','km_bac','bv103@vmmu.edu.vn','0243858xxxx'],
    [5,'Trung tâm KSBT Hà Nội','ttm_hn','ttksbt_mien','bac','TP. Hà Nội','km_bac','cdc.hanoi@hanoi.gov.vn','0243733xxxx'],
    [6,'Bệnh viện Phổi Lào Cai','bvt_lc','bv_dm_tinh','bac','Tỉnh Lào Cai','km_bac','bvphoi.lc@laocai.gov.vn','0214382xxxx'],
    [7,'Bệnh viện Phổi Yên Bái','bvkv_yb','bv_kv_tinh','bac','Tỉnh Lào Cai','bvt_lc','bvphoi.yb@yenbai.gov.vn','0216386xxxx'],
    [8,'Trung tâm KSBT Lào Cai','ttt_lc','ttksbt_tinh','bac','Tỉnh Lào Cai','bvt_lc','cdc.laocai@laocai.gov.vn','0214384xxxx'],
    [9,'Kho nội trú BV Phổi Lào Cai','nt_lc','kho_noitru','bac','Tỉnh Lào Cai','bvt_lc','noitru.lc@laocai.gov.vn','0214382xxxx'],
    [10,'Trạm Y tế Phường Cốc Lếu','dvcs_coclieu','dvcs','bac','Tỉnh Lào Cai','bvt_lc','tyt.coclieu@laocai.gov.vn','0214383xxxx'],
    [11,'','','','','','','',''],
    [12,'','','','','','','','']
  ];
  const ws1 = XLSX.utils.aoa_to_sheet([head, ...rows]);
  ws1['!cols'] = [{wch:5},{wch:36},{wch:15},{wch:13},{wch:8},{wch:20},{wch:16},{wch:30},{wch:15}];
  ws1['!freeze'] = {xSplit:0, ySplit:1};
  ws1['!autofilter'] = {ref:'A1:I13'};
  XLSX.utils.book_append_sheet(wb, ws1, 'Danh sách tài khoản');

  // ─────── SHEET 2: DANH MỤC MÃ ───────
  const dm = [
    ['BẢNG MÃ CẤP ĐỘ (cột "Cấp")','',''],
    ['Mã cấp','Tên đầy đủ','Ví dụ đơn vị'],
    ['kho_tq','C1 · Kho toàn quốc','Kho toàn quốc - BV Phổi Trung ương'],
    ['kho_mien','C2 · Kho miền (4 kho)','Kho miền Bắc, Kho miền Trung...'],
    ['bv_dm_mien','C3.1 · Bệnh viện đầu mối miền','BV Phổi Trung ương, BVP Đà Nẵng'],
    ['bv_ngoai','C3.2 · Bệnh viện ngoài','BV Quân y 103, BV 108'],
    ['ttksbt_mien','C3.3 · Trung tâm KSBT đầu mối miền','TTKSBT Hà Nội, TTKSBT Đà Nẵng'],
    ['bv_dm_tinh','C3.4 · Bệnh viện đầu mối tỉnh/TP','BVP Lào Cai, BVP Hải Phòng'],
    ['bv_kv_tinh','C4.1 · Bệnh viện đầu mối khu vực','BVP Yên Bái (thuộc BVP Lào Cai)'],
    ['ttksbt_tinh','C4.2 · Trung tâm KSBT tỉnh','TTKSBT Lào Cai (tùy tỉnh có/không)'],
    ['kho_noitru','C5.1 · Kho nội trú bệnh viện','Kho nội trú BVP Lào Cai'],
    ['dvcs','C5.2 · Đơn vị cơ sở','Trạm Y tế Phường Cốc Lếu'],
    ['','',''],
    ['PHÂN BIỆT BỆNH VIỆN VÀ TRUNG TÂM','',''],
    ['Loại hình','Có kho nội trú?','Ghi chú'],
    ['Bệnh viện (bv_*)','CÓ','Có điều trị bệnh nhân nội trú'],
    ['Trung tâm KSBT (ttksbt_*)','KHÔNG','Không điều trị, chỉ nhận và điều phối xuống đơn vị cơ sở'],
    ['','',''],
    ['BẢNG MÃ MIỀN (cột "Miền")','',''],
    ['Mã miền','Tên miền','Bệnh viện đặt kho'],
    ['bac','Miền Bắc','BV Phổi Trung ương'],
    ['trung','Miền Trung','BV Phổi Đà Nẵng'],
    ['dong','Miền Đông','BV Phạm Ngọc Thạch'],
    ['tay','Miền Tây','BV Phổi Cần Thơ'],
    ['','',''],
    ['QUY TẮC ĐẶT TÊN ĐĂNG NHẬP','',''],
    ['Cấp','Tiền tố','Ví dụ'],
    ['C1 · Kho toàn quốc','tq_','tq_bvptw'],
    ['C2 · Kho miền','km_','km_bac, km_trung'],
    ['C3.1 · BV đầu mối miền','bvm_','bvm_bac'],
    ['C3.2 · BV ngoài','bvn_','bvn_103, bvn_108'],
    ['C3.3 · TTKSBT đầu mối miền','ttm_','ttm_hn, ttm_dn'],
    ['C3.4 · BV đầu mối tỉnh','bvt_','bvt_lc, bvt_hp'],
    ['C4.1 · BV đầu mối khu vực','bvkv_','bvkv_yb, bvkv_hd'],
    ['C4.2 · TTKSBT tỉnh','ttt_','ttt_lc, ttt_hp'],
    ['C5.1 · Kho nội trú','nt_','nt_lc, nt_hp'],
    ['C5.2 · Đơn vị cơ sở','dvcs_','dvcs_coclieu']
  ];
  const ws2 = XLSX.utils.aoa_to_sheet(dm);
  ws2['!cols'] = [{wch:26},{wch:26},{wch:36}];
  XLSX.utils.book_append_sheet(wb, ws2, 'Danh mục mã');

  // ─────── SHEET 3: HƯỚNG DẪN ───────
  const hd = [
    ['HƯỚNG DẪN ĐIỀN FILE DANH SÁCH TÀI KHOẢN'],
    [''],
    ['Bước 1','Mở sheet "Danh sách tài khoản"'],
    ['Bước 2','Xóa 10 dòng ví dụ mẫu (dòng 2-11), giữ lại dòng tiêu đề'],
    ['Bước 3','Điền thông tin đơn vị của bạn, mỗi đơn vị một dòng'],
    ['Bước 4','Tra mã cấp và mã miền ở sheet "Danh mục mã"'],
    ['Bước 5','Lưu file (Ctrl+S), giữ nguyên định dạng .xlsx'],
    ['Bước 6','Vào phần mềm, chọn Quản lý tài khoản và tải file lên'],
    [''],
    ['GIẢI THÍCH CÁC CỘT'],
    [''],
    ['Cột','Bắt buộc','Mô tả'],
    ['STT','Không','Số thứ tự, chỉ để dễ theo dõi'],
    ['Tên đơn vị','BẮT BUỘC','Tên đầy đủ có dấu. VD: Trạm Y tế Phường Lê Chân'],
    ['Tên đăng nhập','BẮT BUỘC','Không dấu, không khoảng trắng, tối đa 12 ký tự, không được trùng'],
    ['Cấp','BẮT BUỘC','Chép chính xác mã ở sheet Danh mục mã'],
    ['Miền','BẮT BUỘC','Chỉ nhận: bac, trung, dong, tay'],
    ['Tỉnh / Thành phố','Tùy','Bắt buộc với cấp bv_dm_tinh, bv_kv_tinh, ttksbt_tinh, kho_noitru, dvcs'],
    ['Đơn vị quản lý','Tùy','Điền tên đăng nhập của đơn vị cấp trên. Bỏ trống thì hệ thống tự suy ra'],
    ['Email','Không','Dùng để gửi mật khẩu tự động cho đơn vị'],
    ['Số điện thoại','Không','Số liên hệ của đơn vị'],
    [''],
    ['LƯU Ý QUAN TRỌNG'],
    [''],
    ['1','Tên đăng nhập không được trùng nhau. Hệ thống sẽ báo lỗi và bỏ qua dòng bị trùng'],
    ['2','Tạo theo thứ tự từ cấp cao xuống thấp: C1 → C2 → C3.x → C4.x → C5.x'],
    ['3','Cột "Đơn vị quản lý" phải là tên đăng nhập đã tồn tại hoặc có trong file này ở dòng trên'],
    ['4','Không đổi tên các sheet và không xóa dòng tiêu đề'],
    ['5','Mật khẩu mặc định là Ctclqg@2026, người dùng phải đổi khi đăng nhập lần đầu'],
    ['6','Trung tâm KSBT (ttksbt_mien, ttksbt_tinh) KHÔNG có kho nội trú vì không điều trị bệnh nhân']
  ];
  const ws3 = XLSX.utils.aoa_to_sheet(hd);
  ws3['!cols'] = [{wch:20},{wch:16},{wch:72}];
  XLSX.utils.book_append_sheet(wb, ws3, 'Hướng dẫn');

  XLSX.writeFile(wb, 'Mau_danh_sach_tai_khoan_NTP.xlsx');
  showToast('📥 Đã tải file Excel mẫu danh sách tài khoản');
}


// ══ NHẬP TÀI KHOẢN TỪ EXCEL ══
let impRows = [];

const CAP_VALID = ['kho_tq','kho_mien','bv_dm_mien','bv_ngoai','ttksbt_mien','bv_dm_tinh','bv_kv_tinh','ttksbt_tinh','kho_noitru','dvcs'];
const MIEN_VALID = ['bac','trung','dong','tay'];
const CAP_NEED_TINH = ['bv_dm_tinh','bv_kv_tinh','ttksbt_tinh','kho_noitru','dvcs'];

function handleImport(input){
  const file = input.files[0];
  if(!file) return;
  if(typeof XLSX==='undefined'){ showToast('⚠ Chưa tải được thư viện Excel'); input.value=''; return; }

  const reader = new FileReader();
  reader.onload = function(e){
    try{
      const wb = XLSX.read(new Uint8Array(e.target.result), {type:'array'});
      // Ưu tiên sheet tên "Danh sách tài khoản", không có thì lấy sheet đầu
      let sname = wb.SheetNames.find(n=>n.toLowerCase().includes('danh sách')) || wb.SheetNames[0];
      const raw = XLSX.utils.sheet_to_json(wb.Sheets[sname], {header:1, defval:''});
      parseImport(raw);
    }catch(err){
      showToast('⚠ Không đọc được file: '+err.message);
    }
    input.value='';
  };
  reader.readAsArrayBuffer(file);
}

function parseImport(raw){
  if(!raw || raw.length<2){ showToast('⚠ File không có dữ liệu'); return; }

  // Tìm dòng tiêu đề
  let hIdx = 0;
  for(let i=0;i<Math.min(5,raw.length);i++){
    const j = raw[i].map(x=>String(x).toLowerCase()).join('|');
    if(j.includes('tên đơn vị')||j.includes('ten_don_vi')||j.includes('tên đăng nhập')){ hIdx=i; break; }
  }
  const head = raw[hIdx].map(x=>String(x).toLowerCase().trim());

  function col(...keys){
    for(const k of keys){
      const i = head.findIndex(h=>h.includes(k));
      if(i>=0) return i;
    }
    return -1;
  }
  const cTen    = col('tên đơn vị','ten_don_vi','tên cơ sở');
  const cUser   = col('tên đăng nhập','username','tên đn');
  const cCap    = col('cấp','cap');
  const cMien   = col('miền','mien');
  const cTinh   = col('tỉnh','tinh');
  const cParent = col('đơn vị quản lý','don_vi_quan_ly','đơn vị cha');
  const cEmail  = col('email');
  const cPhone  = col('điện thoại','sdt','phone');

  if(cTen<0 || cUser<0 || cCap<0){
    showToast('⚠ File thiếu cột bắt buộc: Tên đơn vị / Tên đăng nhập / Cấp');
    return;
  }

  const seen = new Set();
  impRows = [];

  for(let i=hIdx+1;i<raw.length;i++){
    const r = raw[i];
    const g = idx => idx>=0 ? String(r[idx]??'').trim() : '';
    const ten=g(cTen), user=g(cUser), cap=g(cCap).toLowerCase(),
          mien=g(cMien).toLowerCase(), tinh=g(cTinh),
          parent=g(cParent), email=g(cEmail), phone=g(cPhone);

    // Bỏ qua dòng trống hoàn toàn
    if(!ten && !user && !cap) continue;

    const errs=[];
    if(!ten)  errs.push('Thiếu tên đơn vị');
    if(!user) errs.push('Thiếu tên đăng nhập');
    else{
      if(!/^[a-z0-9_]+$/.test(user)) errs.push('Tên đăng nhập chỉ được chứa chữ thường, số và dấu _');
      if(user.length>12) errs.push('Tên đăng nhập quá 12 ký tự');
      if(usedNames.has(user)) errs.push('Tên đăng nhập đã tồn tại trong hệ thống');
      if(seen.has(user)) errs.push('Tên đăng nhập bị trùng trong file');
    }
    if(!cap) errs.push('Thiếu cấp');
    else if(!CAP_VALID.includes(cap)) errs.push('Mã cấp không hợp lệ: '+cap);
    if(!mien) errs.push('Thiếu miền');
    else if(!MIEN_VALID.includes(mien)) errs.push('Mã miền không hợp lệ: '+mien);
    if(CAP_NEED_TINH.includes(cap) && !tinh) errs.push('Cấp này bắt buộc có Tỉnh/TP');

    if(errs.length===0) seen.add(user);
    impRows.push({line:i+1, ten,user,cap,mien,tinh,parent,email,phone, errs});
  }

  if(impRows.length===0){ showToast('⚠ Không tìm thấy dòng dữ liệu nào'); return; }
  renderImport();
  document.getElementById('imp-overlay').style.display='flex';
}

function renderImport(){
  const ok = impRows.filter(r=>r.errs.length===0);
  const bad= impRows.filter(r=>r.errs.length>0);
  document.getElementById('imp-total').textContent   = impRows.length;
  document.getElementById('imp-valid').textContent   = ok.length;
  document.getElementById('imp-invalid').textContent = bad.length;
  document.getElementById('imp-btn').disabled = ok.length===0;
  document.getElementById('imp-btn').textContent = ok.length ? '✓ Tạo '+ok.length+' tài khoản' : 'Không có dòng hợp lệ';
  document.getElementById('imp-hint').textContent = bad.length
    ? bad.length+' dòng có lỗi sẽ bị bỏ qua' : 'Tất cả dòng đều hợp lệ';

  const capLbl = {kho_tq:'C1',kho_mien:'C2',bv_dm_mien:'C3.1',bv_ngoai:'C3.2',ttksbt_mien:'C3.3',bv_dm_tinh:'C3.4',bv_kv_tinh:'C4.1',ttksbt_tinh:'C4.2',kho_noitru:'C5.1',dvcs:'C5.2'};
  document.getElementById('imp-tbody').innerHTML = impRows.map(r=>{
    const good = r.errs.length===0;
    const rc = RC[r.cap]||{};
    return '<tr class="'+(good?'imp-row-ok':'imp-row-err')+'">'
      + '<td style="color:var(--muted);font-size:11px">'+r.line+'</td>'
      + '<td>'+(good
          ? '<span class="imp-badge imp-b-ok">✓ Hợp lệ</span>'
          : '<span class="imp-badge imp-b-err">✕ Lỗi</span>')+'</td>'
      + '<td><div style="font-weight:600">'+(r.ten?esc(r.ten):'<em style="color:#B8C2CF">(trống)</em>')+'</div>'
        + (good?'':'<div class="imp-reason">• '+r.errs.map(esc).join('<br>• ')+'</div>')+'</td>'
      + '<td><span class="g-code" style="font-size:11px">'+esc(r.user||'—')+'</span></td>'
      + '<td>'+(r.cap&&rc.color
          ? '<span class="imp-badge" style="background:'+rc.bg+';color:'+rc.color+'">'+(capLbl[r.cap]||'')+' '+r.cap+'</span>'
          : '<span style="color:var(--err);font-size:11px">'+(r.cap||'—')+'</span>')+'</td>'
      + '<td style="font-size:11.5px;color:var(--muted)">'+esc(r.tinh||'—')+'</td>'
      + '</tr>';
  }).join('');
}

function closeImport(){
  document.getElementById('imp-overlay').style.display='none';
  impRows=[];
}

// Nhập Excel → tạo THẬT trên máy chủ (bản cũ chỉ thêm vào RAM, tải lại trang là mất).
// Mỗi dòng: tạo đơn vị (create_unit) dưới "Đơn vị quản lý" (= tên đăng nhập của cấp trên,
// có sẵn trong hệ thống hoặc ở dòng phía trên trong cùng file) rồi tạo tài khoản với mật khẩu
// ngẫu nhiên. Xong tải về file Excel danh sách tên đăng nhập + mật khẩu để phát cho các đơn vị.
async function confirmImport(){
  if(!(window.currentUser && window.currentUser.role==='admin')){ showToast('❌ Chỉ quản trị viên được nhập tài khoản'); return; }
  if(!window._supaOnline){ showToast('⚠ Đang offline — chưa nhập được'); return; }
  const ok = impRows.filter(r=>r.errs.length===0);
  if(!ok.length) return;
  const btn=document.getElementById('imp-btn'); if(btn){ btn.disabled=true; }
  // username → node_id của các tài khoản đã có
  const nodeOf={}; (window.accounts||[]).forEach(x=>{ if(x.username) nodeOf[x.username]=x.node_id; });
  const byName={}; (window.UNITS_TREE||[]).forEach(u=>{ const k=_normName(u.name); (byName[k]=byName[k]||[]).push(u.id); });
  const hasRoot=(window.UNITS_TREE||[]).some(u=>!u.parent_id);
  const out=[]; let nOk=0;
  for(let i=0;i<ok.length;i++){
    const r=ok[i];
    if(btn) btn.textContent='Đang tạo '+(i+1)+'/'+ok.length+'...';
    let parentId=null, err='';
    if(r.cap==='kho_tq'){ if(hasRoot) err='Đã có Kho toàn quốc'; }
    else if(!r.parent) err='Thiếu cột "Đơn vị quản lý"';
    else if(nodeOf[r.parent]) parentId=nodeOf[r.parent];
    else { const ids=byName[_normName(r.parent)]||[]; if(ids.length===1) parentId=ids[0]; else err=ids.length>1?'Tên đơn vị quản lý bị trùng — dùng tên đăng nhập':'Không tìm thấy đơn vị quản lý "'+r.parent+'"'; }
    let pass='';
    if(!err){
      try{
        const slug=String(r.user).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')||('u'+Date.now());
        const nid=await window._rpc('create_unit',{ p_actor:window._authUser, p_actor_pass:window._authPass,
          p_slug:slug, p_name:r.ten, p_parent_id:parentId, p_utype:r.cap, p_mien:r.mien, p_tinh:r.tinh||'', p_tinh_cu:'' });
        if(typeof nid==='string' && nid.indexOf('ERR')===0) throw new Error('Tạo đơn vị: '+_tkErr(nid));
        const unitId=String(nid).replace(/"/g,'');
        pass=genRandPass();
        let rc, rcErr=null;
        try{ rc=await window._rpc('upsert_account',{ p_actor:window._authUser, p_actor_pass:window._authPass,
          p_user:r.user, p_name:r.ten, p_unit_id:unitId, p_role:'don_vi', p_new_pass:pass, p_email:r.email||'', p_phone:r.phone||'', p_status:'active' }); }
        catch(eU){ rcErr=eU; }
        if(rcErr || rc!=='OK'){
          try{ await window._rpc('delete_unit',{ p_actor:window._authUser, p_actor_pass:window._authPass, p_id:unitId }); }catch(eD){ _swallow(eD); }
          throw new Error('Tạo tài khoản: '+(rcErr?(rcErr.message||rcErr):_tkErr(rc)));
        }
        nodeOf[r.user]=unitId; nOk++;
      }catch(e){ err=String(e.message||e); pass=''; }
    }
    out.push([i+1, r.ten, r.user, err?'':pass, err?('✕ '+err):'✓ Đã tạo']);
  }
  closeImport();
  await window._loadUnitsTree(); await window.tkLoadFromCloud();
  // File mật khẩu (chỉ tải về máy admin, không lưu ở đâu khác)
  try{
    const wb=XLSX.utils.book_new();
    const ws=XLSX.utils.aoa_to_sheet([['STT','Tên đơn vị','Tên đăng nhập','Mật khẩu','Kết quả']].concat(out));
    ws['!cols']=[{wch:5},{wch:40},{wch:18},{wch:16},{wch:40}];
    XLSX.utils.book_append_sheet(wb, ws, 'Tai khoan moi');
    XLSX.writeFile(wb, 'tai_khoan_moi_'+new Date().toISOString().slice(0,10)+'.xlsx');
  }catch(e){ console.warn('[import] xuất file mật khẩu lỗi', e); }
  const nErr=out.length-nOk;
  showToast('✅ Đã tạo '+nOk+' tài khoản'+(nErr?' · ✕ '+nErr+' dòng lỗi (xem cột Kết quả)':'')+' — đã tải file mật khẩu');
}

// ══ INIT ══
loadProvinceNames();            // chưa online thì bỏ qua — tkLoadFromCloud nạp lại sau khi đăng nhập
loadRegionMerges(); fillRegions();   // nạp cấu hình gộp miền + đổ dropdown Miền
loadUnitStructure();                 // nạp nhóm gom đơn vị (cần danh sách tài khoản → nạp lại trong tkLoadFromCloud)
updateStats();renderTree();renderTable();


// ── Cầu nối với index: chỉ VẼ LẠI từ accounts đã có (không nạp cloud) ──
function _tkRenderOnly(){
  try{ updateStats(); renderTree(); renderTable(); }catch(e){ console.warn('[tk] render lỗi', e); }
}
// ══════════════════════════════════════════════════════════════════════════
//  CẦU NỐI QUẢN LÝ TÀI KHOẢN ↔ SUPABASE (Bước B-data)
//  Giữ nguyên UI/cây của NTP; thay nguồn dữ liệu & thao tác ghi bằng RPC thật.
// ══════════════════════════════════════════════════════════════════════════
(function(){
  // map cap(NTP) ↔ utype(DB) trùng tên nên dùng thẳng
  function _slugify(s){
    return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'')
      .replace(/đ/g,'d').replace(/Đ/g,'D').toLowerCase()
      .replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,48) || ('u'+Date.now());
  }
  // Tên cấp theo sơ đồ 10 cấp (đặt tên bảng/nhãn cho chuẩn)
  window.TK_CAP_NAME = {
    kho_tq:'C1 · Kho toàn quốc', kho_mien:'C2 · Kho miền',
    bv_dm_mien:'C3.1 · BV đầu mối miền', bv_ngoai:'C3.2 · BV ngoài',
    ttksbt_mien:'C3.3 · TTKSBT đầu mối miền', bv_dm_tinh:'C3.4 · BV đầu mối tỉnh/TP',
    bv_kv_tinh:'C4.1 · BV đầu mối khu vực', ttksbt_tinh:'C4.2 · TTKSBT tỉnh',
    kho_noitru:'C5.1 · Kho nội trú BV', dvcs:'C5.2 · Đơn vị cơ sở'
  };

  // Ngày tạo: ISO → dd/mm/yyyy (giờ VN)
  function _fmtNgayTao(iso){
    if(!iso) return '';
    var d=new Date(iso); if(isNaN(d)) return '';
    try{ return d.toLocaleDateString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',day:'2-digit',month:'2-digit',year:'numeric'}); }
    catch(e){ return ('0'+d.getDate()).slice(-2)+'/'+('0'+(d.getMonth()+1)).slice(-2)+'/'+d.getFullYear(); }
  }
  // Nạp cây + tài khoản thật → dựng lại mảng accounts của NTP
  window.tkLoadFromCloud = async function(){
    if(!window._supaOnline){ if(window.showToast) showToast('⚠ Offline — không tải được tài khoản'); return; }
    try{
      // LUÔN đảm bảo cây có dữ liệu (không tin cờ _unitsLoaded — có thể true nhưng mảng rỗng)
      if(!window.UNITS_TREE || !window.UNITS_TREE.length){
        try{ await window._loadUnitsTree(); }catch(e0){ console.warn('[tk] tải cây lỗi', e0); }
      }
      var accs = await window._rpcListAccounts();   // [{user,name,role,unit,unitId,path,...}]
      var accByUnit = {}; accs.forEach(function(a){ if(a.unitId) accByUnit[a.unitId]=a; });

      var arr = []; var idseq = 1; var idmap = {};
      var tree = (window.UNITS_TREE && window.UNITS_TREE.length) ? window.UNITS_TREE : [];
      // Nếu VẪN không có cây (lỗi tải) nhưng CÓ tài khoản → dựng tối thiểu từ chính accs
      if(!tree.length && accs.length){
        tree = accs.filter(function(a){return a.unitId;}).map(function(a){
          return {id:a.unitId, name:a.unit||a.user, parent_id:null, utype:'dvcs', path:'/'+a.user, mien:'',tinh:'',tinh_cu:''};
        });
        console.warn('[tk] cây rỗng — dựng tạm từ tài khoản:', tree.length);
      }
      var nodes = tree.slice().sort(function(a,b){ return String(a.path).localeCompare(String(b.path),'vi'); });
      nodes.forEach(function(u){ idmap[u.id] = idseq++; });
      nodes.forEach(function(u){
        var a = accByUnit[u.id];
        arr.push({
          id: idmap[u.id],
          node_id: u.id,                       // GẮN unit_id thật để ghi RPC
          puid: u.parent_id ? String(idmap[u.parent_id]||'') : '',
          ten: u.name,
          username: a ? a.user : '',           // node chưa có tài khoản → rỗng
          role: a ? a.role : '',               // giữ vai trò thật để ghi lại đúng (không ép 'don_vi')
          accName: a ? (a.name||'') : '',      // tên trên tài khoản (khác tên đơn vị)
          email: (a&&a.email)||'', phone:(a&&a.phone)||'',
          cap: u.utype,
          mien: u.mien||'', tinh: u.tinh||'', tinhCu: u.tinh_cu||'',
          parent: u.parent_id ? (window.UNIT_BY_ID[u.parent_id]||{}).name||'' : '',
          status: (a? (a.status||'active') : 'no_account'),
          createdAt: _fmtNgayTao(u.created_at)
        });
      });
      accounts = arr;           // FIX: cập nhật biến 'accounts' lexical mà renderTable/getFiltered/updateStats/renderTree đọc
      nextId = idseq;
      usedNames = new Set(accs.map(function(a){return a.user;}));
      window.accounts = arr;
      try{ _syncRegionNames(); }catch(e){ _swallow(e); }
      try{ if(typeof _rmLoadCfg==='function') await _rmLoadCfg(); }catch(e){ console.warn('[regions]',e); }
      window.nextId = idseq;
      window.usedNames = usedNames;
      // Cấu hình hiển thị lưu trên cloud: tên tỉnh, gộp miền, gom đơn vị
      try{ await loadProvinceNames(); }catch(e){ _swallow(e); }
      try{ await loadRegionMerges(); if(typeof fillRegions==='function') fillRegions(); }catch(e){ _swallow(e); }
      try{ await loadUnitStructure(); }catch(e){ _swallow(e); }
      if(window.updateStats) updateStats();
      if(window.renderTree) renderTree();
      if(window.renderTable) renderTable();
    }catch(e){ console.error('[tkLoadFromCloud]', e); if(window.showToast) showToast('❌ Lỗi tải tài khoản: '+(e.message||e)); }
  };

  // Tạo node + tài khoản THẬT
  window.saveAccount = async function(andContinue){
    andContinue = andContinue===true;
    var r  = (window.formBaseRegion?formBaseRegion():document.getElementById('sel-region').value)||'';
    var cap= document.getElementById('sel-role').value;
    var tinh=document.getElementById('sel-tinh').value;
    var sp = document.getElementById('sel-parent');
    var org= document.getElementById('inp-org').value.trim();
    var u  = document.getElementById('inp-uname').value.trim();
    var email=document.getElementById('inp-email').value.trim();
    var phone=document.getElementById('inp-phone').value.trim();
    var pass=(document.getElementById('inp-pass')||{}).value||'';
    var tinhCu=(document.getElementById('grp-tinhcu').style.display!=='none')?(document.getElementById('sel-tinhcu').value||''):'';

    if(!org){ if(window.showToast)showToast('⚠ Nhập tên đơn vị'); return; }
    if(!cap){ if(window.showToast)showToast('⚠ Chọn cấp độ'); return; }
    if(!u){ if(window.showToast)showToast('⚠ Nhập tên đăng nhập'); return; }
    if(!pass){ if(window.showToast)showToast('⚠ Nhập mật khẩu'); return; }

    // Xác định cha (unit_id). C1 không cha; còn lại lấy từ sel-parent (value = id số NTP → node_id)
    var parentNodeId = null;
    if(cap!=='kho_tq'){
      var pval = sp ? sp.value : '';
      var pAcc = window.accounts.find(function(x){ return String(x.id)===String(pval); });
      parentNodeId = pAcc ? pAcc.node_id : (window.currentUser&&window.currentUser.unitId);
      if(!parentNodeId){ if(window.showToast)showToast('⚠ Chọn đơn vị quản lý (cấp trên)'); return; }
    } else {
      // C1: cha là null (gốc). Nếu đã có gốc thì báo.
      parentNodeId = null;
    }

    try{
      // 1) Tạo node trong cây
      var slug = _slugify(u);
      var newId = await window._rpc('create_unit', {
        p_actor: window._authUser, p_actor_pass: window._authPass,
        p_slug: slug, p_name: org, p_parent_id: parentNodeId,
        p_utype: cap, p_mien: r, p_tinh: tinh, p_tinh_cu: tinhCu
      });
      if(typeof newId==='string' && newId.indexOf('ERR')===0){
        if(window.showToast)showToast('❌ Tạo đơn vị lỗi: '+newId + (newId==='ERR_DUP'?' (slug/username trùng)':'')); return;
      }
      var unitId = (typeof newId==='string') ? newId.replace(/"/g,'') : newId;
      // 2) Tạo tài khoản gắn node
      var res = await window._rpc('upsert_account', {
        p_actor: window._authUser, p_actor_pass: window._authPass,
        p_user: u, p_name: org, p_unit_id: unitId, p_role: 'don_vi',
        p_new_pass: pass, p_email: email, p_phone: phone, p_status: 'active'
      });
      if(res && String(res).indexOf('ERR')===0){
        if(window.showToast)showToast('❌ Tạo tài khoản lỗi: '+res+(res==='ERR_DUP'?' (username đã tồn tại)':'')); return;
      }
      if(window.showToast)showToast('✅ Đã tạo: '+org+' (@'+u+')');
      await window._loadUnitsTree();       // cây có node mới
      await window.tkLoadFromCloud();       // bảng tài khoản cập nhật
      if(andContinue){
        ['inp-org','inp-uname','inp-email','inp-phone'].forEach(function(id){var el=document.getElementById(id);if(el)el.value='';});
        var p=document.getElementById('inp-pass'); if(p)p.value='';
        if(window.checkReady) checkReady();
      } else if(window.closeCreate){ closeCreate(); }
    }catch(e){ console.error('[saveAccount]',e); if(window.showToast)showToast('❌ Lỗi: '+(e.message||e)); }
  };
  window.saveAndContinue = function(){ window.saveAccount(true); };

  // Sửa thông tin tài khoản / đơn vị
  //  • Cấp dưới (không phải admin) chỉ sửa email / số điện thoại của CHÍNH MÌNH (RPC update_my_profile).
  //    Bản cũ gửi kèm cấp = giá trị mặc định của ô ẩn ('kho_tq') → đổi nhầm cấp đơn vị.
  //  • Admin: sửa tên/cấp/trạng thái đơn vị + tài khoản; GIỮ vai trò hiện có; không tự khoá mình.
  window.saveEdit = async function(){
    var a = window.accounts.find(function(x){return x.id===editId;}); if(!a) return;
    var isAdm = !!(window.currentUser && window.currentUser.role==='admin');
    var ten=document.getElementById('edit-ten').value.trim();
    if(!ten){ document.getElementById('edit-hint').textContent='⚠ Nhập tên'; return; }
    var email=document.getElementById('edit-email').value.trim();
    var phone=document.getElementById('edit-phone').value.trim();
    var status=document.getElementById('edit-sts-tog').checked?'active':'locked';
    var newU=(document.getElementById('edit-uname').value||'').trim();
    try{
      if(!isAdm){
        if(!_acctIsSelf(a)){ showToast('❌ Bạn chỉ sửa được thông tin tài khoản của chính mình'); return; }
        var rp;
        try{
          rp = await window._rpc('update_my_profile', { p_actor:window._authUser, p_actor_pass:window._authPass, p_email:email, p_phone:phone });
        }catch(eP){
          // Máy chủ chưa chạy sql/08 → dùng upsert_account (giữ nguyên vai trò, tên, trạng thái)
          if(eP && (eP.status===404 || String(eP.message||'').indexOf('PGRST202')>=0)){
            rp = await window._rpc('upsert_account', _tkUpsertArgs(a, {email:email, phone:phone}));
          } else throw eP;
        }
        if(rp !== 'OK') throw new Error(_tkErr(rp));
        if(window.closeEdit) closeEdit();
        await window.tkLoadFromCloud();
        showToast('✅ Đã cập nhật thông tin liên hệ');
        return;
      }
      if(_acctIsSelf(a) && status==='locked'){ showToast('❌ Không thể tự khoá tài khoản đang đăng nhập'); return; }
      var doRename = (a.username && newU && newU !== a.username);
      var doCreate = (!a.username && newU);   // đơn vị CHƯA có tài khoản + admin nhập username → TẠO mới
      // 0a) Tạo tài khoản mới cho đơn vị chưa có (bắt buộc đặt mật khẩu)
      if(doCreate){
        if(!/^[a-z0-9_]+$/.test(newU)){ showToast('❌ Username chỉ gồm chữ thường, số, gạch dưới'); return; }
        var _pw = await window._askPassword('Tạo tài khoản mới', 'Đơn vị này chưa có tài khoản.\nĐặt mật khẩu cho tài khoản mới "'+newU+'" (tối thiểu '+TK_PASS_MIN+' ký tự):', {minLen:TK_PASS_MIN, autocomplete:'new-password', okText:'Tạo'});
        if(_pw === null) return;
        _pw = (''+_pw).trim();
        if(_pw.length < TK_PASS_MIN){ showToast('❌ Mật khẩu tối thiểu '+TK_PASS_MIN+' ký tự'); return; }
        var rc = await window._rpc('upsert_account', { p_actor:window._authUser, p_actor_pass:window._authPass,
          p_user:newU, p_name:ten, p_unit_id:a.node_id, p_role:'don_vi',
          p_new_pass:_pw, p_email:email, p_phone:phone, p_status:status });
        if(rc !== 'OK'){ throw new Error('Tạo tài khoản: '+_tkErr(rc)); }
        a.username = newU; a.role = 'don_vi'; a.accName = ten;
      }
      // 0b) Đổi tên đăng nhập — RPC rename_account: đổi user_id tại chỗ, GIỮ mật khẩu & dữ liệu
      if(doRename){
        var rr = await window._rpc('rename_account', { p_actor:window._authUser, p_actor_pass:window._authPass,
          p_old_user:a.username, p_new_user:newU });
        if(rr !== 'OK'){
          var _m = { ERR_AUTH:'Sai quyền hoặc mật khẩu admin', ERR_DUP:'Tên đăng nhập đã tồn tại',
            ERR_FORMAT:'Username chỉ gồm chữ thường, số và gạch dưới', ERR_EMPTY:'Username trống',
            ERR_NOT_FOUND:'Không tìm thấy tài khoản' }[rr] || rr;
          throw new Error('Đổi tên đăng nhập: '+_m);
        }
        if(_acctIsSelf(a)){ window._authUser = newU; if(window.currentUser) window.currentUser.user = newU; }
        a.username = newU;
      }
      // 1) cập nhật node (tên/cấp/trạng thái) — ô cấp đã được openEdit đặt đúng cấp hiện tại
      var capEl = document.getElementById('edit-cap');
      var cap = (capEl && capEl.value) ? capEl.value : a.cap;
      var r1 = await window._rpc('update_unit', { p_actor:window._authUser, p_actor_pass:window._authPass,
        p_id:a.node_id, p_name:ten, p_utype:cap, p_mien:null, p_tinh:null, p_tinh_cu:null, p_status:status });
      if(typeof r1==='string' && r1.indexOf('ERR')===0) throw new Error('Sửa đơn vị: '+_tkErr(r1));
      // 2) cập nhật tài khoản (nếu node có tài khoản) — giữ vai trò; tên tài khoản theo tên đơn vị
      //    khi trước đó nó vốn là tên đơn vị (tạo tự động), còn không thì giữ tên riêng
      if(a.username){
        var _nm = (!a.accName || a.accName === a.ten) ? ten : a.accName;
        var r2 = await window._rpc('upsert_account', _tkUpsertArgs(a, {name:_nm, email:email, phone:phone, status:status}));
        if(typeof r2==='string' && r2.indexOf('ERR')===0) throw new Error('Sửa tài khoản: '+_tkErr(r2));
      }
      if(window.closeEdit) closeEdit();
      await window._loadUnitsTree(); await window.tkLoadFromCloud();
      showToast('✅ Đã cập nhật: '+ten);
    }catch(e){ console.error('[saveEdit]',e); showToast('❌ Lỗi cập nhật: '+(e.message||e)); }
  };

  // Xoá đơn vị + tài khoản. Máy chủ (delete_unit) tự gỡ tài khoản gắn đơn vị SAU KHI đã kiểm tra
  // còn cấp dưới / còn dữ liệu. Bản cũ xoá tài khoản TRƯỚC → đơn vị có dữ liệu thì mất tài khoản
  // mà đơn vị vẫn còn.
  window.tkDeleteAccount = async function(id){
    var a=window.accounts.find(function(x){return x.id===id;}); if(!a) return;
    if(_acctIsSelf(a)){ showToast('❌ Không thể xoá đơn vị / tài khoản đang đăng nhập'); return; }
    try{
      var res = await window._rpc('delete_unit', { p_actor:window._authUser, p_actor_pass:window._authPass, p_id:a.node_id });
      if(res==='OK'){
        showToast('🗑️ Đã xoá: '+a.ten);
        await window._loadUnitsTree(); await window.tkLoadFromCloud();
        return;
      }
      if((res==='ERR_HAS_DATA' || res==='ERR_HAS_CHILD') && a.username){
        var why = res==='ERR_HAS_DATA' ? 'đã có dữ liệu báo cáo' : 'còn đơn vị cấp dưới';
        _confirmModal('Không xoá được đơn vị',
          'Đơn vị <b>'+_escH(a.ten)+'</b> '+why+' nên không xoá được.<br><br>'
          +'Bạn có muốn <b>chỉ xoá tài khoản đăng nhập @'+_escH(a.username)+'</b> (giữ nguyên đơn vị và số liệu)?',
          async function(){
            try{
              var rd = await window._rpc('delete_account', { p_actor:window._authUser, p_actor_pass:window._authPass, p_user:a.username });
              if(rd !== 'OK') throw new Error(_tkErr(rd));
              showToast('🗑️ Đã xoá tài khoản @'+a.username+' — đơn vị vẫn giữ');
              await window.tkLoadFromCloud();
            }catch(e2){ showToast('❌ Lỗi xoá tài khoản: '+(e2.message||e2)); }
          }, null, 'Chỉ xoá tài khoản');
        return;
      }
      showToast('❌ Không xoá được: '+_tkErr(res));
      await window.tkLoadFromCloud();
    }catch(e){ console.error('[tkDeleteAccount]',e); showToast('❌ Lỗi xoá: '+(e.message||e)); }
  };

  // Khi mở trang Quản lý tài khoản → nạp từ cloud
  window.renderAccounts = function(){
    if(window.tkLoadFromCloud) window.tkLoadFromCloud();
    else if(typeof _tkRenderOnly==='function') _tkRenderOnly();
  };
})();
// ══════════════════════════════════════════════════════════════════════════
//  SỬA FORM TẠO TÀI KHOẢN — đấu "đơn vị quản lý" vào NODE THẬT trong cây units
// ══════════════════════════════════════════════════════════════════════════
(function(){
  // Miền NTP (bac/trung/dong/tay) → slug node miền trong cây
  var MIEN_SLUG = { bac:'mien-bac', trung:'mien-trung', dong:'mien-nam', tay:'mien-tay' };
  function _nodeBySlug(slug){ return window.UNITS_TREE.find(function(u){ return u.slug===slug; }) || null; }
  function _mienNode(r){ return _nodeBySlug(MIEN_SLUG[r]||''); }
  function _nodesByUtypeInMien(utype, r){
    var m=_mienNode(r); if(!m) return [];
    return window.UNITS_TREE.filter(function(u){ return u.utype===utype && u.path.indexOf(m.path)===0; });
  }
  // đổ option cha bằng NODE THẬT: value = unit_id
  function _opt(sp, id, text, sel){ var o=document.createElement('option'); o.value=id; o.textContent=text; if(sel)o.selected=true; sp.appendChild(o); }

  // GHI ĐÈ buildParent: mọi cấp trỏ cha = unit_id thật
  window.buildParent = function(r, rv, tinh){
    var sp=document.getElementById('sel-parent'); sp.innerHTML='<option value="">-- Tự động lọc --</option>';
    var root = window.UNITS_TREE.find(function(u){ return !u.parent_id; });

    if(rv==='kho_tq'){
      // C1: gốc cây, không cha. Chặn tạo trùng.
      if(root){ sp.innerHTML='<option value="__exists__">⚠ Đã có Kho toàn quốc — không thể tạo thêm</option>'; }
      else sp.innerHTML='<option value="__root__" selected>(Không có — đây là gốc)</option>';
      if(window.showPbox) showPbox('Kho toàn quốc', root?root.name:'(gốc)'); return;
    }
    if(rv==='kho_mien'){
      // C2 ← C1 (gốc)
      if(root) _opt(sp, root.id, root.name, true);
      else sp.innerHTML='<option value="none">⚠ Chưa có Kho toàn quốc</option>';
      if(window.showPbox) showPbox('Kho miền '+(REGIONS[r]||''), root?root.name:''); return;
    }
    if(['bv_dm_mien','bv_ngoai','ttksbt_mien','bv_dm_tinh'].includes(rv)){
      // C3.x ← kho miền (node miền thật)
      var m=_mienNode(r);
      if(m) _opt(sp, m.id, m.name, true);
      else sp.innerHTML='<option value="none">⚠ Chưa có node '+(REGIONS[r]||r)+' trong cây</option>';
      if(window.showPbox) showPbox(tinh||rv, m?m.name:''); return;
    }
    if(['bv_kv_tinh','ttksbt_tinh'].includes(rv)){
      // C4.x ← BV đầu mối tỉnh (C3.4) trong miền
      var list=_nodesByUtypeInMien('bv_dm_tinh', r);
      if(list.length) list.forEach(function(u){ _opt(sp,u.id,'BV đầu mối tỉnh · '+u.name); });
      else sp.innerHTML='<option value="none">⚠ Chưa có BV đầu mối tỉnh trong '+(REGIONS[r]||r)+'</option>';
      return;
    }
    if(rv==='kho_noitru'){
      // C5.1 ← BV có điều trị (đầu mối miền/tỉnh/khu vực)
      var l2=[]; ['bv_dm_mien','bv_dm_tinh','bv_kv_tinh'].forEach(function(t){ l2=l2.concat(_nodesByUtypeInMien(t,r)); });
      if(l2.length) l2.forEach(function(u){ _opt(sp,u.id,(typeof capLabel==='function'?capLabel(u.utype):u.utype)+' · '+u.name); });
      else sp.innerHTML='<option value="none">⚠ Chưa có bệnh viện cấp trên trong '+(REGIONS[r]||r)+'</option>';
      return;
    }
    if(rv==='dvcs'){
      // C5.2 ← mọi đầu mối
      var l3=[]; ['bv_dm_mien','ttksbt_mien','bv_dm_tinh','bv_kv_tinh','ttksbt_tinh'].forEach(function(t){ l3=l3.concat(_nodesByUtypeInMien(t,r)); });
      if(l3.length) l3.forEach(function(u){ _opt(sp,u.id,(typeof capLabel==='function'?capLabel(u.utype):u.utype)+' · '+u.name); });
      else sp.innerHTML='<option value="none">⚠ Chưa có đơn vị đầu mối trong '+(REGIONS[r]||r)+'</option>';
      return;
    }
  };

  // GHI ĐÈ onRole: C4 dùng chung buildParent (đã trỏ node thật), bỏ nhánh grp-c3 value giả
  window.onRole = function(){
    var r=(typeof formBaseRegion==='function'?formBaseRegion():document.getElementById('sel-region').value); var rv=document.getElementById('sel-role').value;
    var tinh=document.getElementById('sel-tinh').value;
    document.getElementById('grp-c3').style.display='none';
    document.getElementById('grp-parent').style.display='none';
    document.getElementById('block2').style.display='none';
    var CCT = (typeof CAP_CO_TINH!=='undefined'?CAP_CO_TINH:[]);
    if(rv && !CCT.includes(rv)) document.getElementById('grp-tinhcu').style.display='none';
    else if(typeof fillTinhCu==='function') fillTinhCu();
    if(window.hidePbox) hidePbox(); if(window.checkReady) checkReady();
    if(!rv||!r) return;
    window.buildParent(r, rv, tinh);
    document.getElementById('grp-parent').style.display='';
    document.getElementById('block2').style.display='block';
    if(window.checkReady) checkReady();
  };

  // saveAccount: cha giờ là unit_id thật (value option). Ghi đè lại phần lấy parent.
  var _prevSave = window.saveAccount;
  window.saveAccount = async function(andContinue){
    andContinue = andContinue===true;
    var r=(typeof formBaseRegion==='function'?formBaseRegion():document.getElementById('sel-region').value); var cap=document.getElementById('sel-role').value;
    var tinh=document.getElementById('sel-tinh').value;
    var sp=document.getElementById('sel-parent');
    var org=document.getElementById('inp-org').value.trim();
    var u=document.getElementById('inp-uname').value.trim();
    var email=document.getElementById('inp-email').value.trim();
    var phone=document.getElementById('inp-phone').value.trim();
    // Chế độ "Tự tạo": sinh mật khẩu ngẫu nhiên lúc lưu, hiện ra sau khi tạo để admin sao chép
    // (bản cũ không sinh gì → luôn báo "Nhập mật khẩu"; cũng không có máy chủ gửi email).
    var autoPass = (typeof passMode!=='undefined' && passMode==='auto');
    var pass = autoPass ? genRandPass() : ((document.getElementById('inp-pass')||{}).value||'').trim();
    var tinhCu=(document.getElementById('grp-tinhcu').style.display!=='none')?(document.getElementById('sel-tinhcu').value||''):'';
    if(!org){ showToast('⚠ Nhập tên đơn vị'); return; }
    if(!cap){ showToast('⚠ Chọn cấp độ'); return; }
    if(!u){ showToast('⚠ Nhập tên đăng nhập'); return; }
    if(!pass){ showToast('⚠ Nhập mật khẩu'); return; }
    if(pass.length < TK_PASS_MIN){ showToast('⚠ Mật khẩu tối thiểu '+TK_PASS_MIN+' ký tự'); return; }
    if(window.usedNames && window.usedNames.has(u)){ showToast('⚠ Tên đăng nhập @'+u+' đã tồn tại'); return; }

    var pval = sp ? sp.value : '';
    var parentNodeId = null;
    if(cap==='kho_tq'){
      if(pval==='__exists__'){ showToast('❌ Đã có Kho toàn quốc — không thể tạo thêm'); return; }
      parentNodeId=null;
    } else {
      if(!pval || pval==='none' || pval==='__exists__'){ showToast('⚠ Chưa chọn được đơn vị quản lý (cấp trên) — tạo cấp trên trước'); return; }
      parentNodeId = pval;   // đã là unit_id thật
    }
    try{
      var slug = String(u).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,48)||('u'+Date.now());
      var newId = await window._rpc('create_unit', { p_actor:window._authUser, p_actor_pass:window._authPass,
        p_slug:slug, p_name:org, p_parent_id:parentNodeId, p_utype:cap, p_mien:r, p_tinh:tinh, p_tinh_cu:tinhCu });
      if(typeof newId==='string' && newId.indexOf('ERR')===0){ showToast('❌ Tạo đơn vị lỗi: '+newId+(newId==='ERR_DUP'?' (trùng slug)':'')); return; }
      var unitId=(typeof newId==='string')?newId.replace(/"/g,''):newId;
      var res, resErr=null;
      try{
        res=await window._rpc('upsert_account', { p_actor:window._authUser, p_actor_pass:window._authPass,
          p_user:u, p_name:org, p_unit_id:unitId, p_role:'don_vi', p_new_pass:pass, p_email:email, p_phone:phone, p_status:'active' });
      }catch(eU){ resErr=eU; }
      if(resErr || (res && String(res).indexOf('ERR')===0)){
        // Tạo tài khoản lỗi → gỡ đơn vị vừa tạo (chưa có cấp dưới/dữ liệu) để không bỏ lại đơn vị mồ côi
        try{ await window._rpc('delete_unit', { p_actor:window._authUser, p_actor_pass:window._authPass, p_id:unitId }); }catch(eD){ console.warn('[saveAccount] gỡ đơn vị lỗi', eD); }
        showToast('❌ Tạo tài khoản lỗi: '+(resErr ? (resErr.message||resErr) : _tkErr(res))+' — chưa tạo gì, sửa rồi thử lại');
        return;
      }
      showToast('✅ Đã tạo: '+org+' (@'+u+')');
      if(autoPass) _tkShowNewPass(org, u, pass);
      await window._loadUnitsTree(); await window.tkLoadFromCloud();
      if(andContinue){ ['inp-org','inp-uname','inp-email','inp-phone'].forEach(function(id){var el=document.getElementById(id);if(el)el.value='';}); var p=document.getElementById('inp-pass'); if(p)p.value=''; if(window.checkReady)checkReady(); }
      else if(window.closeCreate) closeCreate();
    }catch(e){ console.error('[saveAccount]',e); showToast('❌ Lỗi: '+(e.message||e)); }
  };
  window.saveAndContinue=function(){ window.saveAccount(true); };
})();

// ══ PHÂN QUYỀN FORM: cấp dưới chỉ được tạo các cấp THẤP HƠN mình, trong nhánh mình ══
(function(){
  var ORDER=['kho_tq','kho_mien','bv_dm_mien','bv_ngoai','ttksbt_mien','bv_dm_tinh','bv_kv_tinh','ttksbt_tinh','kho_noitru','dvcs'];
  function _myRank(){
    if(!window.currentUser) return -1;
    if(window.currentUser.role==='admin') return -1;          // admin: mọi cấp
    var me=window.currentUser.unitId?window.UNIT_BY_ID[window.currentUser.unitId]:null;
    return me? ORDER.indexOf(me.utype) : ORDER.length;
  }
  var _origOnTinh = window.onTinh;
  window.onTinh = function(){
    _origOnTinh();
    var sr=document.getElementById('sel-role'); if(!sr) return;
    var rank=_myRank(); if(rank<0) return;                     // admin: giữ nguyên đủ 10 cấp
    // Bỏ các cấp >= cấp của mình (chỉ được tạo cấp thấp hơn)
    Array.prototype.slice.call(sr.options).forEach(function(o){ if(o.value && ORDER.indexOf(o.value)<=rank) o.remove(); });
  };
  // Giới hạn danh sách cha trong NHÁNH mình (cấp dưới không chọn cha ngoài nhánh)
  var _origBuild = window.buildParent;
  window.buildParent = function(r,rv,tinh){
    _origBuild(r,rv,tinh);
    if(!window.currentUser || window.currentUser.role==='admin') return;
    var me=window.currentUser.unitId?window.UNIT_BY_ID[window.currentUser.unitId]:null; if(!me) return;
    var sp=document.getElementById('sel-parent');
    Array.prototype.slice.call(sp.options).forEach(function(o){
      if(!o.value || o.value==='none' || o.value.indexOf('__')===0) return;
      var n=window.UNIT_BY_ID[o.value]; if(!n || n.path.indexOf(me.path)!==0) o.remove();
    });
    if(sp.options.length<=1) sp.innerHTML='<option value="none">⚠ Không có đơn vị quản lý phù hợp trong nhánh của bạn</option>';
  };
})();



