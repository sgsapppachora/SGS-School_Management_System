/* =====================================================================
 * SGS School Management System — V32 Web Parity Module
 * Syncs all Android V30.17–V32 features to the Web version:
 *  1. संपूर्ण शाळेचा दैनंदिन हजेरी गोषवारा (मुली / मुले / एकूण) + A4 Print/PDF + Share
 *  2. बल्क तुकडी बदल (Super / Master)
 *  3. दोन शिफ्ट हजेरी बाकी रिमाइंडर Push (Super / Master)
 *  4. बोनाफाईड व उपस्थिती प्रमाणपत्र Push चालू/बंद (Super edit / Master view)
 *  5. इन-ॲप अपडेट सूचना नियंत्रण (Super edit / Master view)
 *  6. नोंदणीकृत डिव्हाइस नियंत्रण (Super/Master: सर्व • इतर: स्वतःचे)
 * ===================================================================== */
(function () {
  'use strict';

  var DIVS = ['अ', 'ब', 'क', 'ड', 'इ', 'फ', 'ग', 'ह', 'आय'];
  var CLASSES = ['5th', '6th', '7th', '8th', '9th', '10th'];
  var CLASS_MR = { '5th': '५ वी', '6th': '६ वी', '7th': '७ वी', '8th': '८ वी', '9th': '९ वी', '10th': '१० वी' };

  var _state = {
    attDate: todayIso_(),
    attData: null,
    attLoading: false,
    bulkSel: {},
    bulkBusy: false,
    shiftDate: todayIso_(),
    shiftRows: [],
    shiftSel: {},
    shiftLabel: 'शिफ्ट १ (सकाळ)',
    shiftCfg: { twoShiftEnabled: false, morningClasses: ['8th', '9th', '10th'], afternoonClasses: ['5th', '6th', '7th'] },
    certCfg: null,
    updCfg: null,
    devicesMaint: [],
    devicesMaintStats: null,
    devicesSelf: [],
    devicesSelfStats: null,
    mounted: false,
    origShowPage: null
  };

  function todayIso_() {
    var d = new Date();
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function shiftIso_(iso, deltaDays) {
    var p = String(iso || todayIso_()).split('-');
    var d = new Date(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10));
    d.setDate(d.getDate() + deltaDays);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function fmtDateMr_(iso) {
    var p = String(iso || '').split('-');
    if (p.length !== 3) return iso || '—';
    return p[2] + '/' + p[1] + '/' + p[0];
  }

  function esc_(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function userRole_() {
    try {
      return (typeof currentUser !== 'undefined' && currentUser && currentUser.role)
        ? String(currentUser.role).toLowerCase().trim()
        : '';
    } catch (e) {
      return '';
    }
  }

  function isSuper_() {
    return userRole_() === 'super';
  }

  function isMasterOrSuper_() {
    var r = userRole_();
    return r === 'super' || r === 'master';
  }

  function isMasterOrClerk_() {
    var r = userRole_();
    return r === 'super' || r === 'master' || r === 'certificate' || r === 'clerk' || r === 'deo';
  }

  function apiGet_(params, cb) {
    if (typeof jsonpRequest === 'function') {
      jsonpRequest(params, function (res) { cb(res || { status: 'error', message: 'प्रतिसाद मिळाला नाही' }); });
    } else {
      cb({ status: 'error', message: 'सर्व्हर कनेक्शन उपलब्ध नाही.' });
    }
  }

  function apiPost_(params, cb) {
    if (typeof fetchPost === 'function') {
      fetchPost(params, function (res) { cb(res || { status: 'error', message: 'प्रतिसाद मिळाला नाही' }); });
    } else {
      apiGet_(params, cb);
    }
  }

  function injectStyles_() {
    if (document.getElementById('sgs-v32-styles')) return;
    var st = document.createElement('style');
    st.id = 'sgs-v32-styles';
    st.textContent = [
      '.v32-card{margin:14px 0;border:1px solid rgba(212,144,42,.38);border-radius:14px;overflow:hidden;background:rgba(15,29,56,.92);color:#f3ecd8}',
      '.v32-head{display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;padding:12px 14px;background:linear-gradient(135deg,rgba(26,42,74,.96),rgba(17,29,54,.96));border-bottom:1px solid rgba(212,144,42,.28)}',
      '.v32-head h2{margin:0;font-size:15.5px;color:#ffd67a}',
      '.v32-head p{margin:3px 0 0;font-size:12px;color:#c3d3ea}',
      '.v32-body{padding:12px 14px}',
      '.v32-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px}',
      '.v32-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin-bottom:10px}',
      '.v32-kpi{background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:8px 10px}',
      '.v32-kpi .lbl{font-size:11px;color:#b8cbe6}',
      '.v32-kpi .val{font-size:17px;font-weight:700;color:#ffd67a;margin-top:2px}',
      '.v32-tbl-wrap{overflow-x:auto;border:1px solid rgba(255,255,255,.14);border-radius:10px}',
      '.v32-tbl{width:100%;border-collapse:collapse;font-size:12.5px;min-width:740px}',
      '.v32-tbl th,.v32-tbl td{padding:7px 6px;border:1px solid rgba(255,255,255,.14);text-align:center;white-space:nowrap}',
      '.v32-tbl thead th{background:#18305a;color:#ffd67a;font-weight:700}',
      '.v32-tbl thead tr.sub th{background:#112445;color:#dce8fa;font-size:11.5px}',
      '.v32-tbl tbody tr:nth-child(even){background:rgba(255,255,255,.035)}',
      '.v32-tbl tr.pending td{color:#ffd27a;background:rgba(212,144,42,.08)}',
      '.v32-tbl tr.total td{background:#1a3668;color:#fff;font-weight:700;border-top:2px solid #d4902a}',
      '.v32-badge{display:inline-block;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700}',
      '.v32-ok{background:rgba(27,127,75,.28);color:#8df0b5;border:1px solid rgba(141,240,181,.35)}',
      '.v32-warn{background:rgba(212,144,42,.24);color:#ffd67a;border:1px solid rgba(255,214,122,.4)}',
      '.v32-off{background:rgba(190,45,45,.24);color:#ffb0b0;border:1px solid rgba(255,150,150,.35)}',
      '.v32-list{max-height:280px;overflow-y:auto;border:1px solid rgba(255,255,255,.14);border-radius:10px;padding:6px;background:rgba(9,18,36,.55)}',
      '.v32-item{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 8px;border-bottom:1px solid rgba(255,255,255,.07);font-size:12.5px}',
      '.v32-item:last-child{border-bottom:none}',
      '.v32-msg{font-size:12.5px;margin-top:8px;min-height:18px}',
      '.v32-in{padding:7px 9px;border-radius:8px;border:1px solid rgba(255,255,255,.24);background:rgba(10,20,40,.75);color:#fff;font-family:inherit;font-size:13px}'
    ].join('\n');
    document.head.appendChild(st);
  }

  function setMsg_(id, txt, kind) {
    var el = document.getElementById(id);
    if (!el) return;
    el.textContent = txt || '';
    el.style.color = kind === 'err' ? '#ff9d9d' : (kind === 'ok' ? '#8df0b5' : '#ffe082');
  }

  /* -------------------------------------------------------------------
   * 1. संपूर्ण शाळेचा दैनंदिन हजेरी गोषवारा (हजेरी विश्लेषण)
   * ------------------------------------------------------------------- */
  function mountSchoolDailyAtt_() {
    var page = document.getElementById('pg-attanalytics');
    if (!page || document.getElementById('v32SchoolDailyAttCard')) return;
    var card = document.createElement('div');
    card.id = 'v32SchoolDailyAttCard';
    card.className = 'v32-card';
    card.innerHTML = [
      '<div class="v32-head">',
      '  <div>',
      '    <h2>🏫 संपूर्ण शाळेचा दैनंदिन हजेरी गोषवारा (V34)</h2>',
      '    <p>दिनांक • वर्ग / तुकडी • इयत्तानिहाय एकूण • पटावरील / हजर / गैरहजर (<b>मुली / मुले / एकूण</b>)</p>',
      '  </div>',
      '  <div class="v32-row" style="margin:0">',
      '    <button type="button" class="btn btn-green btn-sm" id="v32AttPdfBtn" onclick="window.sgsV32.printDailyAtt()">📥 A4 उभे PDF / प्रिंट</button>',
      '    <button type="button" class="btn btn-blue btn-sm" id="v32AttShareBtn" onclick="window.sgsV32.shareDailyAtt()">📲 शेअर सारांश</button>',
      '  </div>',
      '</div>',
      '<div class="v32-body">',
      '  <div class="v32-row">',
      '    <button type="button" class="btn btn-gray btn-sm" onclick="window.sgsV32.shiftAttDate(-1)">◀ मागील दिवस</button>',
      '    <input type="date" id="v32AttDate" class="v32-in" value="' + esc_(_state.attDate) + '" onchange="window.sgsV32.setAttDate(this.value)">',
      '    <button type="button" class="btn btn-gray btn-sm" onclick="window.sgsV32.shiftAttDate(1)">पुढील दिवस ▶</button>',
      '    <button type="button" class="btn btn-gold btn-sm" onclick="window.sgsV32.loadDailyAtt()">🔄 Refresh</button>',
      '  </div>',
      '  <div id="v32AttKpis" class="v32-kpis"></div>',
      '  <div id="v32AttStatus" class="v32-msg"></div>',
      '  <div id="v32AttTableWrap" class="v32-tbl-wrap" style="margin-top:8px"></div>',
      '</div>'
    ].join('');
    var titleEl = page.querySelector('.sec-title');
    if (titleEl && titleEl.nextSibling) {
      page.insertBefore(card, titleEl.nextSibling);
    } else {
      page.insertBefore(card, page.firstChild);
    }
  }

  function loadDailyAtt_() {
    if (!isMasterOrClerk_()) return;
    var dateEl = document.getElementById('v32AttDate');
    if (dateEl && dateEl.value) _state.attDate = dateEl.value;
    setMsg_('v32AttStatus', '⏳ ' + fmtDateMr_(_state.attDate) + ' रोजीचा हजेरी गोषवारा लोड होत आहे...', 'info');
    apiGet_({ action: 'getSchoolDailyAttendance', date: _state.attDate }, function (res) {
      if (!res || res.status !== 'ok') {
        setMsg_('v32AttStatus', '❌ ' + ((res && res.message) || 'डेटा मिळाला नाही (Code.gs V31/V32 तपासा).'), 'err');
        return;
      }
      _state.attData = res;
      renderDailyAtt_(res);
    });
  }

  function renderDailyAtt_(res) {
    var rows = Array.isArray(res.rows) ? res.rows : [];
    var t = res.totals || {};
    var dt = fmtDateMr_(res.date || _state.attDate);
    var markedCls = t.markedClasses || 0;
    var totalCls = t.totalClasses || rows.length;
    var pct = (t.markedEnrolledTotal > 0)
      ? ((t.presentTotal * 100) / t.markedEnrolledTotal).toFixed(1) + '%'
      : '—';

    var kpiEl = document.getElementById('v32AttKpis');
    if (kpiEl) {
      kpiEl.innerHTML = [
        '<div class="v32-kpi"><div class="lbl">दिनांक</div><div class="val" style="font-size:15px">' + esc_(dt) + (res.isSunday ? ' (रविवार)' : '') + '</div></div>',
        '<div class="v32-kpi"><div class="lbl">नोंदलेले वर्ग</div><div class="val">' + markedCls + ' / ' + totalCls + '</div></div>',
        '<div class="v32-kpi"><div class="lbl">पटावरील एकूण</div><div class="val">' + (t.enrolledTotal || 0) + '</div></div>',
        '<div class="v32-kpi"><div class="lbl">हजर (मुली ' + (t.presentGirls || 0) + ' • मुले ' + (t.presentBoys || 0) + ')</div><div class="val" style="color:#8df0b5">' + (t.presentTotal || 0) + ' (' + pct + ')</div></div>',
        '<div class="v32-kpi"><div class="lbl">गैरहजर (मुली ' + (t.absentGirls || 0) + ' • मुले ' + (t.absentBoys || 0) + ')</div><div class="val" style="color:#ff9d9d">' + (t.absentTotal || 0) + '</div></div>'
      ].join('');
    }

    function buildAttLinesLocal_(list) {
      var out = [];
      var idx = 0;
      while (idx < list.length) {
        var iy = list[idx].iyatta;
        var grp = [];
        while (idx < list.length && list[idx].iyatta === iy) {
          grp.push(list[idx]);
          out.push({ type: 'div', r: list[idx] });
          idx++;
        }
        var eg = 0, eb = 0, et = 0, pg = 0, pb = 0, pt = 0, ag = 0, ab = 0, at = 0, mk = 0;
        grp.forEach(function (g) {
          eg += g.enrolledGirls || 0; eb += g.enrolledBoys || 0; et += g.enrolledTotal || 0;
          if (g.marked) {
            mk++;
            pg += g.presentGirls || 0; pb += g.presentBoys || 0; pt += g.presentTotal || 0;
            ag += g.absentGirls || 0; ab += g.absentBoys || 0; at += g.absentTotal || 0;
          }
        });
        out.push({
          type: 'subtotal',
          label: (CLASS_MR[iy] || iy) + ' एकूण',
          markedCount: mk,
          totalCount: grp.length,
          enrolledGirls: eg, enrolledBoys: eb, enrolledTotal: et,
          presentGirls: pg, presentBoys: pb, presentTotal: pt,
          absentGirls: ag, absentBoys: ab, absentTotal: at
        });
      }
      return out;
    }
    _state.lastBuildAttLines = buildAttLinesLocal_;

    var lines = buildAttLinesLocal_(rows);
    var bodyRows = lines.map(function (ln) {
      if (ln.type === 'subtotal') {
        var subNote = ln.markedCount < ln.totalCount ? ' <small style="opacity:.75">(' + ln.markedCount + '/' + ln.totalCount + ')</small>' : '';
        return '<tr style="background:#3a3216;font-weight:700;border-top:1.5px solid #d4902a;border-bottom:1.5px solid #d4902a">'
          + '<td>' + esc_(dt) + '</td>'
          + '<td style="text-align:left;color:#ffe082">' + esc_(ln.label) + subNote + '</td>'
          + '<td style="color:#ffe082">' + ln.enrolledGirls + '</td><td style="color:#ffe082">' + ln.enrolledBoys + '</td><td style="color:#ffd54f"><b>' + ln.enrolledTotal + '</b></td>'
          + (ln.markedCount > 0
              ? ('<td style="color:#8df0b5">' + ln.presentGirls + '</td><td style="color:#8df0b5">' + ln.presentBoys + '</td><td style="color:#8df0b5"><b>' + ln.presentTotal + '</b></td>'
                + '<td style="color:#ff9d9d">' + ln.absentGirls + '</td><td style="color:#ff9d9d">' + ln.absentBoys + '</td><td style="color:#ff9d9d"><b>' + ln.absentTotal + '</b></td>')
              : '<td>—</td><td>—</td><td>—</td><td>—</td><td>—</td><td>—</td>')
          + '</tr>';
      }
      var r = ln.r;
      var clsName = (CLASS_MR[r.iyatta] || r.iyatta) + (r.tukdi ? (' ' + r.tukdi) : '');
      if (!r.marked) {
        return '<tr class="pending">'
          + '<td>' + esc_(dt) + '</td>'
          + '<td style="text-align:left;font-weight:700">' + esc_(clsName) + ' <span class="v32-badge v32-warn">हजेरी बाकी</span></td>'
          + '<td>' + r.enrolledGirls + '</td><td>' + r.enrolledBoys + '</td><td><b>' + r.enrolledTotal + '</b></td>'
          + '<td>—</td><td>—</td><td>—</td>'
          + '<td>—</td><td>—</td><td>—</td>'
          + '</tr>';
      }
      return '<tr>'
        + '<td>' + esc_(dt) + '</td>'
        + '<td style="text-align:left;font-weight:700">' + esc_(clsName) + '</td>'
        + '<td>' + r.enrolledGirls + '</td><td>' + r.enrolledBoys + '</td><td><b>' + r.enrolledTotal + '</b></td>'
        + '<td style="color:#8df0b5">' + r.presentGirls + '</td><td style="color:#8df0b5">' + r.presentBoys + '</td><td style="color:#8df0b5"><b>' + r.presentTotal + '</b></td>'
        + '<td style="color:#ff9d9d">' + r.absentGirls + '</td><td style="color:#ff9d9d">' + r.absentBoys + '</td><td style="color:#ff9d9d"><b>' + r.absentTotal + '</b></td>'
        + '</tr>';
    }).join('');

    var totalRow = '<tr class="total">'
      + '<td>' + esc_(dt) + '</td>'
      + '<td style="text-align:left">एकूण शाळा (' + markedCls + '/' + totalCls + ' वर्ग)</td>'
      + '<td>' + (t.enrolledGirls || 0) + '</td><td>' + (t.enrolledBoys || 0) + '</td><td>' + (t.enrolledTotal || 0) + '</td>'
      + '<td>' + (t.presentGirls || 0) + '</td><td>' + (t.presentBoys || 0) + '</td><td>' + (t.presentTotal || 0) + '</td>'
      + '<td>' + (t.absentGirls || 0) + '</td><td>' + (t.absentBoys || 0) + '</td><td>' + (t.absentTotal || 0) + '</td>'
      + '</tr>';

    var wrap = document.getElementById('v32AttTableWrap');
    if (wrap) {
      wrap.innerHTML = '<table class="v32-tbl">'
        + '<thead>'
        + '<tr>'
        + '<th rowspan="2">दिनांक</th>'
        + '<th rowspan="2">वर्ग / तुकडी</th>'
        + '<th colspan="3">पटावरील विद्यार्थी संख्या</th>'
        + '<th colspan="3">हजर विद्यार्थी संख्या</th>'
        + '<th colspan="3">गैरहजर विद्यार्थी संख्या</th>'
        + '</tr>'
        + '<tr class="sub">'
        + '<th>मुली</th><th>मुले</th><th>एकूण</th>'
        + '<th>मुली</th><th>मुले</th><th>एकूण</th>'
        + '<th>मुली</th><th>मुले</th><th>एकूण</th>'
        + '</tr>'
        + '</thead>'
        + '<tbody>' + (bodyRows || '<tr><td colspan="11">कोणतीही नोंद आढळली नाही.</td></tr>') + (rows.length ? totalRow : '') + '</tbody>'
        + '</table>';
    }
    setMsg_('v32AttStatus', '✅ अद्ययावत: ' + dt + ' • ' + markedCls + ' / ' + totalCls + ' वर्ग भरलेले आहेत.', 'ok');
  }

  function buildAttShareText_() {
    var d = _state.attData;
    if (!d) return '';
    var dt = fmtDateMr_(d.date || _state.attDate);
    var t = d.totals || {};
    var lines = [
      'श्री.गो.से.हायस्कूल, पाचोरा',
      'संपूर्ण शाळेचा दैनिक हजेरी गोषवारा — ' + dt,
      '--------------------------------',
      'वर्ग/तुकडी | पट (मुली/मुले/एकूण) | हजर | गैरहजर'
    ];
    var grouped = _state.lastBuildAttLines ? _state.lastBuildAttLines(d.rows || []) : (d.rows || []).map(function (r) { return { type: 'div', r: r }; });
    grouped.forEach(function (ln) {
      if (ln.type === 'subtotal') {
        if (ln.markedCount > 0) {
          lines.push('▶ ' + ln.label + ' | ' + ln.enrolledGirls + '/' + ln.enrolledBoys + '/' + ln.enrolledTotal + ' | '
            + ln.presentGirls + '/' + ln.presentBoys + '/' + ln.presentTotal + ' | '
            + ln.absentGirls + '/' + ln.absentBoys + '/' + ln.absentTotal);
        } else {
          lines.push('▶ ' + ln.label + ' | ' + ln.enrolledGirls + '/' + ln.enrolledBoys + '/' + ln.enrolledTotal + ' | हजेरी बाकी | —');
        }
        lines.push('');
        return;
      }
      var r = ln.r;
      var cls = (CLASS_MR[r.iyatta] || r.iyatta) + (r.tukdi ? (' ' + r.tukdi) : '');
      if (!r.marked) {
        lines.push(cls + ' | ' + r.enrolledGirls + '/' + r.enrolledBoys + '/' + r.enrolledTotal + ' | हजेरी बाकी | —');
      } else {
        lines.push(cls + ' | ' + r.enrolledGirls + '/' + r.enrolledBoys + '/' + r.enrolledTotal + ' | '
          + r.presentGirls + '/' + r.presentBoys + '/' + r.presentTotal + ' | '
          + r.absentGirls + '/' + r.absentBoys + '/' + r.absentTotal);
      }
    });
    lines.push('--------------------------------');
    lines.push('एकूण शाळा (' + (t.markedClasses || 0) + '/' + (t.totalClasses || 0) + ' वर्ग):');
    lines.push('पटावरील: मुली ' + (t.enrolledGirls || 0) + ', मुले ' + (t.enrolledBoys || 0) + ', एकूण ' + (t.enrolledTotal || 0));
    lines.push('हजर: मुली ' + (t.presentGirls || 0) + ', मुले ' + (t.presentBoys || 0) + ', एकूण ' + (t.presentTotal || 0));
    lines.push('गैरहजर: मुली ' + (t.absentGirls || 0) + ', मुले ' + (t.absentBoys || 0) + ', एकूण ' + (t.absentTotal || 0));
    return lines.join('\n');
  }

  function shareDailyAtt_() {
    var txt = buildAttShareText_();
    if (!txt) { setMsg_('v32AttStatus', 'आधी हजेरी गोषवारा लोड करा.', 'err'); return; }
    if (navigator.share) {
      navigator.share({ title: 'दैनिक हजेरी गोषवारा', text: txt }).catch(function () {});
    } else {
      window.open('https://wa.me/?text=' + encodeURIComponent(txt), '_blank', 'noopener');
    }
  }

  function printDailyAtt_() {
    var d = _state.attData;
    if (!d) { setMsg_('v32AttStatus', 'आधी हजेरी गोषवारा लोड करा.', 'err'); return; }
    var dt = fmtDateMr_(d.date || _state.attDate);
    var t = d.totals || {};
    var grouped = _state.lastBuildAttLines ? _state.lastBuildAttLines(d.rows || []) : (d.rows || []).map(function (r) { return { type: 'div', r: r }; });
    var rowsHtml = grouped.map(function (ln) {
      if (ln.type === 'subtotal') {
        var subCnt = ln.markedCount < ln.totalCount ? ' (' + ln.markedCount + '/' + ln.totalCount + ')' : '';
        return '<tr style="background:#fef3c7;font-weight:700">'
          + '<td>' + esc_(dt) + '</td>'
          + '<td style="text-align:left;color:#1a2a4a">' + esc_(ln.label + subCnt) + '</td>'
          + '<td>' + ln.enrolledGirls + '</td><td>' + ln.enrolledBoys + '</td><td>' + ln.enrolledTotal + '</td>'
          + (ln.markedCount > 0
              ? ('<td style="color:#1b7f4b">' + ln.presentGirls + '</td><td style="color:#1b7f4b">' + ln.presentBoys + '</td><td style="color:#1b7f4b">' + ln.presentTotal + '</td>'
                + '<td style="color:#9f1239">' + ln.absentGirls + '</td><td style="color:#9f1239">' + ln.absentBoys + '</td><td style="color:#9f1239">' + ln.absentTotal + '</td>')
              : '<td>—</td><td>—</td><td>—</td><td>—</td><td>—</td><td>—</td>')
          + '</tr>';
      }
      var r = ln.r;
      var cls = (CLASS_MR[r.iyatta] || r.iyatta) + (r.tukdi ? (' ' + r.tukdi) : '');
      if (!r.marked) {
        return '<tr style="background:#fff8e1"><td>' + esc_(dt) + '</td><td style="text-align:left"><b>' + esc_(cls) + '</b> (बाकी)</td>'
          + '<td>' + r.enrolledGirls + '</td><td>' + r.enrolledBoys + '</td><td><b>' + r.enrolledTotal + '</b></td>'
          + '<td>—</td><td>—</td><td>—</td><td>—</td><td>—</td><td>—</td></tr>';
      }
      return '<tr><td>' + esc_(dt) + '</td><td style="text-align:left"><b>' + esc_(cls) + '</b></td>'
        + '<td>' + r.enrolledGirls + '</td><td>' + r.enrolledBoys + '</td><td><b>' + r.enrolledTotal + '</b></td>'
        + '<td>' + r.presentGirls + '</td><td>' + r.presentBoys + '</td><td><b>' + r.presentTotal + '</b></td>'
        + '<td>' + r.absentGirls + '</td><td>' + r.absentBoys + '</td><td><b>' + r.absentTotal + '</b></td></tr>';
    }).join('');
    rowsHtml += '<tr style="background:#1a2a4a;color:#fff;font-weight:700"><td>' + esc_(dt) + '</td><td style="text-align:left">एकूण शाळा (' + (t.markedClasses || 0) + '/' + (t.totalClasses || 0) + ')</td>'
      + '<td>' + (t.enrolledGirls || 0) + '</td><td>' + (t.enrolledBoys || 0) + '</td><td>' + (t.enrolledTotal || 0) + '</td>'
      + '<td>' + (t.presentGirls || 0) + '</td><td>' + (t.presentBoys || 0) + '</td><td>' + (t.presentTotal || 0) + '</td>'
      + '<td>' + (t.absentGirls || 0) + '</td><td>' + (t.absentBoys || 0) + '</td><td>' + (t.absentTotal || 0) + '</td></tr>';

    var win = window.open('', '_blank', 'width=794,height=1050');
    if (!win) { setMsg_('v32AttStatus', 'पॉप-अप ब्लॉक झाले आहे — कृपया Allow करा.', 'err'); return; }
    win.document.write('<!doctype html><html lang="mr"><head><meta charset="utf-8"><title>दैनिक हजेरी गोषवारा - ' + esc_(dt) + '</title>'
      + '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Serif+Devanagari:wght@400;600;700&display=swap">'
      + '<style>@page{size:A4 portrait;margin:8mm}body{font-family:"Noto Serif Devanagari",serif;color:#111;margin:0}'
      + 'h1{text-align:center;font-size:15px;margin:0 0 2px;color:#1a2a4a}h2{text-align:center;font-size:12px;margin:0 0 8px;color:#444}'
      + 'table{width:100%;border-collapse:collapse;font-size:9.8px}th,td{border:1px solid #333;padding:3.5px 2px;text-align:center}'
      + 'thead th{background:#1a2a4a;color:#fff}thead tr.sub th{background:#e2e8f0;color:#111}</style></head><body>'
      + '<h1>श्री.गोविंदराम सेक्सरिया हायस्कूल, पाचोरा (UDISE: 27031201718)</h1>'
      + '<h2>संपूर्ण शाळेचा दैनिक हजेरी गोषवारा — दिनांक: ' + esc_(dt) + '</h2>'
      + '<table><thead><tr><th rowspan="2" style="width:66px">दिनांक</th><th rowspan="2" style="width:94px">वर्ग / तुकडी</th>'
      + '<th colspan="3">पटावरील विद्यार्थी</th><th colspan="3">हजर विद्यार्थी</th><th colspan="3">गैरहजर विद्यार्थी</th></tr>'
      + '<tr class="sub"><th>मुली</th><th>मुले</th><th>एकूण</th><th>मुली</th><th>मुले</th><th>एकूण</th><th>मुली</th><th>मुले</th><th>एकूण</th></tr></thead>'
      + '<tbody>' + rowsHtml + '</tbody></table>'
      + '<p style="margin-top:22px;display:flex;justify-content:space-between;font-size:11px"><span>पर्यवेक्षक स्वाक्षरी</span><span>मुख्याध्यापक स्वाक्षरी</span></p>'
      + '<script>window.onload=function(){window.print();}</script></body></html>');
    win.document.close();
  }

  /* -------------------------------------------------------------------
   * 2. मेंटेनन्स कार्ड्स (बल्क तुकडी बदल, शिफ्ट रिमाइंडर, प्रमाणपत्र Push, अपडेट, डिव्हाइस)
   * ------------------------------------------------------------------- */
  function mountMaintCards_() {
    var page = document.getElementById('pg-maintenance');
    if (!page || document.getElementById('v32MaintSuite')) return;
    var suite = document.createElement('div');
    suite.id = 'v32MaintSuite';
    suite.innerHTML = [
      // बल्क तुकडी बदल
      '<div class="v32-card" id="v32BulkDivCard">',
      '  <div class="v32-head"><div><h2>🔁 बल्क तुकडी बदल (एकाच वेळी अनेक विद्यार्थी)</h2><p>फक्त Super Master व Master यांच्यासाठी सुरक्षित बॅच तुकडी बदल सुविधा</p></div></div>',
      '  <div class="v32-body">',
      '    <div class="v32-row">',
      '      <select id="v32BulkClass" class="v32-in" onchange="window.sgsV32.renderBulkStudents()">'
               + CLASSES.map(function (c) { return '<option value="' + c + '">' + CLASS_MR[c] + ' (' + c + ')</option>'; }).join('') + '</select>',
      '      <select id="v32BulkCurDiv" class="v32-in" onchange="window.sgsV32.renderBulkStudents()"><option value="">सर्व तुकड्या</option>'
               + DIVS.map(function (d) { return '<option value="' + d + '">सध्याची: ' + d + '</option>'; }).join('') + '</select>',
      '      <input id="v32BulkSearch" class="v32-in" placeholder="🔍 नाव किंवा Reg No..." oninput="window.sgsV32.renderBulkStudents()" style="flex:1;min-width:160px">',
      '      <button type="button" class="btn btn-blue btn-sm" onclick="window.sgsV32.reloadBulkCache()">🔄 यादी रिफ्रेश</button>',
      '    </div>',
      '    <div class="v32-row">',
      '      <button type="button" class="btn btn-gray btn-sm" onclick="window.sgsV32.bulkSelectVisible(true)">✅ सर्व निवडा</button>',
      '      <button type="button" class="btn btn-gray btn-sm" onclick="window.sgsV32.bulkSelectVisible(false)">✖ निवड काढा</button>',
      '      <span id="v32BulkCount" style="font-size:12.5px;color:#ffd67a;font-weight:700">निवडलेले: 0</span>',
      '      <select id="v32BulkTargetDiv" class="v32-in"><option value="">-- नवीन तुकडी --</option>'
               + DIVS.map(function (d) { return '<option value="' + d + '">नवीन: ' + d + '</option>'; }).join('') + '</select>',
      '      <button type="button" class="btn btn-gold btn-sm" id="v32BulkSaveBtn" onclick="window.sgsV32.saveBulkDiv()">💾 निवडलेल्यांची तुकडी बदला</button>',
      '    </div>',
      '    <div id="v32BulkList" class="v32-list">विद्यार्थी यादी लोड होत आहे...</div>',
      '    <div id="v32BulkStatus" class="v32-msg"></div>',
      '  </div>',
      '</div>',

      // शाळा शिफ्ट मॅनेजमेंट + शिफ्टनिहाय हजेरी रिमाइंडर
      '<div class="v32-card" id="v32ShiftPushCard">',
      '  <div class="v32-head"><div><h2>⏰ शाळा शिफ्ट मॅनेजमेंट व हजेरी रिमाइंडर</h2><p>शाळा दोन शिफ्टमध्ये असल्यास सकाळ व दुपार सत्राचे वर्ग निवडा आणि बाकी वर्गांना Push सूचना पाठवा</p></div>',
      '    <button type="button" class="btn btn-blue btn-sm" onclick="window.sgsV32.loadShiftConfig();window.sgsV32.loadShiftClasses()">🔄 स्थिती पहा</button></div>',
      '  <div class="v32-body">',
      '    <div style="background:rgba(212,144,42,.10);border:1px solid rgba(212,144,42,.40);border-radius:10px;padding:10px;margin-bottom:12px">',
      '      <label style="display:flex;align-items:center;gap:8px;font-weight:700;cursor:pointer;margin-bottom:8px">',
      '        <input type="checkbox" id="v32TwoShiftToggle" onchange="window.sgsV32.onShiftToggle()"> शाळा दोन शिफ्ट (सत्र) मध्ये आहे का?',
      '      </label>',
      '      <div id="v32ShiftClassesBox" style="display:none">',
      '        <div style="font-size:12px;color:#ffd67a;font-weight:700;margin:6px 0 4px">🌅 सकाळ सत्रातील वर्ग निवडा:</div>',
      '        <div class="v32-row" id="v32MorningClsRow">'
                 + CLASSES.map(function (c) { return '<label style="display:inline-flex;align-items:center;gap:4px;font-size:12.5px;background:#13213d;padding:4px 8px;border-radius:8px;cursor:pointer"><input type="checkbox" data-shift="morning" value="' + c + '" onchange="window.sgsV32.onShiftClassPick(\'morning\',\'' + c + '\',this.checked)"> ' + CLASS_MR[c] + '</label>'; }).join('')
                 + '</div>',
      '        <div style="font-size:12px;color:#ffd67a;font-weight:700;margin:8px 0 4px">☀️ दुपार सत्रातील वर्ग निवडा:</div>',
      '        <div class="v32-row" id="v32AfternoonClsRow">'
                 + CLASSES.map(function (c) { return '<label style="display:inline-flex;align-items:center;gap:4px;font-size:12.5px;background:#13213d;padding:4px 8px;border-radius:8px;cursor:pointer"><input type="checkbox" data-shift="afternoon" value="' + c + '" onchange="window.sgsV32.onShiftClassPick(\'afternoon\',\'' + c + '\',this.checked)"> ' + CLASS_MR[c] + '</label>'; }).join('')
                 + '</div>',
      '      </div>',
      '      <div class="v32-row" style="margin:8px 0 0">',
      '        <button type="button" class="btn btn-green btn-sm" onclick="window.sgsV32.saveShiftConfig()">💾 शिफ्ट सेटिंग जतन करा</button>',
      '      </div>',
      '      <div id="v32ShiftCfgStatus" class="v32-msg"></div>',
      '    </div>',
      '    <div class="v32-row">',
      '      <input type="date" id="v32ShiftDate" class="v32-in" value="' + esc_(_state.shiftDate) + '" onchange="window.sgsV32.loadShiftClasses()">',
      '      <button type="button" class="btn btn-gray btn-sm" id="v32ShiftPresetMorning" style="display:none" onclick="window.sgsV32.pickShiftPreset(\'morning\')">🌅 सकाळ सत्र</button>',
      '      <button type="button" class="btn btn-gray btn-sm" id="v32ShiftPresetAfternoon" style="display:none" onclick="window.sgsV32.pickShiftPreset(\'afternoon\')">☀️ दुपार सत्र</button>',
      '      <button type="button" class="btn btn-gray btn-sm" onclick="window.sgsV32.pickShiftPreset(\'pending\')">⏳ सर्व बाकी वर्ग</button>',
      '    </div>',
      '    <div id="v32ShiftList" class="v32-list">वर "🔄 स्थिती पहा" दाबा.</div>',
      '    <div class="v32-row" style="margin-top:10px">',
      '      <input id="v32ShiftTitle" class="v32-in" style="flex:1;min-width:200px" value="⏰ आजची हजेरी भरायची बाकी आहे!">',
      '    </div>',
      '    <textarea id="v32ShiftMsg" class="v32-in" rows="2" style="width:100%;box-sizing:border-box">{CLASS} ची {DATE} रोजीची हजेरी अद्याप भरायची बाकी आहे. कृपया लवकरात लवकर अ‍ॅपवर हजेरी नोंदवा. — श्री.गो.से.हायस्कूल, पाचोरा</textarea>',
      '    <div class="v32-row" style="margin-top:8px">',
      '      <button type="button" class="btn btn-gold" onclick="window.sgsV32.sendShiftPush()">📨 निवडलेल्या वर्गांना रिमाइंडर पाठवा</button>',
      '    </div>',
      '    <div id="v32ShiftStatus" class="v32-msg"></div>',
      '  </div>',
      '</div>',

      // प्रमाणपत्र Push चालू/बंद (Super only edit)
      '<div class="v32-card" id="v32CertPushCard">',
      '  <div class="v32-head"><div><h2>📄 बोनाफाईड / उपस्थिती प्रमाणपत्र Push नियंत्रण</h2><p>चालू किंवा बंद करण्याचे अधिकार फक्त Super User यांनाच आहेत</p></div>',
      '    <button type="button" class="btn btn-blue btn-sm" onclick="window.sgsV32.loadCertPush()">🔄 तपासा</button></div>',
      '  <div class="v32-body">',
      '    <div class="v32-row" style="gap:18px">',
      '      <label style="display:flex;align-items:center;gap:6px"><input type="checkbox" id="v32CertBf"> बोनाफाईड दिल्याचे Notification</label>',
      '      <label style="display:flex;align-items:center;gap:6px"><input type="checkbox" id="v32CertAt"> उपस्थिती प्रमाणपत्र दिल्याचे Notification</label>',
      '      <button type="button" class="btn btn-gold btn-sm" id="v32CertSaveBtn" onclick="window.sgsV32.saveCertPush()">💾 जतन करा</button>',
      '    </div>',
      '    <div id="v32CertStatus" class="v32-msg"></div>',
      '  </div>',
      '</div>',

      // इन-ॲप अपडेट सूचना नियंत्रण (Super only edit)
      '<div class="v32-card" id="v32UpdCfgCard">',
      '  <div class="v32-head"><div><h2>🚀 इन-ॲप अपडेट सूचना नियंत्रण (Android / Web)</h2><p>नवीन व्हर्जन प्रसिद्ध झाल्यावर सर्व शिक्षकांना अपडेट सूचना दाखवा (फक्त Super User)</p></div>',
      '    <button type="button" class="btn btn-blue btn-sm" onclick="window.sgsV32.loadUpdCfg()">🔄 लोड करा</button></div>',
      '  <div class="v32-body">',
      '    <div class="v32-row">',
      '      <input id="v32UpdName" class="v32-in" placeholder="उदा. V32" style="width:120px">',
      '      <input id="v32UpdCode" type="number" class="v32-in" placeholder="उदा. 3200" style="width:130px">',
      '      <label style="display:flex;align-items:center;gap:6px"><input type="checkbox" id="v32UpdForce"> सक्तीचे अपडेट (Force)</label>',
      '    </div>',
      '    <div class="v32-row"><input id="v32UpdUrl" class="v32-in" placeholder="Play Store URL" style="width:100%"></div>',
      '    <div class="v32-row"><textarea id="v32UpdMsg" class="v32-in" rows="2" placeholder="मराठीत अपडेट संदेश..." style="width:100%;box-sizing:border-box"></textarea></div>',
      '    <button type="button" class="btn btn-gold btn-sm" id="v32UpdSaveBtn" onclick="window.sgsV32.saveUpdCfg()">💾 अपडेट सूचना जतन करा</button>',
      '    <div id="v32UpdStatus" class="v32-msg"></div>',
      '  </div>',
      '</div>',

      // नोंदणीकृत डिव्हाइस नियंत्रण (Super/Master: सर्व)
      '<div class="v32-card" id="v32MaintDevCard">',
      '  <div class="v32-head"><div><h2>📱 नोंदणीकृत डिव्हाइस नियंत्रण (सर्व कर्मचारी)</h2><p>हरवलेला किंवा जुना फोन तात्काळ निष्क्रिय (Revoke) करा</p></div>',
      '    <button type="button" class="btn btn-blue btn-sm" onclick="window.sgsV32.loadDevices(\'all\')">🔄 Refresh</button></div>',
      '  <div class="v32-body">',
      '    <div id="v32DevAllStats" class="v32-kpis"></div>',
      '    <div id="v32DevAllList" class="v32-list">लोड होत आहे...</div>',
      '    <div id="v32DevAllStatus" class="v32-msg"></div>',
      '  </div>',
      '</div>'
    ].join('');
    page.appendChild(suite);
  }

  function mountSelfDevicesCard_() {
    var page = document.getElementById('pg-users');
    if (!page || document.getElementById('v32SelfDevCard')) return;
    var card = document.createElement('div');
    card.id = 'v32SelfDevCard';
    card.className = 'v32-card';
    card.innerHTML = [
      '<div class="v32-head"><div><h2>📱 माझे नोंदणीकृत डिव्हाइस</h2><p>तुमच्या खात्याशी जोडलेले फोन / ब्राउझर तपासा किंवा निष्क्रिय करा</p></div>',
      '  <button type="button" class="btn btn-blue btn-sm" onclick="window.sgsV32.loadDevices(\'self\')">🔄 Refresh</button></div>',
      '<div class="v32-body">',
      '  <div id="v32DevSelfList" class="v32-list">लोड होत आहे...</div>',
      '  <div id="v32DevSelfStatus" class="v32-msg"></div>',
      '</div>'
    ].join('');
    page.appendChild(card);
  }

  function filteredBulkStudents_() {
    var pool = (typeof studentCache !== 'undefined' && studentCache && Array.isArray(studentCache.data))
      ? studentCache.data : [];
    var cls = (document.getElementById('v32BulkClass') || {}).value || '5th';
    var div = (document.getElementById('v32BulkCurDiv') || {}).value || '';
    var q = ((document.getElementById('v32BulkSearch') || {}).value || '').trim().toLowerCase();
    return pool.filter(function (s) {
      if (!s || String(s.status || '').toUpperCase() === 'LEFT') return false;
      if (String(s.iyatta || '').trim() !== cls) return false;
      if (div && String(s.tukdi || '').trim() !== div) return false;
      if (q) {
        var hay = (String(s.firstName || '') + ' ' + String(s.regNo || '') + ' ' + String(s.fullName || '')).toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    }).sort(function (a, b) {
      return (parseInt(a.rollNo, 10) || 9999) - (parseInt(b.rollNo, 10) || 9999);
    });
  }

  function renderBulkStudents_() {
    var el = document.getElementById('v32BulkList');
    if (!el) return;
    var list = filteredBulkStudents_();
    var selCount = Object.keys(_state.bulkSel).filter(function (k) { return _state.bulkSel[k]; }).length;
    var cEl = document.getElementById('v32BulkCount');
    if (cEl) cEl.textContent = 'निवडलेले: ' + selCount;
    if (!list.length) {
      el.innerHTML = '<div style="padding:10px;color:#b8cbe6">या वर्गात विद्यार्थी आढळले नाहीत (वरील "🔄 यादी रिफ्रेश" दाबा).</div>';
      return;
    }
    el.innerHTML = list.map(function (s) {
      var rg = String(s.regNo || '').trim();
      var chk = _state.bulkSel[rg] ? 'checked' : '';
      return '<label class="v32-item" style="cursor:pointer">'
        + '<span><input type="checkbox" ' + chk + ' onchange="window.sgsV32.toggleBulk(\'' + esc_(rg) + '\', this.checked)"> '
        + '<b>' + esc_(s.firstName || s.fullName || '—') + '</b> <span style="opacity:.75">(Reg: ' + esc_(rg) + ')</span></span>'
        + '<span class="v32-badge v32-warn">तुकडी: ' + esc_(s.tukdi || '—') + '</span>'
        + '</label>';
    }).join('');
  }

  function saveBulkDiv_() {
    if (!isMasterOrSuper_()) {
      setMsg_('v32BulkStatus', '❌ फक्त Super Master व Master यांनाच हा अधिकार आहे.', 'err');
      return;
    }
    var regs = Object.keys(_state.bulkSel).filter(function (k) { return _state.bulkSel[k]; });
    var target = (document.getElementById('v32BulkTargetDiv') || {}).value || '';
    var cls = (document.getElementById('v32BulkClass') || {}).value || '';
    if (!regs.length) { setMsg_('v32BulkStatus', 'कृपया किमान एक विद्यार्थी निवडा.', 'err'); return; }
    if (!target) { setMsg_('v32BulkStatus', 'कृपया नवीन तुकडी निवडा.', 'err'); return; }
    if (!confirm(regs.length + ' विद्यार्थ्यांची तुकडी "' + target + '" मध्ये बदलायची का?')) return;

    setMsg_('v32BulkStatus', '⏳ तुकडी बदल जतन होत आहे...', 'info');
    apiPost_({
      action: 'bulkChangeDivision',
      regNos: JSON.stringify(regs),
      targetTukdi: target,
      expectedIyatta: cls
    }, function (res) {
      if (!res || (res.status !== 'ok' && res.mode !== 'bulk_updated' && res.mode !== 'bulk_unchanged')) {
        setMsg_('v32BulkStatus', '❌ ' + ((res && res.message) || 'अयशस्वी'), 'err');
        return;
      }
      var updatedRegs = (res.extra && Array.isArray(res.extra.updatedRegNos)) ? res.extra.updatedRegNos : [];
      if (typeof studentCache !== 'undefined' && studentCache && Array.isArray(studentCache.data)) {
        var updMap = {};
        updatedRegs.forEach(function (rg) { updMap[String(rg).toLowerCase()] = true; });
        studentCache.data.forEach(function (s) {
          if (s && updMap[String(s.regNo || '').toLowerCase()]) s.tukdi = target;
        });
      }
      _state.bulkSel = {};
      renderBulkStudents_();
      setMsg_('v32BulkStatus', res.message || ('✅ ' + updatedRegs.length + ' विद्यार्थी अपडेट झाले.'), 'ok');
    });
  }

  function loadShiftClasses_() {
    if (!isMasterOrSuper_()) return;
    var dt = (document.getElementById('v32ShiftDate') || {}).value || todayIso_();
    _state.shiftDate = dt;
    setMsg_('v32ShiftStatus', '⏳ वर्ग हजेरी स्थिती लोड होत आहे...', 'info');
    apiGet_({ action: 'getSchoolDailyAttendance', date: dt }, function (res) {
      if (!res || res.status !== 'ok') {
        setMsg_('v32ShiftStatus', '❌ ' + ((res && res.message) || 'माहिती मिळाली नाही.'), 'err');
        return;
      }
      _state.shiftRows = Array.isArray(res.rows) ? res.rows : [];
      _state.shiftSel = {};
      _state.shiftRows.forEach(function (r) {
        if (!r.marked) _state.shiftSel[r.iyatta + '|' + r.tukdi] = true;
      });
      renderShiftList_();
      setMsg_('v32ShiftStatus', '✅ ' + _state.shiftRows.length + ' वर्गांची स्थिती लोड झाली.', 'ok');
    });
  }

  function renderShiftList_() {
    var el = document.getElementById('v32ShiftList');
    if (!el) return;
    if (!_state.shiftRows.length) {
      el.innerHTML = '<div style="padding:10px;color:#b8cbe6">कोणतेही वर्ग सापडले नाहीत.</div>';
      return;
    }
    el.innerHTML = _state.shiftRows.map(function (r) {
      var k = r.iyatta + '|' + r.tukdi;
      var label = (CLASS_MR[r.iyatta] || r.iyatta) + (r.tukdi ? (' ' + r.tukdi) : '');
      var badge = r.marked
        ? '<span class="v32-badge v32-ok">✅ भरली</span>'
        : '<span class="v32-badge v32-warn">⏳ बाकी</span>';
      return '<label class="v32-item" style="cursor:pointer">'
        + '<span><input type="checkbox" ' + (_state.shiftSel[k] ? 'checked' : '')
        + ' onchange="window.sgsV32.toggleShift(\'' + esc_(k) + '\', this.checked)"> <b>' + esc_(label) + '</b></span>'
        + badge + '</label>';
    }).join('');
  }

  function applyShiftCfgUi_() {
    var cfg = _state.shiftCfg || { twoShiftEnabled: false, morningClasses: ['8th', '9th', '10th'], afternoonClasses: ['5th', '6th', '7th'] };
    var tgl = document.getElementById('v32TwoShiftToggle');
    if (tgl) tgl.checked = !!cfg.twoShiftEnabled;
    var box = document.getElementById('v32ShiftClassesBox');
    if (box) box.style.display = cfg.twoShiftEnabled ? 'block' : 'none';
    var pm = document.getElementById('v32ShiftPresetMorning');
    var pa = document.getElementById('v32ShiftPresetAfternoon');
    if (pm) pm.style.display = cfg.twoShiftEnabled ? '' : 'none';
    if (pa) pa.style.display = cfg.twoShiftEnabled ? '' : 'none';
    document.querySelectorAll('input[data-shift="morning"]').forEach(function (el) {
      el.checked = (cfg.morningClasses || []).indexOf(el.value) !== -1;
    });
    document.querySelectorAll('input[data-shift="afternoon"]').forEach(function (el) {
      el.checked = (cfg.afternoonClasses || []).indexOf(el.value) !== -1;
    });
  }

  function loadShiftConfig_() {
    apiGet_({ action: 'getSchoolShiftConfig' }, function (res) {
      if (!res || res.status !== 'ok') return;
      _state.shiftCfg = {
        twoShiftEnabled: !!res.twoShiftEnabled,
        morningClasses: Array.isArray(res.morningClasses) ? res.morningClasses : ['8th', '9th', '10th'],
        afternoonClasses: Array.isArray(res.afternoonClasses) ? res.afternoonClasses : ['5th', '6th', '7th']
      };
      applyShiftCfgUi_();
    });
  }

  function onShiftToggle_() {
    var tgl = document.getElementById('v32TwoShiftToggle');
    _state.shiftCfg.twoShiftEnabled = !!(tgl && tgl.checked);
    applyShiftCfgUi_();
  }

  function onShiftClassPick_(shift, cls, checked) {
    var m = (_state.shiftCfg.morningClasses || []).slice();
    var a = (_state.shiftCfg.afternoonClasses || []).slice();
    if (shift === 'morning') {
      m = m.filter(function (x) { return x !== cls; });
      if (checked) { m.push(cls); a = a.filter(function (x) { return x !== cls; }); }
    } else {
      a = a.filter(function (x) { return x !== cls; });
      if (checked) { a.push(cls); m = m.filter(function (x) { return x !== cls; }); }
    }
    _state.shiftCfg.morningClasses = m;
    _state.shiftCfg.afternoonClasses = a;
    applyShiftCfgUi_();
  }

  function saveShiftConfig_() {
    if (!isMasterOrSuper_()) { setMsg_('v32ShiftCfgStatus', '❌ फक्त Super Master व Master यांनाच अधिकार आहे.', 'err'); return; }
    var cfg = _state.shiftCfg;
    if (cfg.twoShiftEnabled && !(cfg.morningClasses || []).length && !(cfg.afternoonClasses || []).length) {
      setMsg_('v32ShiftCfgStatus', '⚠️ सकाळ किंवा दुपार सत्रासाठी किमान एक वर्ग निवडा.', 'err');
      return;
    }
    setMsg_('v32ShiftCfgStatus', '⏳ शिफ्ट सेटिंग जतन होत आहे...', 'info');
    apiPost_({
      action: 'saveSchoolShiftConfig',
      twoShiftEnabled: cfg.twoShiftEnabled ? '1' : '0',
      morningClasses: (cfg.morningClasses || []).join(','),
      afternoonClasses: (cfg.afternoonClasses || []).join(',')
    }, function (res) {
      if (!res || res.status !== 'ok') {
        setMsg_('v32ShiftCfgStatus', '❌ ' + ((res && res.message) || 'जतन झाले नाही.'), 'err');
        return;
      }
      setMsg_('v32ShiftCfgStatus', res.message || '✅ शिफ्ट सेटिंग जतन झाली!', 'ok');
    });
  }

  function pickShiftPreset_(mode) {
    _state.shiftSel = {};
    var cfg = _state.shiftCfg || { morningClasses: ['8th', '9th', '10th'], afternoonClasses: ['5th', '6th', '7th'] };
    if (mode === 'morning') _state.shiftLabel = 'शिफ्ट १ (सकाळ)';
    else if (mode === 'afternoon') _state.shiftLabel = 'शिफ्ट २ (दुपार)';
    else _state.shiftLabel = '';
    _state.shiftRows.forEach(function (r) {
      var k = r.iyatta + '|' + r.tukdi;
      if (mode === 'pending' && !r.marked) _state.shiftSel[k] = true;
      if (mode === 'morning' && !r.marked && (cfg.morningClasses || []).indexOf(r.iyatta) !== -1) _state.shiftSel[k] = true;
      if (mode === 'afternoon' && !r.marked && (cfg.afternoonClasses || []).indexOf(r.iyatta) !== -1) _state.shiftSel[k] = true;
    });
    renderShiftList_();
  }

  function sendShiftPush_() {
    if (!isMasterOrSuper_()) return;
    var classes = Object.keys(_state.shiftSel).filter(function (k) { return _state.shiftSel[k]; }).map(function (k) {
      var p = k.split('|');
      return { iyatta: p[0], tukdi: p[1] || '' };
    });
    if (!classes.length) { setMsg_('v32ShiftStatus', 'कृपया किमान एक वर्ग निवडा.', 'err'); return; }
    setMsg_('v32ShiftStatus', '⏳ Push रिमाइंडर पाठवत आहे...', 'info');
    apiPost_({
      action: 'sendPendingAttendancePush',
      date: _state.shiftDate,
      shiftLabel: _state.shiftLabel,
      classes: JSON.stringify(classes),
      title: (document.getElementById('v32ShiftTitle') || {}).value || '',
      message: (document.getElementById('v32ShiftMsg') || {}).value || ''
    }, function (res) {
      if (!res || res.status !== 'ok') {
        setMsg_('v32ShiftStatus', '❌ ' + ((res && res.message) || 'अयशस्वी'), 'err');
        return;
      }
      setMsg_('v32ShiftStatus', res.message || '✅ रिमाइंडर पाठवले!', 'ok');
    });
  }

  function loadCertPush_() {
    if (!isMasterOrSuper_()) return;
    apiGet_({ action: 'getCertPushConfig' }, function (res) {
      if (!res || res.status !== 'ok') {
        setMsg_('v32CertStatus', '❌ ' + ((res && res.message) || 'लोड झाले नाही'), 'err');
        return;
      }
      _state.certCfg = res;
      var bf = document.getElementById('v32CertBf');
      var at = document.getElementById('v32CertAt');
      var btn = document.getElementById('v32CertSaveBtn');
      if (bf) { bf.checked = !!res.bonafideEnabled; bf.disabled = !isSuper_(); }
      if (at) { at.checked = !!res.attendanceEnabled; at.disabled = !isSuper_(); }
      if (btn) btn.style.display = isSuper_() ? '' : 'none';
      setMsg_('v32CertStatus', isSuper_()
        ? ('अद्ययावत: ' + (res.updatedAt || '—') + (res.updatedBy ? (' (' + res.updatedBy + ')') : ''))
        : 'ℹ️ फक्त Super User हे बदलू शकतात (पाहण्यासाठी उपलब्ध).', 'info');
    });
  }

  function saveCertPush_() {
    if (!isSuper_()) { setMsg_('v32CertStatus', '❌ फक्त Super User साठी.', 'err'); return; }
    var bf = (document.getElementById('v32CertBf') || {}).checked ? '1' : '0';
    var at = (document.getElementById('v32CertAt') || {}).checked ? '1' : '0';
    apiPost_({ action: 'saveCertPushConfig', bonafideEnabled: bf, attendanceEnabled: at }, function (res) {
      if (!res || res.status !== 'ok') {
        setMsg_('v32CertStatus', '❌ ' + ((res && res.message) || 'जतन झाले नाही'), 'err');
        return;
      }
      setMsg_('v32CertStatus', res.message || '✅ जतन झाले!', 'ok');
    });
  }

  function loadUpdCfg_() {
    apiGet_({ action: 'getAppUpdateConfig' }, function (res) {
      if (!res || res.status !== 'ok') {
        setMsg_('v32UpdStatus', '❌ ' + ((res && res.message) || 'लोड झाले नाही'), 'err');
        return;
      }
      _state.updCfg = res;
      var editable = isSuper_();
      var setV = function (id, v) { var el = document.getElementById(id); if (el) { el.value = v || ''; el.disabled = !editable; } };
      setV('v32UpdName', res.latestVersionName);
      setV('v32UpdCode', res.latestVersionCode);
      setV('v32UpdUrl', res.playStoreUrl);
      setV('v32UpdMsg', res.updateMessage);
      var f = document.getElementById('v32UpdForce');
      if (f) { f.checked = !!res.forceUpdate; f.disabled = !editable; }
      var b = document.getElementById('v32UpdSaveBtn');
      if (b) b.style.display = editable ? '' : 'none';
      setMsg_('v32UpdStatus', editable
        ? ('अद्ययावत: ' + (res.updatedAt || '—'))
        : 'ℹ️ फक्त Super User हे अपडेट करू शकतात.', 'info');
    });
  }

  function saveUpdCfg_() {
    if (!isSuper_()) { setMsg_('v32UpdStatus', '❌ फक्त Super User साठी.', 'err'); return; }
    apiPost_({
      action: 'saveAppUpdateConfig',
      latestVersionName: ((document.getElementById('v32UpdName') || {}).value || '').trim(),
      latestVersionCode: ((document.getElementById('v32UpdCode') || {}).value || '').trim(),
      playStoreUrl: ((document.getElementById('v32UpdUrl') || {}).value || '').trim(),
      updateMessage: ((document.getElementById('v32UpdMsg') || {}).value || '').trim(),
      forceUpdate: (document.getElementById('v32UpdForce') || {}).checked ? '1' : '0'
    }, function (res) {
      if (!res || res.status !== 'ok') {
        setMsg_('v32UpdStatus', '❌ ' + ((res && res.message) || 'अयशस्वी'), 'err');
        return;
      }
      setMsg_('v32UpdStatus', res.message || '✅ जतन झाले!', 'ok');
    });
  }

  function loadDevices_(scope) {
    var isAll = scope === 'all' && isMasterOrSuper_();
    var listId = isAll ? 'v32DevAllList' : 'v32DevSelfList';
    var msgId = isAll ? 'v32DevAllStatus' : 'v32DevSelfStatus';
    apiGet_({ action: 'getRegisteredDevices', scope: isAll ? 'all' : 'self' }, function (res) {
      if (!res || res.status !== 'ok') {
        setMsg_(msgId, '❌ ' + ((res && res.message) || 'डिव्हाइस यादी मिळाली नाही'), 'err');
        return;
      }
      var list = Array.isArray(res.devices) ? res.devices : [];
      var stats = res.stats || {};
      if (isAll) {
        var sEl = document.getElementById('v32DevAllStats');
        if (sEl) {
          sEl.innerHTML = [
            '<div class="v32-kpi"><div class="lbl">एकूण</div><div class="val">' + (stats.total || 0) + '</div></div>',
            '<div class="v32-kpi"><div class="lbl">सक्रिय</div><div class="val" style="color:#8df0b5">' + (stats.active || 0) + '</div></div>',
            '<div class="v32-kpi"><div class="lbl">Android</div><div class="val">' + (stats.android || 0) + '</div></div>',
            '<div class="v32-kpi"><div class="lbl">Web</div><div class="val">' + (stats.web || 0) + '</div></div>'
          ].join('');
        }
      }
      var el = document.getElementById(listId);
      if (!el) return;
      if (!list.length) {
        el.innerHTML = '<div style="padding:10px;color:#b8cbe6">कोणतेही नोंदणीकृत डिव्हाइस नाही.</div>';
        return;
      }
      el.innerHTML = list.map(function (d) {
        var badge = d.active
          ? '<span class="v32-badge v32-ok">सक्रिय</span>'
          : '<span class="v32-badge v32-off">निष्क्रिय</span>';
        var btn = d.active
          ? '<button type="button" class="btn btn-sm" style="background:#a93226;color:#fff" onclick="window.sgsV32.revokeDevice(\'' + esc_(d.tokenHash) + '\',\'' + esc_(scope) + '\')">काढा</button>'
          : '';
        return '<div class="v32-item">'
          + '<div><b>' + esc_(d.deviceInfo || d.platform || 'Device') + '</b> ' + badge
          + '<div style="font-size:11px;color:#b8cbe6">' + esc_(d.username) + ' (' + esc_(d.role) + ') • ' + esc_(d.platform) + ' • ' + esc_(d.updatedAt || '—') + '</div></div>'
          + btn + '</div>';
      }).join('');
      setMsg_(msgId, '', 'info');
    });
  }

  function revokeDevice_(hash, scope) {
    if (!hash) return;
    if (!confirm('हे डिव्हाइस निष्क्रिय (Revoke) करायचे का?')) return;
    apiPost_({ action: 'revokeRegisteredDevice', tokenHash: hash }, function (res) {
      var msgId = scope === 'all' ? 'v32DevAllStatus' : 'v32DevSelfStatus';
      if (!res || res.status !== 'ok') {
        setMsg_(msgId, '❌ ' + ((res && res.message) || 'अयशस्वी'), 'err');
        return;
      }
      setMsg_(msgId, res.message || '✅ डिव्हाइस निष्क्रिय केले.', 'ok');
      loadDevices_(scope);
    });
  }

  function applyRoleVisibility_() {
    var suite = document.getElementById('v32MaintSuite');
    if (suite) suite.style.display = isMasterOrSuper_() ? '' : 'none';
    var attCard = document.getElementById('v32SchoolDailyAttCard');
    if (attCard) attCard.style.display = isMasterOrClerk_() ? '' : 'none';
  }

  function mountAll_() {
    injectStyles_();
    mountSchoolDailyAtt_();
    mountMaintCards_();
    mountSelfDevicesCard_();
    applyRoleVisibility_();
  }

  function hookShowPage_() {
    if (_state.origShowPage || typeof window.showPage !== 'function') return;
    _state.origShowPage = window.showPage;
    window.showPage = function (name, btn) {
      var res = _state.origShowPage.apply(this, arguments);
      setTimeout(function () {
        mountAll_();
        if (name === 'attanalytics' && isMasterOrClerk_()) loadDailyAtt_();
        if (name === 'maintenance' && isMasterOrSuper_()) {
          renderBulkStudents_();
          loadShiftConfig_();
          loadShiftClasses_();
          loadCertPush_();
          loadUpdCfg_();
          loadDevices_('all');
        }
        if (name === 'users') loadDevices_('self');
      }, 80);
      return res;
    };
  }

  window.sgsV32 = {
    setAttDate: function (v) { if (v) { _state.attDate = v; loadDailyAtt_(); } },
    shiftAttDate: function (delta) {
      _state.attDate = shiftIso_(_state.attDate, delta);
      var el = document.getElementById('v32AttDate');
      if (el) el.value = _state.attDate;
      loadDailyAtt_();
    },
    loadDailyAtt: loadDailyAtt_,
    printDailyAtt: printDailyAtt_,
    shareDailyAtt: shareDailyAtt_,
    renderBulkStudents: renderBulkStudents_,
    reloadBulkCache: function () {
      if (typeof loadStudentCache === 'function') loadStudentCache(true);
      setTimeout(renderBulkStudents_, 1200);
    },
    toggleBulk: function (regNo, checked) {
      _state.bulkSel[regNo] = !!checked;
      var cEl = document.getElementById('v32BulkCount');
      if (cEl) cEl.textContent = 'निवडलेले: ' + Object.keys(_state.bulkSel).filter(function (k) { return _state.bulkSel[k]; }).length;
    },
    bulkSelectVisible: function (flag) {
      filteredBulkStudents_().forEach(function (s) {
        if (s && s.regNo) _state.bulkSel[String(s.regNo).trim()] = !!flag;
      });
      renderBulkStudents_();
    },
    saveBulkDiv: saveBulkDiv_,
    loadShiftClasses: loadShiftClasses_,
    loadShiftConfig: loadShiftConfig_,
    onShiftToggle: onShiftToggle_,
    onShiftClassPick: onShiftClassPick_,
    saveShiftConfig: saveShiftConfig_,
    toggleShift: function (k, checked) { _state.shiftSel[k] = !!checked; },
    pickShiftPreset: pickShiftPreset_,
    sendShiftPush: sendShiftPush_,
    loadCertPush: loadCertPush_,
    saveCertPush: saveCertPush_,
    loadUpdCfg: loadUpdCfg_,
    saveUpdCfg: saveUpdCfg_,
    loadDevices: loadDevices_,
    revokeDevice: revokeDevice_
  };

  function boot_() {
    mountAll_();
    hookShowPage_();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot_);
  } else {
    boot_();
  }
  setTimeout(boot_, 900);
})();
