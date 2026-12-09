javascript: (function () {
  'use strict';
  var PLUGIN_VERSION = 'v2.6.0';
  if (document.getElementById('_PHE_TB')) { alert('Already active!'); return; }

  var $ = {
    active: false, lpct: 50, drag: false, mergeBase: '',
    remarkEl: null, previewEl: null, isMulti: false, backdrop: null, syncer: null,
    activeTA: null, savedScrollY: 0, syntaxEnabled: true, selHighlight: null, autoPreview: true,
    assistBar: null, bdRO: null
  };
  var PAGE = window.location.href;

  /* Theme: follows the page (light / dark background) unless the user picked
     one with the toolbar's day / night switch (remembered in localStorage). */
  var _c = (getComputedStyle(document.body).backgroundColor.match(/\d+/g) || [255, 255, 255]);
  var PAGE_LIGHT = ((+_c[0] * 299 + +_c[1] * 587 + +_c[2] * 114) / 1000) > 155;
  /* what the page background becomes when its content is colour-flipped */
  var PAGE_FLIP_BG = (_c.length >= 3 && !(_c.length > 3 && +_c[3] === 0))
    ? 'rgb(' + (255 - _c[0]) + ',' + (255 - _c[1]) + ',' + (255 - _c[2]) + ')' : (PAGE_LIGHT ? '#000' : '#fff');
  var _savedTheme = null;
  try { _savedTheme = localStorage.getItem('phe.theme'); } catch (e) { }
  var LIGHT = _savedTheme === 'light' ? true : _savedTheme === 'dark' ? false : PAGE_LIGHT;
  var BG, BG2, TB, TEXT, BORDER, DVBG, MMLINE, MMHOV, MMARROW, MMARROWHOV, TK;
  var MMACT = 'var(--phe-accent)';

  /* ── Design tokens ──
     One palette for every piece of plugin UI, following the page's light /
     dark theme.  The toolbar is always dark, so it re-declares the dark set
     for everything inside it (see #_PHE_TB below). */
  var TK_DARK = {
    accent: '#2f81f7', accentHover: '#1f6feb', accentRgb: '47,129,247', accentFg: '#58a6ff',
    success: '#238636', successHover: '#2ea043', successFg: '#3fb950', successRgb: '46,160,67',
    danger: '#da3633', dangerFg: '#f85149', dangerRgb: '248,81,73',
    warnFg: '#d29922', warnRgb: '210,153,34',
    cur: '#2ea043', curRgb: '46,160,67', inc: '#8957e5', incRgb: '163,113,247',
    surface: '#1e2333', surface2: '#252b3d', surface3: '#2e3549', border: '#3a4256',
    text: '#d6deeb', muted: '#8b96a8', shadow: '0 10px 30px rgba(0,0,0,.5)'
  };
  var TK_LIGHT = {
    accent: '#0969da', accentHover: '#0860c7', accentRgb: '9,105,218', accentFg: '#0969da',
    success: '#1f883d', successHover: '#1a7f37', successFg: '#1a7f37', successRgb: '31,136,61',
    danger: '#cf222e', dangerFg: '#cf222e', dangerRgb: '207,34,46',
    warnFg: '#9a6700', warnRgb: '154,103,0',
    cur: '#1f883d', curRgb: '31,136,61', inc: '#8250df', incRgb: '130,80,223',
    surface: '#ffffff', surface2: '#f6f8fa', surface3: '#eaeef2', border: '#d0d7de',
    text: '#1f2328', muted: '#59636e', shadow: '0 10px 30px rgba(31,35,40,.18)'
  };
  function tokenVars(t) {
    return '--phe-accent:' + t.accent + ';--phe-accent-hover:' + t.accentHover + ';--phe-accent-rgb:' + t.accentRgb +
      ';--phe-accent-fg:' + t.accentFg + ';--phe-success:' + t.success + ';--phe-success-hover:' + t.successHover +
      ';--phe-success-fg:' + t.successFg + ';--phe-success-rgb:' + t.successRgb + ';--phe-danger:' + t.danger +
      ';--phe-danger-fg:' + t.dangerFg + ';--phe-danger-rgb:' + t.dangerRgb + ';--phe-warn-fg:' + t.warnFg +
      ';--phe-warn-rgb:' + t.warnRgb + ';--phe-cur:' + t.cur + ';--phe-cur-rgb:' + t.curRgb + ';--phe-inc:' + t.inc +
      ';--phe-inc-rgb:' + t.incRgb + ';--phe-surface:' + t.surface + ';--phe-surface-2:' + t.surface2 +
      ';--phe-surface-3:' + t.surface3 + ';--phe-border:' + t.border + ';--phe-text:' + t.text +
      ';--phe-muted:' + t.muted + ';--phe-shadow:' + t.shadow + ';';
  }
  function setPalette(light) {
    LIGHT = light;
    TK = LIGHT ? TK_LIGHT : TK_DARK;
    /* the editor / preview panes use the same palette */
    BG = TK.surface; BG2 = TK.surface2; TEXT = TK.text; BORDER = TK.border;
    TB = LIGHT ? '#1a2332' : '#161b2e';
    DVBG = LIGHT ? '#c8cdd6' : '#3e4457';
    MMLINE = LIGHT ? 'rgba(0,0,0,.2)' : 'rgba(255,255,255,.2)';
    MMHOV = LIGHT ? 'rgba(0,0,0,.45)' : 'rgba(255,255,255,.45)';
    MMARROW = LIGHT ? 'rgba(0,0,0,.25)' : 'rgba(255,255,255,.25)';
    MMARROWHOV = LIGHT ? 'rgba(0,0,0,.65)' : 'rgba(255,255,255,.65)';
  }
  setPalette(LIGHT);

  /* The whole stylesheet, from the current palette (rebuilt on theme switch). */
  function buildCSS() {
    return `
:root{${tokenVars(TK)}
  --phe-font:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Noto Sans TC","Microsoft JhengHei",sans-serif;
  --phe-mono:ui-monospace,SFMono-Regular,Menlo,Consolas,"Liberation Mono",monospace;
  --phe-radius:6px;--phe-radius-lg:10px;
  --phe-ring:0 0 0 3px rgba(var(--phe-accent-rgb),.35);}
/* ── Toolbar: always dark, so it re-declares the dark palette for its contents ── */
#_PHE_TB{${tokenVars(TK_DARK)}
  --phe-surface-2:rgba(255,255,255,.06);--phe-surface-3:rgba(255,255,255,.12);--phe-border:rgba(255,255,255,.13);
  --phe-text:#e6edf3;--phe-muted:#9aa4b2;
  position:fixed;inset:0 0 auto 0;height:44px;background:${TB};color:var(--phe-text);
  display:flex;align-items:center;padding:0 12px;gap:6px;z-index:999999;box-sizing:border-box;
  font:12px/1 var(--phe-font);border-bottom:1px solid rgba(255,255,255,.06);
  box-shadow:0 2px 10px rgba(0,0,0,.35);}
#_PHE_TB .logo{font-size:13px;font-weight:700;color:var(--phe-accent-fg);margin-right:4px;white-space:nowrap;cursor:pointer;letter-spacing:.2px;text-decoration:none;}
#_PHE_TB .logo:hover{color:#fff;}
#_PHE_TB .sep{width:1px;height:20px;background:var(--phe-border);margin:0 4px;flex-shrink:0;}
#_PHE_TB .sp{flex:1;}
/* ── Buttons: one component, variants set its colour variables ── */
.ph-btn{--b-bg:var(--phe-surface-2);--b-bd:var(--phe-border);--b-fg:var(--phe-text);--b-hover:var(--phe-surface-3);
  display:inline-flex;align-items:center;justify-content:center;gap:5px;height:28px;padding:0 11px;margin:0;
  box-sizing:border-box;background:var(--b-bg);border:1px solid var(--b-bd);color:var(--b-fg);
  border-radius:var(--phe-radius);font:500 12px/1 var(--phe-font);white-space:nowrap;cursor:pointer;
  flex-shrink:0;text-decoration:none;
  transition:background-color .12s,border-color .12s,color .12s,box-shadow .12s;}
.ph-btn:hover{background:var(--b-hover);}
.ph-btn:focus-visible{outline:none;box-shadow:var(--phe-ring);}
.ph-btn[disabled]{opacity:.45;cursor:not-allowed;}
.ph-btn[disabled]:hover{background:var(--b-bg);}
/* toggle that is on: soft accent (an on/off state, not an action) */
.ph-btn.on{--b-bg:rgba(var(--phe-accent-rgb),.16);--b-bd:rgba(var(--phe-accent-rgb),.55);--b-fg:var(--phe-accent-fg);--b-hover:rgba(var(--phe-accent-rgb),.26);}
/* primary action: filled accent */
.ph-btn.primary,#_PHE_EDIT:not(.on){--b-bg:var(--phe-accent);--b-bd:var(--phe-accent);--b-fg:#fff;--b-hover:var(--phe-accent-hover);}
#_PHE_EDIT.on{--b-bg:var(--phe-surface-2);--b-bd:var(--phe-border);--b-fg:var(--phe-text);--b-hover:var(--phe-surface-3);}
.ph-btn.save{--b-bg:var(--phe-success);--b-bd:var(--phe-success);--b-fg:#fff;--b-hover:var(--phe-success-hover);}
.ph-btn.cancel{--b-bg:transparent;--b-bd:rgba(var(--phe-danger-rgb),.55);--b-fg:var(--phe-danger-fg);--b-hover:rgba(var(--phe-danger-rgb),.14);}
.ph-btn.cur{--b-bg:var(--phe-cur);--b-bd:var(--phe-cur);--b-fg:#fff;--b-hover:var(--phe-cur);}
.ph-btn.inc{--b-bg:var(--phe-inc);--b-bd:var(--phe-inc);--b-fg:#fff;--b-hover:var(--phe-inc);}
.ph-btn.cur:hover,.ph-btn.inc:hover{filter:brightness(1.1);}
.ph-btn.sm{height:24px;padding:0 9px;font-size:11.5px;}
/* segmented control (Edit / Both / View) */
.phe-seg{display:inline-flex;flex-shrink:0;}
.phe-seg .ph-btn{border-radius:0;margin-left:-1px;}
.phe-seg .ph-btn.on{position:relative;z-index:1;}
.phe-seg .ph-btn:first-child{border-radius:var(--phe-radius) 0 0 var(--phe-radius);margin-left:0;}
.phe-seg .ph-btn:last-child{border-radius:0 var(--phe-radius) var(--phe-radius) 0;}
/* switch */
.phe-sw{display:inline-flex;align-items:center;gap:7px;cursor:pointer;user-select:none;padding:0 4px;flex-shrink:0;}
.phe-sw input{position:absolute;opacity:0;width:0;height:0;pointer-events:none;}
.phe-sw-track{position:relative;width:30px;height:18px;background:var(--phe-surface-3);border:1px solid var(--phe-border);box-sizing:border-box;border-radius:9px;transition:background .2s,border-color .2s;flex-shrink:0;}
.phe-sw-track::after{content:'';position:absolute;top:2px;left:2px;width:12px;height:12px;background:#fff;border-radius:50%;transition:left .2s;box-shadow:0 1px 3px rgba(0,0,0,.35);}
.phe-sw input:checked~.phe-sw-track{background:var(--phe-accent);border-color:var(--phe-accent);}
.phe-sw input:checked~.phe-sw-track::after{left:14px;}
.phe-sw input:focus-visible~.phe-sw-track{box-shadow:var(--phe-ring);}
.phe-sw-lbl{font-size:12px;color:var(--phe-muted);white-space:nowrap;}
/* status pill */
.phe-badge{display:inline-flex;align-items:center;gap:4px;height:20px;padding:0 8px;border-radius:999px;
  font:600 11px/1 var(--phe-font);white-space:nowrap;flex-shrink:0;
  color:var(--phe-muted);background:var(--phe-surface-3);}
.phe-badge.ok{color:var(--phe-success-fg);background:rgba(var(--phe-success-rgb),.16);}
.phe-badge.warn{color:var(--phe-warn-fg);background:rgba(var(--phe-warn-rgb),.16);}
.phe-badge.err{color:var(--phe-danger-fg);background:rgba(var(--phe-danger-rgb),.14);}
/* split divider */
#_PHE_DIV{cursor:col-resize;transition:background .15s;user-select:none;display:none;}
#_PHE_DIV:hover,#_PHE_DIV.drag{background:var(--phe-accent)!important;}
#_PHE_DIV::after{content:'';display:block;position:absolute;top:50%;left:50%;
  transform:translate(-50%,-50%);width:3px;height:36px;border-radius:2px;background:rgba(255,255,255,.55);}
.phe-bd{position:absolute!important;inset:0!important;box-sizing:border-box!important;
  white-space:pre-wrap!important;word-wrap:break-word!important;color:transparent!important;
  pointer-events:none!important;
  z-index:1!important;overflow:hidden!important;}
.phe-bd marker{color:transparent;}
.phe-bd marker.bold{font-weight:bold;color:${TEXT};}
.phe-bd marker.lb::after{content:'';width:100%;position:absolute;left:0;}
/* heading bars: accent tint, stronger for higher levels (readable under the editor text in both themes) */
.phe-bd marker.h1::after{height:26px;background:rgba(var(--phe-accent-rgb),${LIGHT ? '.20' : '.34'});}
.phe-bd marker.h2::after{height:18px;background:rgba(var(--phe-accent-rgb),${LIGHT ? '.14' : '.24'});}
.phe-bd marker.h3::after{height:10px;background:rgba(var(--phe-accent-rgb),${LIGHT ? '.10' : '.16'});}
.phe-bd marker.h4::after,.phe-bd marker.h5::after,.phe-bd marker.h6::after{height:10px;background:rgba(var(--phe-accent-rgb),${LIGHT ? '.07' : '.11'});}
.phe-bd marker.dash::after{content:'';position:absolute;margin-top:.5em;margin-left:-1.5em;
  width:1em;height:.5em;border-radius:20%;background:${LIGHT ? '#B1AFFF' : '#50727B'};}
.phe-bd marker.num{border-top-right-radius:50%;border-bottom-right-radius:50%;
  background:${LIGHT ? '#BBE9FF' : '#78A083'};}
.phe-bd marker.rect{background:${LIGHT ? '#ecdff1' : '#622f78'};}
.phe-bd marker.bord{background:transparent;box-shadow:${LIGHT ? '#1679AB' : '#B25068'} 0 0 1px 1px;}
.phe-bd marker.italic{font-style:italic;color:${TEXT};}
.phe-bd marker.mono{background:${LIGHT ? '#e8eaed' : '#2a3040'};border-radius:3px;}
.phe-bd marker.strike{text-decoration:line-through;color:${TEXT};opacity:.6;}
.phe-bd marker.uline{text-decoration:underline;color:${TEXT};}
.phe-bd marker.quote{background:${LIGHT ? '#e3f2fd' : '#1a2a3a'};}
.phe-bd marker.divider::after{height:2px;background:${LIGHT ? '#bbb' : '#555'};}
.phe-bd marker.mention{color:${LIGHT ? '#1565c0' : '#5dade2'};background:${LIGHT ? '#a9a6a755' : '#e6e6e655'};border-radius:2px;}
.phe-bd marker.hashtag{color:${LIGHT ? '#6a1b9a' : '#bb86fc'};}
.phe-bd marker.objref{background:${LIGHT ? '#a9a6a755' : '#e6e6e655'};border-radius:2px;}
.phe-bd marker.link{color:${LIGHT ? '#0277bd' : '#4fc3f7'};text-decoration:underline;text-underline-offset:2px;}
.phe-bd marker.codefence{background:${LIGHT ? '#e8eaed' : '#2a3040'};}
.phe-bd marker.callout-note{background:${LIGHT ? '#fff9c4' : '#3e3a20'};}
.phe-bd marker.callout-warn{background:${LIGHT ? '#ffe0b2' : '#3e2e1a'};}
.phe-bd marker.callout-imp{background:${LIGHT ? '#ffcdd2' : '#3e1a1a'};}
a.phabricator-remarkup-embed-image img{background:white;}
/* ── Shared card look for popovers (find bar, table editor, loader) ── */
#_PHE_FB,#_PHE_TBLMOD,.phe-loader-card{background:var(--phe-surface);color:var(--phe-text);
  border:1px solid var(--phe-border);border-radius:var(--phe-radius-lg);box-shadow:var(--phe-shadow);
  font:12px/1.4 var(--phe-font);box-sizing:border-box;}
.phe-input,#_PHE_FB input[type=text]{height:28px;padding:0 9px;border:1px solid var(--phe-border);border-radius:var(--phe-radius);
  font:12px var(--phe-font);background:var(--phe-surface-2);color:var(--phe-text);box-sizing:border-box;outline:none;
  transition:border-color .12s,box-shadow .12s;}
.phe-input:focus,#_PHE_FB input[type=text]:focus{border-color:var(--phe-accent);box-shadow:var(--phe-ring);}
#_PHE_FB input[type=checkbox],#_PHE_TBLMOD input[type=checkbox]{accent-color:var(--phe-accent);margin:0;}
/* find / replace */
#_PHE_FB{position:fixed;bottom:12px;left:12px;z-index:999999;padding:10px;gap:8px;
  display:none;flex-direction:column;min-width:360px;}
#_PHE_FB.open{display:flex;}
#_PHE_FB .fb-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap;}
#_PHE_FB input[type=text]{width:160px;}
#_PHE_FB label{font-size:12px;display:inline-flex;align-items:center;gap:4px;color:var(--phe-muted);cursor:pointer;user-select:none;}
#_PHE_FC{font-size:11px;color:var(--phe-muted);min-width:44px;font-variant-numeric:tabular-nums;}
/* floating action buttons */
#_PHE_TBLBTN{position:fixed;z-index:999999;display:none;height:28px;padding:0 12px;border:none;
  border-radius:var(--phe-radius);background:var(--phe-accent);color:#fff;cursor:pointer;
  font:600 12px/1 var(--phe-font);box-shadow:var(--phe-shadow);}
#_PHE_TBLBTN:hover{background:var(--phe-accent-hover);}
/* table editor */
#_PHE_TBLMOD{position:fixed;top:10%;left:50%;transform:translateX(-50%);width:82%;
  max-height:80%;z-index:999999;overflow:auto;display:none;padding:14px 16px;font-size:13px;}
#_PHE_TBLMOD .tm-header{display:flex;align-items:center;justify-content:space-between;
  padding:0 0 12px;margin-bottom:12px;border-bottom:1px solid var(--phe-border);}
#_PHE_TBLMOD .tm-title{font-size:14px;font-weight:600;color:var(--phe-text);}
#_PHE_TBLMOD .tm-info{font-size:12px;color:var(--phe-muted);margin-left:8px;}
#_PHE_TBLMOD .tm-header-actions{display:flex;gap:6px;}
#_PHE_TBLMOD table{border-collapse:collapse;table-layout:fixed;width:100%;}
#_PHE_TBLMOD td{border:1px solid var(--phe-border);padding:0;min-width:60px;vertical-align:top;}
#_PHE_TBLMOD td textarea{width:100%;box-sizing:border-box;padding:6px 9px;border:none;outline:none;
  resize:none;background:transparent;color:var(--phe-text);font:13px/1.45 var(--phe-font);overflow:hidden;}
#_PHE_TBLMOD td:focus-within{box-shadow:inset 0 0 0 2px var(--phe-accent);}
#_PHE_TBLMOD tr.phe-tbl-hdr td{background:var(--phe-surface-2);}
#_PHE_TBLMOD tr.phe-tbl-hdr td textarea{font-weight:600;}
#_PHE_TBLMOD .tm-del-col,#_PHE_TBLMOD .tm-del-row{cursor:pointer;color:var(--phe-muted);opacity:.55;font-size:10px;text-align:center;transition:opacity .15s,color .15s,background .15s;}
#_PHE_TBLMOD .tm-del-col{padding:3px 0;}
#_PHE_TBLMOD .tm-del-row{padding:0 4px;border:1px solid var(--phe-border);vertical-align:middle;min-width:auto;width:22px;}
#_PHE_TBLMOD .tm-del-col:hover,#_PHE_TBLMOD .tm-del-row:hover{opacity:1;color:var(--phe-danger-fg);background:rgba(var(--phe-danger-rgb),.1);}
#_PHE_TBLMOD .tm-btns{margin-top:10px;display:flex;gap:6px;flex-wrap:wrap;}
/* comment block id chip (page mode) */
.phui-timeline-extra .block-id{display:inline-flex;align-items:center;height:18px;margin-left:6px;padding:0 7px;
  border:1px solid currentColor;border-radius:999px;font:11px/1 var(--phe-font);opacity:.75;cursor:pointer;
  transition:opacity .12s,background .12s,color .12s,border-color .12s;}
.phui-timeline-extra .block-id:hover{opacity:1;}
.phui-timeline-extra .block-id.show-copied{background:var(--phe-success);color:#fff;border-color:var(--phe-success);opacity:1;}
.phe-offscreen{position:fixed!important;top:200vh!important;}
.phe-force-show{display:block!important;}
/* ── Merge conflict screen ── */
#_PHE_CX{position:fixed;inset:0;z-index:9999999;background:var(--phe-surface);color:var(--phe-text);
  display:flex;flex-direction:column;font:13px/1.4 var(--phe-font);}
#_PHE_CX .cx-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;
  padding:10px 16px;background:var(--phe-surface-2);border-bottom:1px solid var(--phe-border);flex-shrink:0;}
#_PHE_CX .cx-meta,#_PHE_CX .cx-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}
#_PHE_CX .cx-actions{gap:6px;}
#_PHE_CX .cx-title{font-size:14px;font-weight:600;}
#_PHE_CX .cx-vsep{width:1px;height:20px;background:var(--phe-border);margin:0 4px;}
#_PHE_CX .cx-body{flex:1;overflow-y:auto;padding:8px 16px 40px;}
#_PHE_CX .cx-ctx{font:12px/1.6 var(--phe-mono);color:var(--phe-muted);white-space:pre-wrap;padding:4px 12px;}
#_PHE_CX .cx-block{border:1px solid var(--phe-border);border-radius:var(--phe-radius-lg);margin:8px 0;overflow:hidden;}
#_PHE_CX .cx-bar{display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:6px 10px;
  background:var(--phe-surface-2);border-bottom:1px solid var(--phe-border);}
#_PHE_CX .cx-num{font-weight:600;font-size:12px;margin-right:4px;font-variant-numeric:tabular-nums;}
#_PHE_CX .cx-side{border-left:3px solid var(--c);}
#_PHE_CX .cx-side+.cx-side{border-top:1px dashed var(--phe-border);}
#_PHE_CX .cx-label{font-size:11px;font-weight:600;padding:5px 12px 0;color:var(--c);}
#_PHE_CX .cx-code{font:12.5px/1.6 var(--phe-mono);white-space:pre-wrap;padding:2px 12px 8px;min-height:20px;}
#_PHE_CX .cx-cur{--c:var(--phe-cur);background:rgba(var(--phe-cur-rgb),.07);}
#_PHE_CX .cx-inc{--c:var(--phe-inc);background:rgba(var(--phe-inc-rgb),.07);}
#_PHE_CX .cx-res{--c:var(--phe-accent);background:rgba(var(--phe-accent-rgb),.07);}
#_PHE_CX .cx-empty{color:var(--phe-muted);font-style:italic;}
/* ── Loader ── */
.phe-loader{position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:9999999;display:flex;align-items:center;justify-content:center;}
.phe-loader-card{display:flex;align-items:center;gap:12px;padding:16px 22px;font-size:14px;}
.phe-spinner{width:18px;height:18px;border-radius:50%;box-sizing:border-box;flex-shrink:0;
  border:2px solid rgba(var(--phe-accent-rgb),.25);border-top-color:var(--phe-accent);animation:phe-spin .8s linear infinite;}
@keyframes phe-spin{to{transform:rotate(360deg);}}
#_PHE_MM{
  position:fixed;z-index:999998;display:none;
  flex-direction:column;align-items:center;
  gap:7px;width:36px;
}
#_PHE_MM.visible{display:flex;}
.phe-mm-arrow{
  width:28px;height:20px;
  display:flex;align-items:center;justify-content:center;
  cursor:pointer;flex-shrink:0;
}
.phe-mm-arrow svg{width:12px;height:12px;display:block;overflow:visible;}
.phe-mm-arrow svg polyline{
  stroke:${MMARROW};stroke-width:1.5;fill:none;
  stroke-linecap:round;stroke-linejoin:round;
  transition:stroke-width .15s,stroke .15s;
}
.phe-mm-arrow:hover svg polyline{stroke-width:3;stroke:${MMARROWHOV};}
.phe-mm-lines{display:flex;flex-direction:column;align-items:flex-end;gap:0;}
.phe-mm-item{
  height:4px;border-radius:20px;background:${MMLINE};
  cursor:pointer;flex-shrink:0;
  padding:4px;
  background-clip:content-box;
  transform-origin:right center;
  transition:transform .18s ease,background-color .15s;
}
.phe-mm-item:hover{transform:scaleX(1.5) scaleY(1.6);background:${MMHOV};background-clip:content-box;}
/* Two lengths only: main heading / comment = 1.5x sub-heading; right-aligned with each other, the cluster centred under the arrows */
.phe-mm-item.root{width:21px;}
.phe-mm-item.sub{width:14px;}
.phe-mm-item.active,
.phe-mm-node:not(.open)>.phe-mm-item.has-active{background:${MMACT};background-clip:content-box;}
.phe-mm-item.active:hover,
.phe-mm-node:not(.open)>.phe-mm-item.has-active:hover{background:${MMACT};background-clip:content-box;}
/* Collapsible sub-heading groups: a node is its button plus its children */
.phe-mm-node,.phe-mm-kids{display:flex;flex-direction:column;align-items:flex-end;}
.phe-mm-kids{display:none;transition:max-height .25s ease,opacity .2s ease;}
.phe-mm-node.open>.phe-mm-kids,.phe-mm-kids.phe-anim{display:flex;}
.phe-mm-kids.phe-anim{overflow:hidden;}
.phe-mm-item.marked{background:var(--phe-danger);background-clip:content-box;}
.phe-mm-item.marked:hover{background:var(--phe-danger-fg);background-clip:content-box;}
/* deeper headings: a panel that peeks in at the screen's right edge and
   slides fully into view when the pointer moves onto it */
#_PHE_MM_HIER{position:fixed;z-index:9999998;top:0;right:0;display:none;box-sizing:border-box;
  min-width:180px;max-width:280px;max-height:50vh;overflow-y:auto;overscroll-behavior:contain;padding:6px 4px;
  background:var(--phe-surface);color:var(--phe-text);border:1px solid var(--phe-border);border-radius:var(--phe-radius-lg);
  box-shadow:var(--phe-shadow);font:12px/1.4 var(--phe-font);
  transition:transform .3s cubic-bezier(.25,.46,.45,.94),opacity .2s;}
#_PHE_MM_HIER.peek,#_PHE_MM_HIER.open{display:block;}
#_PHE_MM_HIER.peek{border-left:3px solid var(--phe-accent);cursor:w-resize;}
#_PHE_MM_HIER::-webkit-scrollbar{width:6px;}
#_PHE_MM_HIER::-webkit-scrollbar-thumb{background:var(--phe-border);border-radius:3px;}
#_PHE_MM_HIER .mm-hier-item{padding:3px 10px;margin:0 2px;border-radius:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer;color:var(--phe-text);}
#_PHE_MM_HIER .mm-hier-item.d1{font-weight:600;}
#_PHE_MM_HIER .mm-hier-item:hover{background:var(--phe-surface-3);box-shadow:inset 2px 0 0 var(--phe-accent);}
#_PHE_MM_TIP{
  position:fixed;z-index:9999999;pointer-events:none;
  background:rgba(22,27,34,.94);color:#f0f3f6;border-radius:var(--phe-radius);
  padding:4px 9px;font:12px/1.3 var(--phe-font);box-shadow:0 4px 12px rgba(0,0,0,.25);
  white-space:nowrap;opacity:0;transition:opacity .15s;
}
#_PHE_HLBTN{
  position:fixed;z-index:9999999;display:none;
  width:28px;height:28px;border-radius:var(--phe-radius);box-sizing:border-box;
  align-items:center;justify-content:center;
  border:1px solid var(--phe-border);background:var(--phe-surface);color:var(--phe-text);
  font:700 11px/1 var(--phe-font);
  box-shadow:var(--phe-shadow);
  cursor:pointer;transition:background .12s,color .12s,border-color .12s,transform .12s;
}
#_PHE_HLBTN.is-on{background:var(--phe-success);border-color:var(--phe-success);color:#fff;}
#_PHE_HLBTN.is-off{background:var(--phe-surface);color:var(--phe-text);}
#_PHE_HLBTN:hover{transform:translateY(-1px);border-color:var(--phe-accent);}
.phe-preview-sel{background:rgba(var(--phe-accent-rgb),.3);border-radius:2px;}
@keyframes phe-glow-ring{
  0%  {box-shadow:0 0 0 8px rgba(var(--phe-accent-rgb),.6),0 0 18px 10px rgba(var(--phe-accent-rgb),.28);}
  60% {box-shadow:0 0 0 2px rgba(var(--phe-accent-rgb),.3),0 0 5px 2px rgba(var(--phe-accent-rgb),.12);}
  100%{box-shadow:none;}
}
#_PHE_SEL_GLOW{position:fixed;pointer-events:none;z-index:9992;border-radius:2px;}
#_PHE_PVUPD{position:fixed;bottom:16px;z-index:999997;height:32px;padding:0 16px;border-radius:999px;border:none;cursor:pointer;
  font:600 12.5px/1 var(--phe-font);background:var(--phe-accent);color:#fff;box-shadow:var(--phe-shadow);transition:background .12s;}
#_PHE_PVUPD:hover{background:var(--phe-accent-hover);}
#_PHE_PVUPD:focus-visible,#_PHE_TBLBTN:focus-visible,#_PHE_HLBTN:focus-visible{outline:none;box-shadow:var(--phe-ring);}
/* ── Guided tour ── */
/* {icon square-o} / {icon check-square-o} in the preview: click to tick */
.phe-pv .fa-square-o,.phe-pv .fa-check-square-o{cursor:pointer;border-radius:3px;}
.phe-pv .fa-square-o:hover,.phe-pv .fa-check-square-o:hover{color:var(--phe-accent);box-shadow:0 0 0 3px rgba(var(--phe-accent-rgb),.2);}
#_PHE_TOUR{position:fixed;inset:0;z-index:10000000;}
#_PHE_TOUR .phe-tour-hole{position:fixed;border-radius:var(--phe-radius-lg);pointer-events:none;
  box-shadow:0 0 0 2px var(--phe-accent),0 0 0 9999px rgba(10,14,22,.62);
  transition:left .25s ease,top .25s ease,width .25s ease,height .25s ease;}
#_PHE_TOUR .phe-tour-hole.none{box-shadow:0 0 0 9999px rgba(10,14,22,.62);}
#_PHE_TOUR .phe-tour-card{position:fixed;width:340px;max-width:calc(100vw - 16px);padding:14px 16px 12px;
  background:var(--phe-surface);color:var(--phe-text);border:1px solid var(--phe-border);
  border-radius:var(--phe-radius-lg);box-shadow:var(--phe-shadow);box-sizing:border-box;
  font:13px/1.55 var(--phe-font);transition:left .25s ease,top .25s ease;}
#_PHE_TOUR .phe-tour-top{display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;}
#_PHE_TOUR .phe-tour-count{font-size:11px;font-weight:600;color:var(--phe-muted);font-variant-numeric:tabular-nums;}
#_PHE_TOUR .phe-tour-title{font-size:15px;font-weight:650;margin-bottom:4px;}
#_PHE_TOUR .phe-tour-body{color:var(--phe-text);opacity:.92;}
#_PHE_TOUR kbd{display:inline-block;min-width:16px;padding:1px 5px;margin:0 1px;border:1px solid var(--phe-border);
  border-bottom-width:2px;border-radius:4px;background:var(--phe-surface-2);color:var(--phe-text);
  font:600 11px/1.4 var(--phe-mono);text-align:center;}
#_PHE_TOUR .phe-tour-dots{display:flex;gap:4px;margin:12px 0 10px;flex-wrap:wrap;}
#_PHE_TOUR .phe-tour-dots i{width:6px;height:6px;border-radius:50%;background:var(--phe-border);}
#_PHE_TOUR .phe-tour-dots i.on{background:var(--phe-accent);width:16px;border-radius:3px;}
#_PHE_TOUR .phe-tour-actions{display:flex;align-items:center;gap:6px;}
#_PHE_TOUR .phe-tour-actions .sp{flex:1;}
#_PHE_TOUR .phe-tour-mg{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:10px 0 2px;}
#_PHE_TOUR .phe-tour-mg>div{border:1px solid var(--phe-border);border-radius:6px;padding:4px 6px;background:var(--phe-surface-2);
  font:11px/1.5 var(--phe-mono);min-width:0;}
#_PHE_TOUR .phe-tour-mg b{display:block;font:600 10px/1.6 var(--phe-font);color:var(--phe-muted);text-transform:uppercase;letter-spacing:.03em;}
#_PHE_TOUR .phe-tour-mg i{display:block;font-style:normal;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;border-radius:3px;padding:0 3px;}
#_PHE_TOUR .phe-tour-mg i.cur{background:rgba(var(--phe-cur-rgb),.22);box-shadow:inset 2px 0 0 var(--phe-cur);}
#_PHE_TOUR .phe-tour-mg i.inc{background:rgba(var(--phe-inc-rgb),.22);box-shadow:inset 2px 0 0 var(--phe-inc);}
#_PHE_TOUR .phe-tour-mg .ok{border-color:var(--phe-accent);}
#_PHE_TOUR .phe-tour-skip{background:none;border:none;padding:4px 2px;color:var(--phe-muted);cursor:pointer;font:12px var(--phe-font);}
#_PHE_TOUR .phe-tour-skip:hover{color:var(--phe-text);text-decoration:underline;}
::highlight(phe-locate){background-color:rgba(${TK.accentRgb},.32);}
#_PHE_LOCATE_LAYER{position:fixed;inset:0;pointer-events:none;z-index:9991;}
.phe-locate-box{position:fixed;background:rgba(var(--phe-accent-rgb),.32);border-radius:2px;}
/* ── Page outside Edit Mode: when the chosen theme differs from the page's
   own, flip Phabricator's content (invert + hue-rotate keeps hues
   recognisable); photos / video are flipped back; plugin UI is never
   flipped.  Not used in Edit Mode, where the panes are themed directly. */
html.phe-page-flip,html.phe-page-flip body{background-color:${PAGE_FLIP_BG}!important;}
html.phe-page-flip body>:not([id^="_PHE"]):not([class*="phe-"]):not(script):not(style){filter:invert(1) hue-rotate(180deg);}
html.phe-page-flip body>:not([id^="_PHE"]):not([class*="phe-"]) :is(img,video,picture,canvas,iframe,embed,object,[style*="background-image"]){filter:invert(1) hue-rotate(180deg);}
/* fade between themes */
html.phe-theme-anim,html.phe-theme-anim *,html.phe-theme-anim *::before,html.phe-theme-anim *::after{
  transition:background-color .4s ease,color .4s ease,border-color .4s ease,box-shadow .4s ease,fill .4s ease,stroke .4s ease,
    filter .4s ease,opacity .2s,transform .28s cubic-bezier(.4,0,.2,1)!important;}
/* day / night switch: a knob carrying the current mode's icon slides across */
.phe-theme-sw{position:relative;width:54px;height:26px;margin:0 2px;padding:0;flex-shrink:0;box-sizing:border-box;cursor:pointer;
  border-radius:13px;border:1px solid var(--phe-border);background:rgba(255,196,64,.28);
  transition:background-color .25s,border-color .25s;}
.phe-theme-sw[aria-checked="true"]{background:rgba(88,166,255,.30);}
.phe-theme-sw:hover{border-color:var(--phe-accent);}
.phe-theme-sw:focus-visible{outline:none;box-shadow:var(--phe-ring);}
.phe-theme-sw .phe-ts-icon{position:absolute;top:50%;transform:translateY(-50%);font-size:11px;line-height:1;opacity:.55;pointer-events:none;}
.phe-theme-sw .sun{left:7px;}
.phe-theme-sw .moon{right:7px;}
.phe-theme-sw .phe-ts-knob{position:absolute;top:2px;left:2px;width:20px;height:20px;border-radius:50%;
  display:flex;align-items:center;justify-content:center;font-size:12px;line-height:1;
  background:#fff;box-shadow:0 1px 4px rgba(0,0,0,.45);transition:transform .28s cubic-bezier(.4,0,.2,1),background-color .28s;}
.phe-theme-sw[aria-checked="true"] .phe-ts-knob{transform:translateX(28px);background:#1f2433;}
/* ── Preview theme layer: Phabricator's own stylesheet paints rendered
   content for its page theme (white object box, grey preview header,
   light tables / code / callouts, white timeline card).  While editing,
   the preview pane carries .phe-pv and those take the plugin's palette. */
.phe-pv,.phe-pv .phabricator-remarkup,.phe-pv .phui-object-box,.phe-pv .phui-box,.phe-pv .phui-preview-body,
.phe-pv .phui-timeline-view,.phe-pv .phui-timeline-event-view,.phe-pv .phui-timeline-shell,.phe-pv .phui-timeline-content,
.phe-pv .phui-timeline-core-content,.phe-pv .phui-timeline-group,.phe-pv .phui-timeline-inner-content,.phe-pv .phui-timeline-spacer{
  background-color:transparent!important;color:var(--phe-text)!important;border-color:var(--phe-border)!important;}
.phe-pv .phui-preview-header,.phe-pv .phui-timeline-preview-header,.phe-pv .phui-timeline-title,
.phe-pv .phui-timeline-major-event .phui-timeline-title{background-color:var(--phe-surface-3)!important;color:var(--phe-text)!important;border-color:var(--phe-border)!important;}
.phe-pv .phabricator-remarkup :is(p,li,dt,dd,h1,h2,h3,h4,h5,h6,b,strong,i,em,u,del,s,sup,sub,td,th,caption){color:inherit!important;}
.phe-pv a,.phe-pv .phabricator-remarkup a{color:var(--phe-accent-fg)!important;}
.phe-pv .phabricator-remarkup table.remarkup-table{background:var(--phe-border)!important;}
.phe-pv .phabricator-remarkup table.remarkup-table th{background:var(--phe-surface-3)!important;color:var(--phe-text)!important;}
.phe-pv .phabricator-remarkup table.remarkup-table td{background:var(--phe-surface)!important;color:var(--phe-text)!important;}
.phe-pv .phabricator-remarkup :is(.remarkup-code-block pre,.remarkup-code-header,tt.remarkup-monospaced,kbd,pre,code){
  background:rgba(var(--phe-accent-rgb),.10)!important;color:var(--phe-text)!important;border-color:var(--phe-border)!important;}
.phe-pv .phabricator-remarkup blockquote{border-left-color:var(--phe-border)!important;color:var(--phe-muted)!important;}
.phe-pv .phabricator-remarkup blockquote blockquote{background:rgba(var(--phe-accent-rgb),.06)!important;}
.phe-pv .phabricator-remarkup .remarkup-note{background:rgba(var(--phe-accent-rgb),.12)!important;border-left-color:var(--phe-accent)!important;}
.phe-pv .phabricator-remarkup .remarkup-warning{background:rgba(var(--phe-warn-rgb),.14)!important;border-left-color:var(--phe-warn-fg)!important;}
.phe-pv .phabricator-remarkup .remarkup-important{background:rgba(var(--phe-danger-rgb),.12)!important;border-left-color:var(--phe-danger-fg)!important;}
.phe-pv .phabricator-remarkup .remarkup-note-word{color:var(--phe-accent-fg)!important;}
.phe-pv .phabricator-remarkup hr{background:var(--phe-border)!important;border-color:var(--phe-border)!important;}
.phe-pv .phabricator-remarkup .remarkup-highlight{background-color:rgba(var(--phe-inc-rgb),.30)!important;color:inherit!important;}
.phe-pv .phabricator-remarkup-mention-exists,.phe-pv .phabricator-remarkup-mention-disabled{background:rgba(var(--phe-accent-rgb),.16)!important;color:inherit!important;}
.phe-pv .phui-tag-view:not(.phui-tag-type-state) .phui-tag-core{background-color:var(--phe-surface-3)!important;color:inherit!important;}
`;
  }
  var _styleEl = document.createElement('style'); _styleEl.id = '_PHE_CSS';
  _styleEl.textContent = buildCSS();
  document.head.appendChild(_styleEl);

  /* ────────────────── PHABRICATOR HELPERS ────────────────── */
  function getTA() {
    if ($.activeTA) return $.activeTA;
    return document.querySelector('textarea[name="text"]') ||
      document.querySelector('textarea.remarkup-assist-textarea') ||
      document.querySelector('textarea');
  }
  /* ────────────────── UNDO / REDO ──────────────────
     The browser's own undo history is unusable here:
     - assigning textarea.value wipes it, and setRangeText() is not recorded,
       so nothing the plugin (or Phabricator's assist bar) changed could be
       undone;
     - Chrome closes the current typing step whenever any element is added
       to or removed from the page, which the syntax highlight, minimap and
       live preview do on every keystroke, so typing was undone one
       character at a time.
     So each editable textarea keeps its own history.  Every change is
     recorded – typing, paste, cut, drag-and-drop, and any script writing
     .value or calling setRangeText() – and Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z
     (Cmd on macOS) and the context-menu Undo/Redo step through it.
     Continuous typing (or deleting) is grouped into one step; every other
     change is a step of its own. */
  var _nativeValue = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value');
  var _nativeSetRangeText = HTMLTextAreaElement.prototype.setRangeText;
  var UNDO_MAX = 500, UNDO_MERGE_MS = 1000;

  /* Scroll the textarea just enough to show character `pos`. */
  /* scrollTop that brings character `pos` into view, or null when it already is. */
  function textareaRevealTop(ta, pos) {
    if (!ta.parentElement || ta.scrollHeight <= ta.clientHeight) return null;
    var m = document.createElement('div');
    m.className = 'phe-bd'; m.style.visibility = 'hidden';
    ta.parentElement.insertBefore(m, ta);
    syncBackdropStyles(ta, m, null);
    m.textContent = _nativeValue.get.call(ta).substring(0, pos);
    var sp = document.createElement('span'); sp.textContent = '\u200b'; m.appendChild(sp);
    var y = sp.offsetTop, h = sp.offsetHeight || 16;
    m.parentElement.removeChild(m);
    var st = ta.scrollTop, ch = ta.clientHeight;
    return (y < st || y + h > st + ch) ? Math.max(0, y - Math.round(ch / 3)) : null;
  }
  /* Scroll the textarea just enough to show character `pos`. */
  function revealInTextarea(ta, pos) {
    var t = textareaRevealTop(ta, pos);
    if (t != null) ta.scrollTop = t;
  }


  function makeUndoable(ta) {
    if (!ta || ta.tagName !== 'TEXTAREA' || ta._pheUndo) return;
    var getV = function () { return _nativeValue.get.call(ta); };
    var sel = function () { return [ta.selectionStart, ta.selectionEnd]; };
    /* entry: v = text after the change, b / a = selection before / after it */
    var H = { s: [{ v: getV(), b: sel(), a: sel(), at: 0, kind: '' }], i: 0, busy: false, pre: null };
    ta._pheUndo = H;
    function top() { return H.s[H.i]; }
    function push(v, before, after, kind) {
      var now = Date.now(), t = top();
      H.s.length = H.i + 1; /* a new change drops the redo branch */
      if ((kind === 'type' || kind === 'del') && kind === t.kind && now - t.at < UNDO_MERGE_MS &&
          before[0] === t.a[0] && before[1] === t.a[1]) {
        t.v = v; t.a = after; t.at = now; return;
      }
      H.s.push({ v: v, b: before, a: after, at: now, kind: kind });
      if (H.s.length > UNDO_MAX) H.s.shift();
      H.i = H.s.length - 1;
    }
    /* Record a change that reached the textarea without going through us. */
    function catchUp() {
      var v = getV();
      if (v !== top().v) push(v, top().a, sel(), 'ext');
    }
    function go(dir) {
      catchUp();
      var j = H.i + dir;
      if (j < 0 || j >= H.s.length) return false;
      var sl = dir < 0 ? H.s[H.i].b : H.s[j].a, v = H.s[j].v, st = ta.scrollTop;
      H.busy = true;
      _nativeValue.set.call(ta, v);
      H.i = j; H.s[j].at = 0; /* typing after an undo starts a new step */
      ta.scrollTop = st;
      var s0 = Math.min(sl[0], v.length), s1 = Math.min(sl[1], v.length);
      HTMLTextAreaElement.prototype.setSelectionRange.call(ta, s0, s1);
      revealInTextarea(ta, s0);
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      ta.dispatchEvent(new Event('change', { bubbles: true }));
      H.busy = false;
      return true;
    }
    H.undo = function () { return go(-1); };
    H.redo = function () { return go(1); };

    ta.addEventListener('beforeinput', function (e) {
      if (e.inputType === 'historyUndo' || e.inputType === 'historyRedo') {
        e.preventDefault(); go(e.inputType === 'historyUndo' ? -1 : 1); return;
      }
      catchUp();
      H.pre = sel();
    });
    ta.addEventListener('input', function (e) {
      if (H.busy) return;
      var v = getV(); if (v === top().v) return; /* synthetic 'input' with no change */
      var it = e.inputType || '';
      var kind = (it === 'insertText' && e.data && e.data.indexOf('\n') < 0) ? 'type'
        : /^deleteContent(Backward|Forward)$/.test(it) ? 'del' : 'other';
      push(v, H.pre || top().a, sel(), kind);
      H.pre = null;
    });
    /* Script writes don't fire 'input'; announce them once (after the
       caller has finished) so the highlight, preview and Save button follow. */
    var notifyPending = false;
    function notify() {
      if (notifyPending) return;
      notifyPending = true;
      Promise.resolve().then(function () {
        notifyPending = false;
        ta.dispatchEvent(new Event('input', { bubbles: true }));
      });
    }
    /* Script writes: Phabricator's assist bar, AutoMerge, Find/Replace,
       table editor, shortcuts, … */
    Object.defineProperty(ta, 'value', {
      configurable: true, enumerable: true,
      get: getV,
      set: function (v) {
        v = v == null ? '' : String(v);
        if (H.busy) { _nativeValue.set.call(ta, v); return; }
        catchUp();
        var b = sel(), st = ta.scrollTop;
        _nativeValue.set.call(ta, v);
        ta.scrollTop = st;
        if (v !== top().v) { push(v, b, sel(), 'prog'); notify(); }
      }
    });
    ta.setRangeText = function () {
      catchUp();
      var b = sel();
      var r = _nativeSetRangeText.apply(ta, arguments);
      var v = getV();
      if (v !== top().v) { push(v, b, sel(), 'prog'); notify(); }
      return r;
    };
  }
  /* Cover every textarea the user can edit, including ones Phabricator
     creates later (inline comment dialogs). */
  Array.prototype.forEach.call(document.querySelectorAll('textarea'), makeUndoable);
  document.addEventListener('focusin', function (e) { if (e.target && e.target.tagName === 'TEXTAREA') makeUndoable(e.target); }, true);
  document.addEventListener('mousedown', function (e) {
    var bar = e.target && e.target.closest && e.target.closest('.remarkup-assist-bar');
    if (bar && bar.parentElement) Array.prototype.forEach.call(bar.parentElement.querySelectorAll('textarea'), makeUndoable);
  }, true);
  window.addEventListener('keydown', function (e) {
    var t = e.target;
    if (!t || t.tagName !== 'TEXTAREA' || !(e.ctrlKey || e.metaKey) || e.altKey || e.isComposing) return;
    var k = (e.key || '').toLowerCase(), c = e.code;
    var isZ = k === 'z' || c === 'KeyZ', isY = k === 'y' || c === 'KeyY';
    if (!(isZ || (isY && !e.shiftKey))) return;
    makeUndoable(t);
    e.preventDefault(); e.stopPropagation();
    if (isZ && !e.shiftKey) t._pheUndo.undo(); else t._pheUndo.redo();
  }, true);

  function getPreviewEl(multi, container) {
    if (!multi) {
      var c1 = document.querySelector('.phui-comment-preview-view div.phui-timeline-view');
      if (c1) return c1;
      var c2 = document.querySelector('.phui-remarkup-preview');
      if (c2) return c2;
    }
    /* inline preview: use this editor's own eye button and preview (another
       editor on the page may have one open too) */
    var own = container && container.querySelector('div.fa-eye');
    var btns = document.querySelectorAll('div.fa-eye'); if (!own && !btns.length) return null;
    var btn = (own || btns[btns.length - 1]).parentElement;
    if (!btn.classList.contains('preview-active')) btn.click();
    return (container && container.querySelector('.remarkup-inline-preview')) ||
      document.querySelector('.remarkup-inline-preview') || null;
  }
  /* Phabricator keeps the add-comment preview panel hidden (display:none)
     until there is text, and hides it again when the comment is empty; a
     hidden ancestor makes the preview pane invisible and every heading
     position 0.  Keep such ancestors shown while editing. */
  var _forcedShown = [];
  function showPreviewAncestors(pv) {
    for (var el = pv && pv.parentElement; el && el !== document.body; el = el.parentElement) {
      if (getComputedStyle(el).display === 'none') { el.classList.add('phe-force-show'); _forcedShown.push(el); }
    }
  }
  function restorePreviewAncestors() {
    _forcedShown.forEach(function (el) { el.classList.remove('phe-force-show'); });
    _forcedShown = [];
  }
  function setPreview(on) {
    var btns = document.querySelectorAll('div.fa-eye'); if (!btns.length) return;
    var btn = btns[btns.length - 1].parentElement;
    if (on !== btn.classList.contains('preview-active')) btn.click();
  }
  function hideDialog(hide) {
    var mask = document.querySelector('.jx-mask');
    var dlg = document.querySelector('.jx-client-dialog');
    if (mask) mask.style.display = hide ? 'none' : '';
    if (dlg) dlg.classList.toggle('phe-offscreen', hide);
  }

  /* ────────────────── LAYOUT ────────────────── */
  /* View mode, as in HackMD: 'edit' (editor only), 'both' (split) or 'view'
     (preview only).  The hidden pane is moved off-screen rather than removed,
     so it keeps its layout and scroll sync, the minimap and Locate keep
     working, and switching back lands on the same place. */
  var VIEW_MODES = ['edit', 'both', 'view'];
  var _viewMode = (function () {
    try { var m = localStorage.getItem('phe.viewMode'); if (VIEW_MODES.indexOf(m) >= 0) return m; } catch (e) { }
    return 'both';
  })();
  function paneTop() { return 44; }
  /* left / width (in %) and visibility of each pane for the current mode */
  function editorBox() {
    if (_viewMode === 'edit') return { left: 0, width: 100, hidden: false };
    if (_viewMode === 'view') return { left: -$.lpct, width: $.lpct, hidden: true };
    return { left: 0, width: $.lpct, hidden: false };
  }
  function previewBox() {
    if (_viewMode === 'edit') return { left: 100, width: 100 - $.lpct, hidden: true };
    if (_viewMode === 'view') return { left: 0, width: 100, hidden: false };
    return { left: $.lpct, width: 100 - $.lpct, hidden: false };
  }
  function applyLeft(container) {
    var pt = paneTop(), eb = editorBox();
    container.setAttribute('style',
      'position:fixed!important;top:' + pt + 'px!important;bottom:0!important;left:' + eb.left + '%!important;' +
      'width:' + eb.width + '%!important;z-index:9990!important;background:' + BG + '!important;' +
      (eb.hidden ? 'visibility:hidden!important;' : '') +
      'display:flex!important;flex-direction:column!important;overflow:hidden!important;box-sizing:border-box!important;');
    var bar = container.querySelector('.remarkup-assist-bar');
    if (bar) bar.style.cssText = 'flex-shrink:0!important;position:relative!important;z-index:100!important;background:' + BG + '!important;pointer-events:auto!important;';
    var ta = container.querySelector('textarea'); if (!ta) return;
    var node = ta.parentElement;
    while (node && node !== container) {
      node.style.cssText = 'flex:1!important;min-height:0!important;display:flex!important;flex-direction:column!important;position:relative!important;overflow:hidden!important;';
      node = node.parentElement;
    }
    Object.assign(ta.style, {
      flex: '1', minHeight: '0', width: '100%', boxSizing: 'border-box',
      resize: 'none', border: 'none', outline: 'none', padding: '18px 20px', background: 'transparent', color: TEXT, caretColor: TK.accentFg,
      position: 'relative', zIndex: '2', overflowY: 'auto', display: 'block'
    });
    positionUpdateBtn();
  }
  /* The manual "↻ Update" button: only when auto preview is off and the
     preview is on screen; bottom-left of the preview pane. */
  function positionUpdateBtn() {
    var btn = document.getElementById('_PHE_PVUPD');
    if (!btn) return;
    btn.style.display = ($.autoPreview || _viewMode === 'edit') ? 'none' : 'block';
    var leftPx = window.innerWidth * previewBox().left / 100;
    btn.style.left = (_viewMode === 'view' ? 16 : Math.max(16, leftPx - 130)) + 'px';
  }
  function applyRight(preview) {
    var pt = paneTop(), pb = previewBox();
    preview.classList.add('phe-pv');
    preview.setAttribute('style',
      'position:fixed!important;top:' + pt + 'px!important;bottom:0!important;' +
      'left:' + pb.left + '%!important;width:' + pb.width + '%!important;z-index:9990!important;' +
      /* explicit: the inline preview lives inside the editor container,
         which View mode hides, and visibility is inherited */
      'visibility:' + (pb.hidden ? 'hidden' : 'visible') + '!important;' +
      'background:' + BG2 + '!important;overflow-y:auto!important;' +
      'padding:18px 24px!important;box-sizing:border-box!important;color:' + TEXT + '!important;');
    positionUpdateBtn();
  }
  function applyDivider() {
    var pt = paneTop();
    DIV.setAttribute('style',
      'position:fixed;top:' + pt + 'px;bottom:0;left:' + $.lpct + '%;transform:translateX(-50%);' +
      'width:7px;z-index:999998;background:' + DVBG + ';display:' + (_viewMode === 'both' ? 'block' : 'none') + ';');
  }
  /* Switch Edit / Both / View, keeping the reading position. */
  function setViewMode(m) {
    if (VIEW_MODES.indexOf(m) < 0) return;
    /* In View mode the user scrolls the preview and the hidden editor
       follows, so the editor's position is the one to keep either way. */
    var frac = editorScrollFraction();
    _viewMode = m;
    try { localStorage.setItem('phe.viewMode', m); } catch (e) { }
    Array.prototype.forEach.call(document.querySelectorAll('#_PHE_VIEW button'), function (b) {
      b.classList.toggle('on', b.getAttribute('data-m') === m);
    });
    relayoutPanes(frac);
    if ($.active && m !== 'view' && $.activeTA) focusNoScroll($.activeTA);
  }
  /* Changing a pane's width rewraps its text, so a fixed scrollTop lands on a
     different line afterwards.  Remember where the editor was (as a fraction
     of its scroll range), relayout, then put the editor back there and
     realign the preview to it. */
  function editorScrollFraction() {
    var ta = $.activeTA; if (!ta) return null;
    var max = ta.scrollHeight - ta.clientHeight;
    return max > 0 ? ta.scrollTop / max : 0;
  }
  function relayoutPanes(frac) {
    if (!$.active) return;
    if (frac === undefined) frac = editorScrollFraction();
    if ($.remarkEl) applyLeft($.remarkEl);
    if ($.previewEl) applyRight($.previewEl);
    applyDivider();
    positionMinimap();
    var ta = $.activeTA;
    if (frac == null || !ta) return;
    ta.scrollTop = frac * Math.max(0, ta.scrollHeight - ta.clientHeight);
    if ($.syncer) $.syncer.syncFromEditor();
  }
  function updateSplit(pct, frac) {
    $.lpct = Math.max(15, Math.min(85, pct));
    relayoutPanes(frac);
  }
  /* By the time 'resize' fires the text has already rewrapped, so use the
     fraction recorded on the editor's last scroll instead of measuring now. */
  var _lastEdFrac = null;
  window.addEventListener('resize', function () {
    relayoutPanes(_lastEdFrac != null ? _lastEdFrac : undefined);
  });

  /* ════════════════════════════════════════════════════════════
     SCROLL SYNC — piecewise-linear between matching headings
     A single whole-document ratio drifts wherever the source and the
     rendered output have different heights (images, tables, code blocks).
     Instead, every `=` heading that exists on both sides is an anchor, and
     scroll positions are interpolated between neighbouring anchors.  With no
     matched headings this degrades to the old whole-document ratio.
     ════════════════════════════════════════════════════════════ */
  function ScrollSyncer(ta) {
    var self = this;
    var editorDriving = false, previewDriving = false;
    var edLock = null, pvLock = null;
    var LOCK_MS = 80;
    var _lockedBySelection = false;
    var _selLockCleanup = null;
    function pv() { return $.previewEl; }

    /* Hidden copy of the textarea text, laid out exactly like the backdrop,
       used to measure where a source line sits in textarea scroll space. */
    var mirror = document.createElement('div');
    mirror.className = 'phe-bd';
    mirror.setAttribute('aria-hidden', 'true');
    mirror.style.visibility = 'hidden';
    ta.parentElement.insertBefore(mirror, ta);

    var cache = null; /* { sig, pvEl, ta: [], pv: [], lineY: {li: y} } */
    function signature(p) {
      return ta.value.length + '|' + ta.scrollHeight + '|' + ta.clientHeight + '|' + ta.clientWidth + '|' +
        p.scrollHeight + '|' + p.clientHeight + '|' + p.clientWidth;
    }
    function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
    function measureLines(lis) {
      var want = Object.create(null);
      lis.forEach(function (li) { want[li] = true; });
      syncBackdropStyles(ta, mirror, $.assistBar);
      mirror.innerHTML = ta.value.split('\n').map(function (line, li) {
        return want[li] ? '<span data-li="' + li + '">' + esc(line) + '</span>' : esc(line);
      }).join('\n') + '\n';
      var out = Object.create(null);
      Array.prototype.forEach.call(mirror.querySelectorAll('span[data-li]'), function (sp) {
        out[sp.getAttribute('data-li')] = sp.offsetTop;
      });
      mirror.innerHTML = '';
      return out;
    }
    function anchors() {
      var p = pv(); if (!p) return null;
      var sig = signature(p);
      if (cache && cache.sig === sig && cache.pvEl === p) return cache;
      var taMax = Math.max(0, ta.scrollHeight - ta.clientHeight);
      var pvMax = Math.max(0, p.scrollHeight - p.clientHeight);
      var entries = matchHeadings().filter(function (en) { return en.li >= 0; });
      var lineY = measureLines(entries.map(function (en) { return en.li; }));
      var A = [0], B = [0];
      entries.forEach(function (en) {
        if (!en.h) return;
        var y = lineY[en.li], q = pvContentTop(en.h);
        if (y == null || q == null) return;
        /* keep anchors strictly increasing on both sides and inside the range */
        if (y <= A[A.length - 1] || q <= B[B.length - 1] || y >= taMax || q >= pvMax) return;
        A.push(y); B.push(q);
      });
      A.push(taMax); B.push(pvMax);
      cache = { sig: sig, pvEl: p, ta: A, pv: B, lineY: lineY };
      return cache;
    }
    function interp(v, from, to) {
      for (var i = 0; i < from.length - 1; i++) {
        if (v <= from[i + 1]) {
          var span = from[i + 1] - from[i];
          var t = span > 0 ? (v - from[i]) / span : 0;
          return to[i] + Math.max(0, Math.min(1, t)) * (to[i + 1] - to[i]);
        }
      }
      return to[to.length - 1];
    }
    function holdEditor() {
      editorDriving = true; clearTimeout(edLock);
      edLock = setTimeout(function () { editorDriving = false; }, LOCK_MS);
    }
    function previewTopForEditor() {
      var a = anchors(); return a ? interp(ta.scrollTop, a.ta, a.pv) : null;
    }

    function onEditorScroll() {
      var p = pv(); if (!p || previewDriving || _lockedBySelection) return;
      holdEditor();
      var t = previewTopForEditor();
      if (t != null) p.scrollTop = t;
    }
    ta.addEventListener('scroll', onEditorScroll);
    /* Use capture-phase listener on document so it works regardless of which
       DOM node is the current preview (survives Phabricator DOM replacement). */
    function onPreviewScroll(e) {
      var p = pv(); if (!p || e.target !== p || editorDriving) return;
      previewDriving = true; clearTimeout(pvLock);
      pvLock = setTimeout(function () { previewDriving = false; }, LOCK_MS);
      var a = anchors(); if (!a) return;
      ta.scrollTop = interp(p.scrollTop, a.pv, a.ta);
    }
    document.addEventListener('scroll', onPreviewScroll, true);
    /* Align the preview to the editor's current position (e.g. after the
       preview re-renders or the panes are resized). */
    self.syncFromEditor = function () {
      var p = pv(); if (!p) return;
      holdEditor();
      var t = previewTopForEditor();
      if (t != null) p.scrollTop = t;
    };
    /* Preview scroll position that corresponds to source line `li`, or null
       when that line is not a measured heading line. */
    self.previewTopForLine = function (li) {
      var a = anchors(); if (!a || a.lineY[li] == null) return null;
      return interp(Math.min(a.lineY[li], a.ta[a.ta.length - 1]), a.ta, a.pv);
    };
    /* Lock editor→preview sync; resume automatically on next user wheel/touch scroll */
    /* Scroll one pane without the other following it (once). */
    self.scrollPreviewQuietly = function (top) {
      var p = pv(); if (!p) return;
      holdEditor(); p.scrollTop = top;
    };
    self.scrollEditorQuietly = function (top) {
      previewDriving = true; clearTimeout(pvLock);
      pvLock = setTimeout(function () { previewDriving = false; }, LOCK_MS);
      ta.scrollTop = top;
    };
    self.lockEditorSync = function () {
      _lockedBySelection = true;
      if (_selLockCleanup) { _selLockCleanup(); }
      function unlock() { _lockedBySelection = false; _selLockCleanup = null; }
      window.addEventListener('wheel', unlock, { capture: true, once: true });
      window.addEventListener('touchmove', unlock, { capture: true, once: true });
      _selLockCleanup = function () {
        window.removeEventListener('wheel', unlock, true);
        window.removeEventListener('touchmove', unlock, true);
      };
    };
    self.invalidate = function () { cache = null; };
    self.destroy = function () {
      clearTimeout(edLock); clearTimeout(pvLock);
      if (_selLockCleanup) { _selLockCleanup(); _selLockCleanup = null; }
      ta.removeEventListener('scroll', onEditorScroll);
      document.removeEventListener('scroll', onPreviewScroll, true);
      if (mirror.parentElement) mirror.parentElement.removeChild(mirror);
      cache = null;
    };
  }

  /* If selection is inside rendered LaTeX, return candidate raw-source strings to search in textarea */
  function getLatexCandidates(range) {
    var node = range.startContainer;
    var el = node.nodeType === 3 ? node.parentElement : node;
    if (!el || !el.closest) return null;
    var katexEl = el.closest(
      '.katex,.katex-display,.remarkup-latex,[data-katex-source],[data-latex],[class*="katex"]'
    );
    if (!katexEl) return null;
    function mkCands(raw) {
      var s = (raw || '').trim();
      return s ? [s, '$' + s + '$', '$$' + s + '$$'] : null;
    }
    var dataAttrs = ['data-katex-source', 'data-latex', 'data-original', 'title'];
    var cur = katexEl;
    while (cur && cur !== $.previewEl) {
      for (var ai = 0; ai < dataAttrs.length; ai++) {
        var v = cur.getAttribute(dataAttrs[ai]);
        if (v) return mkCands(v);
      }
      var sc = cur.querySelector(':scope > script[type^="math/"]');
      if (sc) return mkCands(sc.textContent);
      var mxp = cur.querySelector(':scope > .MathJax_Preview');
      if (mxp) return mkCands(mxp.textContent);
      cur = cur.parentElement;
    }
    return mkCands(katexEl.getAttribute('aria-label'));
  }

  /* ════════════════════════════════════════════════════════════
     LOCATE — matching highlight between editor and preview
     Selecting text on either side highlights the same text on the other.

     The two sides never hold exactly the same characters: the source has
     markup (**, //, `, [[target|text]], | table pipes, = headings…) and
     parts that are never shown (link targets, {F123} embeds, ``` fences);
     the preview has generated text (object titles, …) and different
     whitespace.  So both sides are reduced to their letters and digits
     (lower-cased, CJK included), each remembering where every character
     came from, and the two strings are aligned character by character,
     re-synchronising over the stretches that exist on one side only.  A
     selection is mapped through that alignment: whatever visible
     characters it covers are highlighted on the other side, wherever its
     edges fall.  LaTeX keeps a dedicated lookup of its TeX source.
     ════════════════════════════════════════════════════════════ */
  var _prevSelTimer = null;
  var _previewSelSyncEnabled = true;
  var _pvTextVer = 0;
  var WORD_RE = /[\p{L}\p{N}]/u;

  function lowerChar(c) { var l = c.toLowerCase(); return l.length === 1 ? l : c; }

  /* Source side: visible letters/digits and their positions in the text. */
  var _srcProj = null;
  function srcProjection(text) {
    if (_srcProj && _srcProj.text === text) return _srcProj;
    var hide = new Uint8Array(text.length), m, re;
    function mark(a, b) { for (var i = a; i < b; i++) hide[i] = 1; }
    re = /\[\[[^|\]\n]*\|/g; while ((m = re.exec(text))) mark(m.index, m.index + m[0].length);           /* [[target|text]] */
    re = /\]\([^)\n]*\)/g; while ((m = re.exec(text))) mark(m.index + 1, m.index + m[0].length);         /* [text](url) */
    re = /\{(?:[FM]\d+|icon\b|img\b)[^{}\n]*\}/g; while ((m = re.exec(text))) mark(m.index, m.index + m[0].length); /* embeds */
    re = /^\s*```.*$/gm; while ((m = re.exec(text))) { mark(m.index, m.index + m[0].length); if (!m[0].length) re.lastIndex++; }
    var chars = [], pos = [];
    for (var i = 0; i < text.length; i++) {
      if (hide[i]) continue;
      var c = text.charAt(i);
      if (WORD_RE.test(c)) { chars.push(lowerChar(c)); pos.push(i); }
    }
    _srcProj = { text: text, s: chars.join(''), pos: pos };
    return _srcProj;
  }

  /* Preview side: visible letters/digits and the text node + offset of each. */
  var LOCATE_SKIP = 'script,style,.katex-mathml,.MathJax_Preview,[aria-hidden="true"],.aural-only';
  var _renProj = null;
  function renProjection(root) {
    if (_renProj && _renProj.root === root && _renProj.ver === _pvTextVer) return _renProj;
    var nodes = [], offs = [], chars = [];
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        var sk = n.parentElement && n.parentElement.closest(LOCATE_SKIP);
        return sk && root.contains(sk) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
      }
    });
    var n;
    while ((n = w.nextNode())) {
      var v = n.nodeValue;
      for (var i = 0; i < v.length; i++) {
        var c = v.charAt(i);
        if (WORD_RE.test(c)) { chars.push(lowerChar(c)); nodes.push(n); offs.push(i); }
      }
    }
    _renProj = { root: root, ver: _pvTextVer, s: chars.join(''), nodes: nodes, offs: offs };
    return _renProj;
  }

  /* Character alignment of a and b: ab[i] = index in b matched to a[i]
     (or -1), ba likewise.  On a mismatch, look ahead for the next K-char
     anchor on either side and skip whichever side needs the shorter jump. */
  function alignSeq(a, b) {
    var n = a.length, m = b.length, ab = new Int32Array(n), ba = new Int32Array(m);
    ab.fill(-1); ba.fill(-1);
    var i = 0, j = 0, K = 6, W = 4000;
    while (i < n && j < m) {
      if (a.charCodeAt(i) === b.charCodeAt(j)) { ab[i] = j; ba[j] = i; i++; j++; continue; }
      var pj = -1, pi = -1;
      if (i + K <= n) { pj = b.substring(j, j + W + K).indexOf(a.substr(i, K)); }
      if (j + K <= m) { pi = a.substring(i, i + W + K).indexOf(b.substr(j, K)); }
      if (pj < 0 && pi < 0) { i++; j++; continue; }            /* changed character */
      if (pi < 0 || (pj >= 0 && pj <= pi)) j += pj; else i += pi; /* text on one side only */
    }
    return { ab: ab, ba: ba };
  }

  var _align = null;
  function locateAlignment() {
    var ta = $.activeTA, pv = $.previewEl;
    if (!ta || !pv) return null;
    var A = srcProjection(ta.value), B = renProjection(pv);
    if (!_align || _align.A !== A || _align.B !== B) {
      var r = alignSeq(A.s, B.s);
      _align = { A: A, B: B, ab: r.ab, ba: r.ba };
    }
    return _align;
  }
  function lowerBound(arr, x) { var lo = 0, hi = arr.length; while (lo < hi) { var mid = (lo + hi) >> 1; if (arr[mid] < x) lo = mid + 1; else hi = mid; } return lo; }

  /* Source range [s, e) → DOM Range in the preview, or null. */
  function srcRangeToPreview(s, e) {
    var al = locateAlignment(); if (!al) return null;
    var P = al.A.pos, B = al.B, lo = lowerBound(P, s), hi = lowerBound(P, e) - 1;
    var b0 = -1, b1 = -1, k;
    for (k = lo; k <= hi; k++) if (al.ab[k] >= 0) { if (b0 < 0) b0 = al.ab[k]; b1 = al.ab[k]; }
    var r = document.createRange();
    try {
      if (b0 >= 0) {
        r.setStart(B.nodes[b0], B.offs[b0]); r.setEnd(B.nodes[b1], B.offs[b1] + 1);
        return r;
      }
      /* nothing visible selected (e.g. just {F123}): point between the
         nearest matched neighbours, which is where it was rendered */
      var L = lo - 1; while (L >= 0 && al.ab[L] < 0) L--;
      var R = hi + 1; while (R < P.length && al.ab[R] < 0) R++;
      if (L < 0 && R >= P.length) return null;
      if (L >= 0) r.setStart(B.nodes[al.ab[L]], B.offs[al.ab[L]] + 1); else r.setStart(B.nodes[al.ab[R]], B.offs[al.ab[R]]);
      if (R < P.length) r.setEnd(B.nodes[al.ab[R]], B.offs[al.ab[R]]); else r.collapse(true);
      return r;
    } catch (err) { return null; }
  }

  /* DOM Range in the preview → source range {start, end}, or null. */
  function previewRangeToSrc(range) {
    var al = locateAlignment(); if (!al) return null;
    var B = al.B, n = B.nodes.length;
    function cmp(k, d) { try { return range.comparePoint(B.nodes[k], B.offs[k] + d); } catch (e) { return 1; } }
    var lo = 0, hi = n, mid;
    while (lo < hi) { mid = (lo + hi) >> 1; if (cmp(mid, 0) < 0) lo = mid + 1; else hi = mid; }
    var first = lo;
    hi = n;
    while (lo < hi) { mid = (lo + hi) >> 1; if (cmp(mid, 1) <= 0) lo = mid + 1; else hi = mid; }
    var last = lo - 1, a0 = -1, a1 = -1;
    for (var k = first; k <= last; k++) if (al.ba[k] >= 0) { if (a0 < 0) a0 = al.ba[k]; a1 = al.ba[k]; }
    if (a0 < 0) return null;
    return { start: al.A.pos[a0], end: al.A.pos[a1] + 1 };
  }

  /* ── marks ── */
  function glowAt(r) {
    if (!r || !(r.width > 0 || r.height > 0)) return;
    var g = document.getElementById('_PHE_SEL_GLOW');
    if (!g) { g = document.createElement('div'); g.id = '_PHE_SEL_GLOW'; document.body.appendChild(g); }
    g.style.cssText = 'position:fixed;pointer-events:none;z-index:9992;border-radius:2px;' +
      'top:' + r.top + 'px;left:' + r.left + 'px;width:' + Math.max(2, r.width) + 'px;height:' + r.height + 'px;animation:none;';
    void g.offsetWidth;
    g.style.animation = 'phe-glow-ring 1.4s ease-out forwards';
  }
  /* editor side: drawn in the selection backdrop */
  function clearPreviewSelHighlight() {
    if ($.selHighlight) $.selHighlight.innerHTML = '';
    var g = document.getElementById('_PHE_SEL_GLOW');
    if (g) g.style.animation = 'none';
  }
  function showEditorMark(start, end) {
    var ta = $.activeTA, taValue = ta.value;
    function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
    $.selHighlight.innerHTML =
      esc(taValue.substring(0, start)) +
      '<span class="phe-preview-sel">' + esc(taValue.substring(start, end)) + '</span>' +
      esc(taValue.substring(end)).replace(/\n$/, '\n\n');
    /* scroll the editor only if the match is off-screen, without dragging the preview along */
    var t = textareaRevealTop(ta, start);
    if (t != null) { if ($.syncer) $.syncer.scrollEditorQuietly(t); else ta.scrollTop = t; }
    $.selHighlight.scrollTop = ta.scrollTop;
    var span = $.selHighlight.querySelector('.phe-preview-sel');
    if (span) glowAt(span.getBoundingClientRect());
  }
  /* preview side: CSS Custom Highlight API (no DOM change in the preview),
     or positioned boxes where it isn't available */
  var _hasHighlightApi = typeof CSS !== 'undefined' && CSS.highlights && typeof Highlight === 'function';
  var _pvMarkRange = null, _pvMarkLayer = null;
  function drawPreviewBoxes() {
    if (!_pvMarkLayer) return;
    _pvMarkLayer.innerHTML = '';
    if (!_pvMarkRange || !$.previewEl) return;
    var pr = $.previewEl.getBoundingClientRect();
    Array.prototype.forEach.call(_pvMarkRange.getClientRects(), function (r) {
      if (r.bottom < pr.top || r.top > pr.bottom) return;
      var d = document.createElement('div'); d.className = 'phe-locate-box';
      d.style.cssText = 'left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px;';
      _pvMarkLayer.appendChild(d);
    });
  }
  function clearPreviewMark() {
    _pvMarkRange = null;
    if (_hasHighlightApi) CSS.highlights.delete('phe-locate');
    if (_pvMarkLayer) _pvMarkLayer.innerHTML = '';
  }
  function showPreviewMark(range) {
    var pv = $.previewEl;
    _pvMarkRange = range;
    if (_hasHighlightApi) CSS.highlights.set('phe-locate', new Highlight(range));
    else if (!_pvMarkLayer) {
      _pvMarkLayer = document.createElement('div'); _pvMarkLayer.id = '_PHE_LOCATE_LAYER';
      document.body.appendChild(_pvMarkLayer);
      document.addEventListener('scroll', function () { if (_pvMarkRange) drawPreviewBoxes(); }, true);
    }
    var r = range.getBoundingClientRect(), pr = pv.getBoundingClientRect();
    if (r.top < pr.top || r.bottom > pr.bottom) {
      var t = Math.max(0, pv.scrollTop + (r.top - pr.top) - pv.clientHeight * 0.35);
      if ($.syncer) $.syncer.scrollPreviewQuietly(t); else pv.scrollTop = t;
      r = range.getBoundingClientRect();
    }
    if (!_hasHighlightApi) drawPreviewBoxes();
    glowAt(r);
  }

  /* ── preview selection → editor ── */
  function syncPreviewSelectionToEditor() {
    if (!$.active || !$.previewEl || !$.activeTA || !$.selHighlight) return;
    var sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) { clearPreviewSelHighlight(); return; }
    var range = sel.getRangeAt(0);
    if (!$.previewEl.contains(range.commonAncestorContainer)) { clearPreviewSelHighlight(); return; }
    var taValue = $.activeTA.value, start = -1, end = -1;
    /* 1. LaTeX: find its TeX source */
    var latexCands = getLatexCandidates(range);
    if (latexCands) {
      for (var ci = 0; ci < latexCands.length; ci++) {
        var fi = taValue.indexOf(latexCands[ci]);
        if (fi >= 0) { start = fi; end = fi + latexCands[ci].length; break; }
      }
    }
    /* 2. everything else: through the character alignment */
    if (start < 0) {
      var m = previewRangeToSrc(range);
      if (m) { start = m.start; end = m.end; }
    }
    if (start < 0) { clearPreviewSelHighlight(); return; }
    clearPreviewMark();
    showEditorMark(start, end);
  }

  /* ── editor selection → preview ── */
  function syncEditorSelectionToPreview() {
    var ta = $.activeTA;
    if (!$.active || !ta || !$.previewEl || _viewMode === 'edit') return;
    var s = ta.selectionStart, e = ta.selectionEnd;
    if (s === e) { clearPreviewMark(); return; }
    var r = srcRangeToPreview(s, e);
    if (!r) { clearPreviewMark(); return; }
    clearPreviewSelHighlight();
    showPreviewMark(r);
  }

  function onLocateSelection() {
    if (!$.active || !_previewSelSyncEnabled) return;
    var ta = $.activeTA, sel = window.getSelection();
    var inPreview = sel && !sel.isCollapsed && sel.rangeCount && $.previewEl &&
      $.previewEl.contains(sel.getRangeAt(0).commonAncestorContainer);
    if (inPreview) { syncPreviewSelectionToEditor(); return; }
    if (ta && document.activeElement === ta) { syncEditorSelectionToPreview(); return; }
    clearPreviewSelHighlight();
  }
  function schedLocate() { clearTimeout(_prevSelTimer); _prevSelTimer = setTimeout(onLocateSelection, 80); }
  document.addEventListener('selectionchange', schedLocate);
  /* textarea selections don't always raise 'selectionchange' */
  ['select', 'mouseup', 'keyup'].forEach(function (t) {
    document.addEventListener(t, function (e) { if (e.target && e.target === $.activeTA) schedLocate(); }, true);
  });
  /* typing moves text around: drop stale marks */
  document.addEventListener('input', function (e) {
    if (e.target && e.target === $.activeTA) { clearPreviewMark(); clearPreviewSelHighlight(); }
  }, true);


  /* ════════════════════════════════════════════════════════════
     MINIMAP TOC
     ════════════════════════════════════════════════════════════ */
  var MM = document.createElement('div'); MM.id = '_PHE_MM';
  var MM_TIP = document.createElement('div'); MM_TIP.id = '_PHE_MM_TIP';
  document.body.appendChild(MM_TIP);

  /* ── Hierarchy panel for headings deeper than the two button levels ──
     Hovering a button whose section has deeper headings shows a sliver of
     the panel at the screen's right edge; moving the pointer onto it slides
     the panel fully into view (over the minimap).  Long lists scroll. */
  var MM_HIER = document.createElement('div'); MM_HIER.id = '_PHE_MM_HIER';
  document.body.appendChild(MM_HIER);
  var _hierFor = null, _hierTimer = null, HIER_SLIVER = 14;
  function hierHide() {
    clearTimeout(_hierTimer); _hierFor = null;
    MM_HIER.classList.remove('peek', 'open'); MM_HIER.innerHTML = '';
  }
  /* slide the panel out past the right edge, then drop it */
  function hierSlideOut() {
    clearTimeout(_hierTimer);
    if (!MM_HIER.classList.contains('peek') && !MM_HIER.classList.contains('open')) return;
    _hierFor = null;
    MM_HIER.style.transform = 'translateX(' + (MM_HIER.offsetWidth + 4) + 'px)';
    _hierTimer = setTimeout(hierHide, 320);
  }
  function hierSchedHide() { clearTimeout(_hierTimer); _hierTimer = setTimeout(hierSlideOut, 400); }
  function hierPlace(open) {
    var w = MM_HIER.offsetWidth, h = MM_HIER.offsetHeight;
    /* peek: only a sliver at the screen edge; open: slid fully into view with
       its right edge still at the screen edge, so it stays under the pointer
       that just reached that edge (it covers the minimap while open) */
    var x = open ? 0 : w - HIER_SLIVER;
    MM_HIER.style.transform = 'translateX(' + x + 'px)';
    /* vertically centred on the hovered button (kept on screen), so moving
       the pointer straight right from the button always lands on the panel;
       read live, since unfolding a group can move the minimap */
    var it = MM_HIER._item && MM_HIER._item.isConnected ? MM_HIER._item.getBoundingClientRect() : null;
    var y = (it ? it.top + it.height / 2 : window.innerHeight / 2) - h / 2;
    MM_HIER.style.top = Math.max(8, Math.min(window.innerHeight - h - 8, y)) + 'px';
  }
  function hierPeek(node, itemEl) {
    clearTimeout(_hierTimer);
    if (_hierFor === node && MM_HIER.classList.contains('peek')) { hierPlace(false); return; }
    var rows = node.hierRows ? node.hierRows() : [];
    if (!rows.length) { if (!MM_HIER.classList.contains('open')) hierHide(); return; }
    _hierFor = node;
    MM_HIER.innerHTML = '';
    var minD = Math.min.apply(null, rows.map(function (r) { return r.depth; }));
    rows.forEach(function (r) {
      var d = document.createElement('div');
      d.className = 'mm-hier-item d' + (r.depth - minD + 1);
      d.style.paddingLeft = (10 + (r.depth - minD) * 12) + 'px';
      d.textContent = r.en.label; d.title = r.en.label;
      d.addEventListener('click', function (e) { e.stopPropagation(); r.en.scroll(); });
      MM_HIER.appendChild(d);
    });
    MM_HIER._item = itemEl;
    MM_HIER.style.transition = 'none';
    MM_HIER.classList.remove('open'); MM_HIER.classList.add('peek');
    hierPlace(false);
    void MM_HIER.offsetWidth;
    MM_HIER.style.transition = '';
  }
  MM_HIER.addEventListener('mouseenter', function () {
    clearTimeout(_hierTimer);
    if (!_hierFor) return;
    MM_HIER.classList.remove('peek'); MM_HIER.classList.add('open');
    MM_TIP.style.opacity = '0';
    hierPlace(true);
  });
  /* leaving: slide back to the sliver at once, then out of view unless the
     pointer returns to the panel or its button */
  MM_HIER.addEventListener('mouseleave', function () {
    if (_hierFor && MM_HIER.classList.contains('open')) {
      MM_HIER.classList.remove('open'); MM_HIER.classList.add('peek');
      hierPlace(false);
    }
    hierSchedHide();
  });
  /* the wheel scrolls the list, never the page behind it */
  MM_HIER.addEventListener('wheel', function (e) {
    var atTop = MM_HIER.scrollTop <= 0, atEnd = MM_HIER.scrollTop + MM_HIER.clientHeight >= MM_HIER.scrollHeight - 1;
    if ((e.deltaY < 0 && atTop) || (e.deltaY > 0 && atEnd)) e.preventDefault();
    e.stopPropagation();
  }, { passive: false });

  (function () {
    var ns = 'http://www.w3.org/2000/svg';
    function mkArrow(up) {
      var btn = document.createElement('div'); btn.className = 'phe-mm-arrow';
      var svg = document.createElementNS(ns, 'svg'); svg.setAttribute('viewBox', '0 0 12 12');
      var pl = document.createElementNS(ns, 'polyline');
      pl.setAttribute('points', up ? '2,8 6,4 10,8' : '2,4 6,8 10,4');
      svg.appendChild(pl); btn.appendChild(svg); return btn;
    }
    MM._up = mkArrow(true);
    MM._dn = mkArrow(false);
    MM._lines = document.createElement('div'); MM._lines.className = 'phe-mm-lines';
    MM.appendChild(MM._up); MM.appendChild(MM._lines); MM.appendChild(MM._dn);
    document.body.appendChild(MM);
  })();
  /* Leaving the minimap folds every open group back up. */
  MM.addEventListener('mouseleave', function () {
    hierSchedHide();
    Array.prototype.forEach.call(MM._lines.querySelectorAll('.phe-mm-node.open'), function (el) {
      var node = el._pheNode; if (!node) return;
      clearTimeout(node.t);
      node.t = setTimeout(function () { mmSetOpen(node, false); }, MM_COLLAPSE_MS);
    });
  });

  var _mmItems = [], _mmHeadings = [], _mmRebuildTimer = null, _mmMO = null;
  /* Keys of expanded groups, so a rebuild (e.g. preview re-render) keeps them open. */
  var _mmOpenKeys = Object.create(null);
  var MM_COLLAPSE_MS = 250, MM_ANIM_MS = 200;

  /* ── Position: fixed right=12px, vertically centered.  While a group is
     expanded the top edge is pinned instead, so children unfold downwards. ── */
  function positionMinimap() {
    MM.style.right = '12px';
    if (MM._pinned) return;
    MM.style.top = '50vh';
    MM.style.transform = 'translateY(-50%)';
  }
  /* Pin the current top edge; `extra` is the height about to be added, used
     to nudge the minimap up just enough to keep the unfolded list on screen. */
  function pinMinimap(extra) {
    var r = MM.getBoundingClientRect();
    var top = Math.min(r.top, window.innerHeight - 8 - r.height - (extra || 0));
    MM.style.transform = 'none';
    MM.style.top = Math.max(8, top) + 'px';
    MM._pinned = true;
  }
  function unpinMinimap() {
    if (!MM._pinned || MM._lines.querySelector('.phe-mm-node.open')) return;
    MM._pinned = false;
    positionMinimap();
  }

  /* Truncate to N chars with ellipsis */
  function truncTip(s, n) { s = (s || '').trim(); return s.length > n ? s.substring(0, n) + '…' : s; }

  /* Heading text as the reader sees it: strip remarkup syntax from a source
     heading (**bold**, //italic//, `mono`, ##mono##, [[target|text]], …). */
  function plainHeading(s) {
    s = (s || '')
      .replace(/\[\[\s*[^|\]]*\|\s*([^\]]*?)\s*\]\]/g, '$1')
      .replace(/\[\[\s*([^\]]*?)\s*\]\]/g, '$1')
      .replace(/\[([^\[\]]*)\]\([^)]*\)/g, '$1')
      .replace(/\{(?:[A-Z]\d+|icon\b)[^{}]*\}/g, '');
    var prev;
    do {
      prev = s;
      s = s.replace(/(\*\*|__|~~|!!|##|`)(.+?)\1/g, '$2')
        .replace(/(^|[^:])\/\/(.+?)\/\//g, '$1$2');
    } while (s !== prev);
    return s.replace(/\s+/g, ' ').trim();
  }
  function headingText(h) { return (h.textContent || '').split('\n')[0].trim(); }

  /* Build the minimap from a document-ordered list of entries
     { depth, label, top(), scroll() }.  Depth-0 entries (main headings,
     comments) are the buttons; every entry after one, up to the next, is
     listed — indented by depth — in that button's hierarchy panel.  Entries
     before the first button become buttons. */
  function mmBuild(list) {
    var roots = [], cur = null;
    list.forEach(function (en) {
      var d = en.depth == null ? (en.root ? 0 : 1) : en.depth;
      if (d === 0 || !cur) { cur = { en: en, kids: [], parent: null, rows: [] }; roots.push(cur); return; }
      /* everything below a main heading is listed in its hierarchy panel */
      cur.rows.push({ depth: d, en: en });
    });
    function rowsOf(node) { return function () { return node.rows; }; }
    var keep = Object.create(null);
    (function render(nodes, into, prefix) {
      nodes.forEach(function (node, i) {
        var en = node.en;
        node.key = prefix + en.label + '#' + i;
        var el = document.createElement('div'); el.className = 'phe-mm-node';
        var item = mkMmItem(node.parent ? 'sub' : 'root', en.label, en.scroll);
        el.appendChild(item); into.appendChild(el);
        node.el = el; node.item = item; el._pheNode = node; item._pheNode = node;
        node.hierRows = rowsOf(node);
        item.addEventListener('mouseenter', function () { hierPeek(node, item); });
        /* pre-order keeps _mmItems / _mmHeadings in document order */
        _mmItems.push(item); _mmHeadings.push(en);
        if (!node.kids.length) return;
        node.kidsEl = document.createElement('div'); node.kidsEl.className = 'phe-mm-kids';
        el.appendChild(node.kidsEl);
        render(node.kids, node.kidsEl, node.key + '/');
        wireMmExpand(node);
        if (_mmOpenKeys[node.key]) { el.classList.add('open'); keep[node.key] = true; }
      });
    })(roots, MM._lines, '');
    _mmOpenKeys = keep;
    unpinMinimap();
  }

  /* Hovering a button unfolds its sub-headings right away; leaving the
     group (button + children) folds it again. */
  function wireMmExpand(node) {
    var el = node.el;
    node.item.addEventListener('mouseenter', function () {
      clearTimeout(node.t);
      mmSetOpen(node, true);
    });
    el.addEventListener('mouseenter', function () { clearTimeout(node.t); });
    el.addEventListener('mouseleave', function () {
      clearTimeout(node.t);
      if (el.classList.contains('open')) node.t = setTimeout(function () { mmSetOpen(node, false); }, MM_COLLAPSE_MS);
    });
  }

  function mmSetOpen(node, open) {
    var el = node.el, kids = node.kidsEl;
    if (!kids || !el.isConnected || el.classList.contains('open') === open) return;
    clearTimeout(node.t); clearTimeout(node.animT);
    kids.classList.add('phe-anim');
    if (open) {
      kids.style.maxHeight = '0px'; kids.style.opacity = '0';
      var h = kids.scrollHeight;
      pinMinimap(h);
      el.classList.add('open'); _mmOpenKeys[node.key] = true;
      /* the minimap may have moved: keep the hierarchy panel beside its button */
      if (_hierFor) hierPlace(MM_HIER.classList.contains('open'));
      void kids.offsetHeight;
      kids.style.maxHeight = h + 'px'; kids.style.opacity = '1';
    } else {
      kids.style.maxHeight = kids.scrollHeight + 'px'; kids.style.opacity = '1';
      el.classList.remove('open'); delete _mmOpenKeys[node.key];
      void kids.offsetHeight;
      kids.style.maxHeight = '0px'; kids.style.opacity = '0';
    }
    node.animT = setTimeout(function () {
      kids.classList.remove('phe-anim');
      kids.style.maxHeight = ''; kids.style.opacity = '';
      if (!open) {
        /* nested groups fold together with their parent */
        Array.prototype.forEach.call(kids.querySelectorAll('.phe-mm-node.open'), function (d) {
          d.classList.remove('open');
          if (d._pheNode) { clearTimeout(d._pheNode.t); delete _mmOpenKeys[d._pheNode.key]; }
        });
        unpinMinimap();
      }
    }, MM_ANIM_MS);
  }

  /* Shared minimap item builder: attaches hover tooltip + right-click mark toggle */
  function mkMmItem(cls, label, scrollFn) {
    var item = document.createElement('div');
    item.className = 'phe-mm-item ' + cls;
    item.addEventListener('mouseenter', function () {
      var r = item.getBoundingClientRect();
      MM_TIP.textContent = truncTip(label, 20);
      MM_TIP.style.top = (r.top + r.height / 2) + 'px';
      MM_TIP.style.right = (window.innerWidth - r.left + 8) + 'px';
      MM_TIP.style.transform = 'translateY(-50%)';
      MM_TIP.style.opacity = '1';
    });
    item.addEventListener('mouseleave', function () {
      MM_TIP.style.opacity = '0';
    });
    item.addEventListener('click', scrollFn);
    item.addEventListener('contextmenu', function (e) {
      e.preventDefault();
      item.classList.toggle('marked');
    });
    return item;
  }

  /* ── Edit-mode heading model ──
     Pairs each `=` heading in the editor source with its rendered <h*> in the
     preview, in document order.  Shared by the minimap and the scroll syncer. */
  var PV_H_SEL = 'h1,h2,h3,h4,h5,h6';
  /* Headings a reader can see: skips screen-reader-only ones such as the
     <h3 class="aural-only">Event Timeline</h3> Phabricator puts at the top
     of every timeline, including the comment preview. */
  function visibleHeadings(root) {
    return Array.prototype.filter.call(root.querySelectorAll(PV_H_SEL), function (h) {
      return !h.closest('.aural-only,[aria-hidden="true"],[hidden]');
    });
  }

  /* Reduce a heading to comparable text: rendered <h*> text drops remarkup
     markup (**bold**, [[link|text]], `mono`, …) that the source still has. */
  function normHeading(s) {
    return (s || '')
      .replace(/\[\[[^|\]]*\|([^\]]*)\]\]/g, '$1')
      .replace(/[*\/_~!`#\[\]{}()|=]+/g, '')
      .replace(/\s+/g, ' ').trim().toLowerCase();
  }

  /* `= Heading =` lines in the source, skipping fenced code blocks. */
  /* Headings in the source, as Phabricator's header rule reads them
     (PhutilRemarkupHeaderBlockRule): "= Title =" … "===== Title =====",
     Markdown style "# Title" / "## Title" … "#####", and underlined
     "Title" + "====" (level 1) / "----" (level 2).  Fenced code is skipped. */
  function scanSourceHeadings(text) {
    var out = [], inFence = false, lines = text.split('\n');
    for (var li = 0; li < lines.length; li++) {
      var line = lines[li];
      if (/^\s*```/.test(line)) { inFence = !inFence; continue; }
      if (inFence) continue;
      if (/^(={1,5}|#{2,5}|# )/.test(line)) {
        var lvl = 0;
        while (lvl < 5 && (line.charAt(lvl) === '=' || line.charAt(lvl) === '#')) lvl++;
        var label = line.replace(/^[\s=#]+|[\s=#]+$/g, '');
        if (label) out.push({ level: lvl, label: label, li: li });
        continue;
      }
      var next = lines[li + 1];
      if (next !== undefined && line.trim() && !/^\s*```/.test(line) && /^[-=]{2,}\s*$/.test(next)) {
        out.push({ level: next.charAt(0) === '=' ? 1 : 2, label: line.trim(), li: li });
        li++; /* the underline */
      }
    }
    return out;
  }

  /* Returns entries in document order: { level, label, li, h }.
     li = source line (-1 for preview-only headings), h = rendered heading
     element (null when the preview has not caught up with the source yet).
     When the source and preview have the same heading outline they are paired
     by position, so duplicate or formatted titles still map correctly;
     otherwise each source heading is matched to the next preview heading with
     the same normalised text (levels may be offset). */
  function matchHeadings() {
    var pv = $.previewEl, ta = $.activeTA;
    var src = ta ? scanSourceHeadings(ta.value) : [];
    var pvHs = pv ? visibleHeadings(pv) : [];
    var pvLv = pvHs.map(function (h) { return +h.tagName.charAt(1); });
    /* Phabricator may render `= x =` one level deeper (h2, h1 being the page
       title), so compare the outline shape up to a constant level offset. */
    var dLv = src.length && pvHs.length ? pvLv[0] - src[0].level : 0;
    var sameShape = src.length === pvHs.length &&
      src.every(function (s, i) { return pvLv[i] - s.level === dLv; });
    var pvNorm = sameShape ? null : pvHs.map(function (h) { return normHeading(h.textContent); });
    var entries = [], j = 0;
    function pvOnly(idx) {
      return { level: pvLv[idx], label: (pvHs[idx].textContent || '').split('\n')[0].trim(), li: -1, h: pvHs[idx] };
    }
    src.forEach(function (s, i) {
      var k = -1;
      if (sameShape) k = i;
      else {
        var want = normHeading(s.label);
        for (var c = j; c < pvHs.length; c++) {
          if (pvNorm[c] === want) { k = c; break; }
        }
      }
      if (k < 0) { entries.push({ level: s.level, label: s.label, li: s.li, h: null }); return; }
      for (; j < k; j++) entries.push(pvOnly(j));
      entries.push({ level: s.level, label: s.label, li: s.li, h: pvHs[k] });
      j = k + 1;
    });
    for (; j < pvHs.length; j++) entries.push(pvOnly(j));
    return entries;
  }

  /* Top of `el` in the preview's scroll coordinates.  Unlike offsetTop this
     does not depend on which ancestor is the offsetParent.  Returns null when
     the element is no longer inside the preview (re-rendered away). */
  function pvContentTop(el) {
    var pv = $.previewEl;
    if (!pv || !el || !pv.contains(el)) return null;
    return el.getBoundingClientRect().top - pv.getBoundingClientRect().top - pv.clientTop + pv.scrollTop;
  }

  /* Preview scroll target for a minimap entry, or null if it can't be placed. */
  function entryPreviewTop(en, idx) {
    var pv = $.previewEl; if (!pv) return null;
    var h = en.h;
    /* The preview may have been re-rendered since the minimap was built. */
    if (h && !pv.contains(h)) h = visibleHeadings(pv)[idx] || null;
    if (h) return pvContentTop(h);
    /* Not rendered yet: place it between the surrounding matched headings. */
    if (en.li >= 0 && $.syncer) {
      var t = $.syncer.previewTopForLine(en.li);
      if (t != null) return t;
    }
    if (en.li >= 0 && $.activeTA) {
      var lines = Math.max(1, $.activeTA.value.split('\n').length - 1);
      return (en.li / lines) * Math.max(0, pv.scrollHeight - pv.clientHeight);
    }
    return null;
  }

  /* Scroll the page so `el` sits just below the fixed toolbar (not under it). */
  function scrollPageTo(el) {
    var tb = document.getElementById('_PHE_TB');
    var top = el.getBoundingClientRect().top + window.scrollY - ((tb ? tb.offsetHeight : 44) + 12);
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  }

  /* Heading levels that actually occur, highest first: the first gets the
     minimap buttons, the others are listed (indented) in each button's
     hierarchy panel. */
  function levelRanks(levels) {
    return levels.filter(function (l, i) { return levels.indexOf(l) === i; }).sort(function (a, b) { return a - b; });
  }

  /* Depth of each heading level in the minimap: the button level is the
     highest level with more than one heading (a lone title h1 over several
     h2 gives h2 buttons, and so on down).  Any lone headings above it are
     buttons too, so nothing becomes unreachable; deeper levels go in the
     hierarchy panel, indented by rank. */
  function levelDepths(levels) {
    var ranks = levelRanks(levels), b = 0;
    var count = function (r) { return levels.filter(function (l) { return l === r; }).length; };
    while (b < ranks.length - 1 && count(ranks[b]) < 2) b++;
    return function (l) { return Math.max(0, ranks.indexOf(l) - b); };
  }

  function rebuildMinimap() {
    MM._lines.innerHTML = ''; _mmItems = []; _mmHeadings = [];
    var list = [];
    if ($.active && $.previewEl) {
      /* Edit mode: one entry per source `=` heading (the source is the truth;
         the rendered heading is only used for its position).  The highest
         level present is the top-level "main heading". */
      var pvIdx = 0, ents = matchHeadings();
      var depthOf = levelDepths(ents.filter(function (en) { return en.li >= 0; }).map(function (en) { return en.level; }));
      ents.forEach(function (en) {
        var idx = en.h ? pvIdx++ : -1;
        if (en.li < 0) return; /* preview-only (stale render): not in the source */
        list.push({
          depth: depthOf(en.level),
          label: en.h ? headingText(en.h) : plainHeading(en.label),
          top: function () { return entryPreviewTop(en, idx); },
          scroll: function () {
            var t = entryPreviewTop(en, idx);
            if (t == null) return;
            $.previewEl.scrollTo({ top: Math.max(0, t - 20), behavior: 'smooth' });
          }
        });
      });
    } else {
      /* Page mode: the description's main headings (with their sub-headings),
         then each comment with the headings inside it. */
      var absTop = function (el) { return el.getBoundingClientRect().top + window.scrollY; };
      var hEntry = function (h, depth) {
        return {
          depth: depth, label: headingText(h),
          top: function () { return absTop(h); },
          scroll: function () { scrollPageTo(h); }
        };
      };
      var descEl = document.querySelector('.phui-property-list-section .phabricator-remarkup, .phui-document-view .phabricator-remarkup');
      if (descEl) {
        var dhs = visibleHeadings(descEl);
        var dDepth = levelDepths(dhs.map(function (h) { return +h.tagName.charAt(1); }));
        dhs.forEach(function (h) { list.push(hEntry(h, dDepth(+h.tagName.charAt(1)))); });
      }
      Array.from(document.querySelectorAll('.phui-timeline-event-view')).forEach(function (ev) {
        /* the draft shown in the add-comment preview is not a comment yet */
        if (ev.closest('.phui-comment-preview-view')) return;
        var remarkup = ev.querySelector('.phui-timeline-core-content .phabricator-remarkup');
        if (!remarkup) return;
        list.push({
          depth: 0, label: (remarkup.innerText || remarkup.textContent || '').trim().split('\n')[0],
          top: function () { return absTop(ev); },
          scroll: function () { scrollPageTo(ev); }
        });
        var chs = visibleHeadings(remarkup);
        /* the comment is the button; its headings go in its panel */
        var cRanks = levelRanks(chs.map(function (h) { return +h.tagName.charAt(1); }));
        chs.forEach(function (h) { list.push(hEntry(h, 1 + cRanks.indexOf(+h.tagName.charAt(1)))); });
      });
    }
    mmBuild(list);
    updateMinimapActive();
  }

  /* Highlight the section being read; when its button is folded away, its
     nearest visible ancestor shows the highlight instead. */
  function updateMinimapActive() {
    if (!_mmHeadings.length) return;
    var active = 0;
    var st = ($.active && $.previewEl) ? $.previewEl.scrollTop + 60 : window.scrollY + 60;
    _mmHeadings.forEach(function (en, i) { var t = en.top(); if (t != null && t <= st) active = i; });
    _mmItems.forEach(function (it, i) {
      it.classList.toggle('active', i === active);
      it.classList.remove('has-active');
    });
    for (var n = _mmItems[active]._pheNode.parent; n; n = n.parent) n.item.classList.add('has-active');
  }

  function schedRebuild(d) { clearTimeout(_mmRebuildTimer); _mmRebuildTimer = setTimeout(rebuildMinimap, d || 400); }
  /* Preview content changed: heading positions used for scroll sync are stale. */
  function onPreviewMutated() {
    _pvTextVer++;
    if ($.syncer) $.syncer.invalidate();
    schedRebuild(250);
  }

  function startMinimap() {
    /* Position first, then show; rAF ensures layout is applied */
    positionMinimap();
    requestAnimationFrame(function () {
      MM.classList.add('visible');
      schedRebuild(300);
    });
    if ($.active && $.previewEl) {
      MM._up.onclick = function () { $.previewEl.scrollTo({ top: 0, behavior: 'smooth' }); };
      MM._dn.onclick = function () { $.previewEl.scrollTo({ top: $.previewEl.scrollHeight, behavior: 'smooth' }); };
      $.previewEl.addEventListener('scroll', updateMinimapActive);
      _mmMO = new MutationObserver(onPreviewMutated);
      _mmMO.observe($.previewEl, { childList: true, subtree: true });
    } else {
      MM._up.onclick = function () { window.scrollTo({ top: 0, behavior: 'smooth' }); };
      MM._dn.onclick = function () { window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }); };
      window.addEventListener('scroll', updateMinimapActive);
      /* Watch for "show older changes" loading new timeline events */
      var timelineEl = document.querySelector('.phui-timeline-view') || document.body;
      _mmMO = new MutationObserver(function (mutations) {
        /* new page content only — not the plugin's own UI (tooltip, minimap,
           popovers), which would otherwise rebuild the minimap under the mouse */
        var ours = function (n) { return n.closest && n.closest('[id^="_PHE"],[class^="phe-"]'); };
        var hasNew = mutations.some(function (m) {
          if (m.target.nodeType === 1 && ours(m.target)) return false;
          return Array.from(m.addedNodes).some(function (n) { return n.nodeType === 1 && !ours(n); });
        });
        if (hasNew) schedRebuild(400);
      });
      _mmMO.observe(timelineEl, { childList: true, subtree: true });
    }
  }

  function stopMinimap() {
    hierHide();
    MM.classList.remove('visible');
    MM_TIP.style.opacity = '0';
    MM._lines.innerHTML = '';
    _mmItems = []; _mmHeadings = [];
    _mmOpenKeys = Object.create(null); MM._pinned = false; positionMinimap();
    if ($.previewEl) $.previewEl.removeEventListener('scroll', updateMinimapActive);
    window.removeEventListener('scroll', updateMinimapActive);
    if (_mmMO) { _mmMO.disconnect(); _mmMO = null; }
    clearTimeout(_mmRebuildTimer);
  }

  /* ════════════════════════════════════════════════════════════
     AUTOMERGE
     ════════════════════════════════════════════════════════════ */
  function computeLCS(a, b) {
    var m = a.length, n = b.length;
    if (m * n > 640000) return lcsHash(a, b);
    var dp = []; for (var i = 0; i <= m; i++)dp[i] = new Int32Array(n + 1);
    for (var i = 1; i <= m; i++)for (var j = 1; j <= n; j++)dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
    var res = [], i = m, j = n;
    while (i > 0 && j > 0) { if (a[i - 1] === b[j - 1]) { res.unshift([i - 1, j - 1]); i--; j--; } else if (dp[i - 1][j] >= dp[i][j - 1]) i--; else j--; }
    return res;
  }
  function lcsHash(a, b) { var map = {}; b.forEach(function (l, j) { if (!map[l]) map[l] = []; map[l].push(j); }); var res = [], last = -1; a.forEach(function (l, i) { var pos = map[l]; if (!pos) return; for (var k = 0; k < pos.length; k++)if (pos[k] > last) { res.push([i, pos[k]]); last = pos[k]; break; } }); return res; }
  function toHunks(aL, bL, matches) { var h = [], ai = 0, bi = 0, mi = 0; while (ai < aL.length || bi < bL.length) { var nm = mi < matches.length ? matches[mi] : null; var na = nm ? nm[0] : aL.length, nb = nm ? nm[1] : bL.length; if (ai < na || bi < nb) { h.push({ baseStart: ai, baseEnd: na, replacement: bL.slice(bi, nb) }); ai = na; bi = nb; } if (nm) { ai++; bi++; mi++; } else break; } return h; }
  function splitL(s) { var l = s.split('\n'); if (l[l.length - 1] === '') l.pop(); return l; }
  function nws(s) { return s.replace(/\s+/g, ' ').trim(); }
  function linesText(ls) { return ls.map(function (l) { return l + '\n'; }).join(''); }
  function pushOk(segs, text) { if (!text) return; var last = segs[segs.length - 1]; if (last && last.type === 'ok' && !last.autoResolved) last.text += text; else segs.push({ type: 'ok', text: text }); }
  /* Three-way merge (diff3 style) of base → mine and base → theirs, by line.
     Changes from both sides whose base ranges overlap — including chains,
     e.g. one wide edit on one side covering two separate edits on the other —
     form one region.  A region changed by one side only takes that side; a
     region changed identically (or only in whitespace) by both is resolved;
     otherwise it is a conflict whose two sides are the full text each side
     has for that region, so picking a side reproduces it exactly.
     Returns segments: {type:'ok', text} | {type:'conflict', mine, theirs,
     mineL, theirsL}; segs.noEOL is true when the result must not end with a
     newline.  Turn them into text with joinMerge(). */
  function threeWayMerge(base, mine, theirs) {
    var bL = splitL(base), mL = splitL(mine), tL = splitL(theirs);
    var hunks = [];
    toHunks(bL, mL, computeLCS(bL, mL)).forEach(function (h) { h.side = 'm'; hunks.push(h); });
    toHunks(bL, tL, computeLCS(bL, tL)).forEach(function (h) { h.side = 't'; hunks.push(h); });
    hunks.sort(function (x, y) { return x.baseStart - y.baseStart || x.baseEnd - y.baseEnd; });
    function sideText(group, side, cs, ce) {
      var out = [], i = cs;
      group.forEach(function (h) {
        if (h.side !== side) return;
        for (; i < h.baseStart; i++) out.push(bL[i]);
        Array.prototype.push.apply(out, h.replacement);
        i = h.baseEnd;
      });
      for (; i < ce; i++) out.push(bL[i]);
      return out;
    }
    var segs = [], bi = 0, k = 0;
    while (k < hunks.length) {
      var cs = hunks[k].baseStart, ce = hunks[k].baseEnd, group = [hunks[k++]];
      /* grow the region while the next change starts inside it (or at the
         same place, for insertions) */
      while (k < hunks.length && (hunks[k].baseStart < ce || hunks[k].baseStart === cs)) {
        ce = Math.max(ce, hunks[k].baseEnd); group.push(hunks[k++]);
      }
      if (bi < cs) pushOk(segs, linesText(bL.slice(bi, cs)));
      var hasM = group.some(function (h) { return h.side === 'm'; });
      var hasT = group.some(function (h) { return h.side === 't'; });
      var mT = sideText(group, 'm', cs, ce), tT = sideText(group, 't', cs, ce);
      if (!hasT) pushOk(segs, linesText(mT));
      else if (!hasM) pushOk(segs, linesText(tT));
      else if (mT.join('\n') === tT.join('\n') && mT.length === tT.length) pushOk(segs, linesText(mT));
      else if (nws(mT.join('\n')) === nws(tT.join('\n'))) segs.push({ type: 'ok', text: linesText(mT), autoResolved: true });
      else segs.push({ type: 'conflict', mine: mT.join('\n'), theirs: tT.join('\n'), mineL: mT, theirsL: tT });
      bi = ce;
    }
    if (bi < bL.length) pushOk(segs, linesText(bL.slice(bi)));
    /* final newline: whatever the side that changed it has */
    function eol(s) { return s === '' ? null : s.charAt(s.length - 1) === '\n'; }
    var be = eol(base), me = eol(mine), te = eol(theirs);
    var res = me === null ? (te === null ? false : te) : te === null ? me : (me !== be ? me : te);
    segs.noEOL = !res;
    return segs;
  }
  /* Text for a conflict resolved as 'mine' | 'theirs' | 'both'. */
  function resolveConflictText(seg, mode) {
    return linesText(mode === 'mine' ? seg.mineL : mode === 'theirs' ? seg.theirsL : seg.mineL.concat(seg.theirsL));
  }
  /* The merged document; pick(seg, i) gives each conflict's text. */
  function joinMerge(segs, pick) {
    var s = segs.map(function (seg, i) { return seg.type === 'conflict' ? (pick ? pick(seg, i) || '' : '') : seg.text; }).join('');
    if (segs.noEOL && s.charAt(s.length - 1) === '\n') s = s.slice(0, -1);
    return s;
  }
  function showConflictUI(segs, autoN, onSave, onCancel, demoLabel) {
    var total = segs.filter(function (s) { return s.type === 'conflict'; }).length;
    var choices = segs.map(function () { return null; });
    var ov = document.createElement('div');
    ov.id = '_PHE_CX';
    function e(s) { return (s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
    function resolveAll(mode) {
      segs.forEach(function (s, i) {
        if (s.type !== 'conflict') return;
        choices[i] = resolveConflictText(s, mode);
      });
      render();
    }
    function render() {
      var unres = segs.reduce(function (n, s, i) { return n + (s.type === 'conflict' && choices[i] === null ? 1 : 0); }, 0);
      var h = '<div class="cx-head"><div class="cx-meta">' +
        '<span class="cx-title">⚡ Merge Conflicts</span>' +
        (demoLabel ? '<span class="phe-badge warn">' + e(demoLabel) + '</span>' : '') +
        '<span class="phe-badge">' + total + ' conflict' + (total === 1 ? '' : 's') + '</span>' +
        (autoN ? '<span class="phe-badge ok">✓ ' + autoN + ' whitespace diff' + (autoN === 1 ? '' : 's') + ' ignored</span>' : '') +
        (unres ? '<span class="phe-badge err">● ' + unres + ' unresolved</span>' : '<span class="phe-badge ok">✓ All resolved</span>') +
        '</div><div class="cx-actions">' +
        '<button id="_CX_AM" class="ph-btn cur">All Current</button>' +
        '<button id="_CX_AT" class="ph-btn inc">All Incoming</button>' +
        '<button id="_CX_AB" class="ph-btn">All Both</button>' +
        '<span class="cx-vsep"></span>' +
        '<button id="_CX_CX" class="ph-btn">Cancel</button>' +
        '<button id="_CX_SV" class="ph-btn save"' + (unres ? ' disabled title="Resolve every conflict first"' : '') + '>💾 Save</button>' +
        '</div></div><div class="cx-body">';
      var ci = 0;
      function code(t) { return t ? e(t) : '<span class="cx-empty">(empty)</span>'; }
      segs.forEach(function (seg, i) {
        if (seg.type === 'ok') { var ls = seg.text.split('\n'), pv = ls.slice(0, 3).join('\n') + (ls.length > 3 ? '\n…' : ''); h += '<div class="cx-ctx">' + e(pv) + '</div>'; return; }
        var cnum = ++ci, res = choices[i];
        function mkB(lbl, variant, cls) { return '<button class="ph-btn sm ' + variant + ' ' + cls + '" data-i="' + i + '">' + lbl + '</button>'; }
        h += '<div class="cx-block">' +
          '<div class="cx-bar"><span class="cx-num">' + cnum + ' / ' + total + '</span>' +
          mkB('✔ Current', 'cur', '_CM') + mkB('✔ Incoming', 'inc', '_CT') + mkB('Both', '', '_CB') +
          (res !== null ? '<span class="phe-badge ok">✓ Resolved</span>' : '<span class="phe-badge err">● Unresolved</span>') +
          '</div>' +
          '<div class="cx-side cx-cur"><div class="cx-label">← Current change (yours)</div><div class="cx-code">' + code(seg.mine) + '</div></div>' +
          '<div class="cx-side cx-inc"><div class="cx-label">→ Incoming change (server)</div><div class="cx-code">' + code(seg.theirs) + '</div></div>' +
          (res !== null ? '<div class="cx-side cx-res"><div class="cx-label">✓ Selected</div><div class="cx-code">' + code(res.replace(/\n$/, '')) + '</div></div>' : '') +
          '</div>';
      });
      h += '</div>'; ov.innerHTML = h;
      var am = ov.querySelector('#_CX_AM'); if (am) am.onclick = function () { resolveAll('mine'); };
      var at = ov.querySelector('#_CX_AT'); if (at) at.onclick = function () { resolveAll('theirs'); };
      var ab = ov.querySelector('#_CX_AB'); if (ab) ab.onclick = function () { resolveAll('both'); };
      ov.querySelectorAll('._CM').forEach(function (b) { b.onclick = function () { choices[+b.dataset.i] = resolveConflictText(segs[+b.dataset.i], 'mine'); render(); }; });
      ov.querySelectorAll('._CT').forEach(function (b) { b.onclick = function () { choices[+b.dataset.i] = resolveConflictText(segs[+b.dataset.i], 'theirs'); render(); }; });
      ov.querySelectorAll('._CB').forEach(function (b) { b.onclick = function () { choices[+b.dataset.i] = resolveConflictText(segs[+b.dataset.i], 'both'); render(); }; });
      var sv = ov.querySelector('#_CX_SV'); if (sv) sv.onclick = function () { ov.remove(); onSave(joinMerge(segs, function (seg, i) { return choices[i]; })); };
      var cx = ov.querySelector('#_CX_CX'); if (cx) cx.onclick = function () { ov.remove(); if (onCancel) onCancel(); };
    }
    render(); document.body.appendChild(ov);
    return ov;
  }
  var _mergeBusy = false;

  function actionPath(a) { try { return new URL(a || '', location.href).pathname; } catch (_) { return a || ''; } }
  function isEventEditForm(f) { return !!f && /\/calendar\/event\/edit\//.test(actionPath(f.getAttribute('action') || '')); }
  function isTaskEditForm(f) { return !!f && /\/maniphest\/task\/edit\//.test(actionPath(f.getAttribute('action') || '')); }

  function findRemoteForm(localForm, remoteDoc) {
    if (!remoteDoc) return null;
    var localPath = actionPath(localForm ? localForm.getAttribute('action') || '' : '');
    if (localPath) {
      var forms = Array.from(remoteDoc.querySelectorAll('form'));
      for (var i = 0; i < forms.length; i++) {
        if (actionPath(forms[i].getAttribute('action') || '') === localPath) return forms[i];
      }
    }
    return remoteDoc.querySelector('form');
  }

  function collectInviteeFields(form) {
    if (!form) return [];
    var nameRe = /(invitee|invitees|attendee|participant|guest)/i;
    return Array.from(form.querySelectorAll('input[name],select[name],textarea[name]')).filter(function (el) {
      var name = el.name || '';
      if (!nameRe.test(name)) return false;
      if (el.tagName === 'INPUT') {
        var type = (el.type || '').toLowerCase();
        if (type === 'submit' || type === 'button' || type === 'file') return false;
      }
      return true;
    });
  }

  function syncRemoteInvitees(localForm, remoteDoc) {
    if (!isEventEditForm(localForm)) return;
    var remoteForm = findRemoteForm(localForm, remoteDoc);
    if (!remoteForm) return;

    var localInvitees = collectInviteeFields(localForm);
    var remoteInvitees = collectInviteeFields(remoteForm);
    if (!remoteInvitees.length) return;

    localInvitees.forEach(function (el) {
      if (el.parentNode) el.parentNode.removeChild(el);
    });
    remoteInvitees.forEach(function (el) {
      localForm.appendChild(el.cloneNode(true));
    });
  }

  async function submitMergedForm(form, remoteDoc, mergedText) {
    syncRemoteInvitees(form, remoteDoc);
    /* Must run after syncRemoteInvitees: that step wholesale-replaces the
       local Invitees fields with the remote (pre-save) fetch's fields,
       which would otherwise wipe out a just-added auto-join token. */
    await autoJoinIfNeeded(form);
    if (typeof mergedText === 'string') {
      getTA().value = mergedText;
      $.mergeBase = mergedText;
    }
    form.submit();
  }

  /* ════════════════════════════════════════════════════════════
     AUTO-JOIN
     On the Task/Event edit form, make sure the current viewer is
     present in the Subscribers (task) / Invitees (event) tokenizer
     before the form is submitted. Both fields are backed by a
     Javelin JX.Tokenizer widget on a PhabricatorMetaMTAMailableDatasource;
     we fetch the viewer's own PHID via the conduit user.whoami API and
     call the live widget's own addToken(), which already no-ops if the
     viewer is present, so this is safe to attempt on every save.
     ════════════════════════════════════════════════════════════ */
  function getTokenizerWidget(container) {
    try {
      if (!container || typeof JX === 'undefined' || !JX.Stratcom) return null;
      /* The .jx-tokenizer node Tokenizer.js renders is an inner div; the
         JX.Stratcom data (incl. the live tokenizer instance) is attached to
         its outer wrapper, so walk up a few ancestors to find it. */
      for (var node = container, hops = 0; node && hops < 4; node = node.parentElement, hops++) {
        var data = JX.Stratcom.getData(node);
        if (data && data.tokenizer) return data.tokenizer;
      }
    } catch (_e) { /* best effort */ }
    return null;
  }

  function findMailableTokenizer(form, nameHint) {
    var nodes = form.querySelectorAll('.jx-tokenizer');
    for (var i = 0; i < nodes.length; i++) {
      var tokenizer = getTokenizerWidget(nodes[i]);
      if (!tokenizer || !tokenizer._typeahead || !tokenizer._typeahead.getDatasource) continue;
      try {
        var ds = tokenizer._typeahead.getDatasource();
        var uri = ds && ds.uri;
        if (!uri || uri.indexOf('PhabricatorMetaMTAMailableDatasource') === -1) continue;
        /* A page can have both a generic Subscribers field and an
           object-specific one (e.g. Calendar's Invitees) on the same
           PhabricatorMetaMTAMailableDatasource; disambiguate by the
           original control's field name (e.g. "inviteePHIDs" vs
           "subscriberPHIDs"), which is stable regardless of UI locale. */
        var fieldName = (tokenizer._orig && tokenizer._orig.name) || '';
        if (nameHint.test(fieldName)) return tokenizer;
      } catch (_e) { /* try the next node */ }
    }
    return null;
  }

  function fetchWithTimeout(url, opts, timeoutMs) {
    return Promise.race([
      fetch(url, opts),
      new Promise(function (_resolve, reject) { setTimeout(function () { reject(new Error('timeout')); }, timeoutMs); })
    ]);
  }

  async function getViewerIdentity() {
    try {
      var csrf = document.querySelector('input[name="__csrf__"]');
      if (!csrf || !csrf.value) return null;
      var resp = await fetchWithTimeout('/api/user.whoami', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: '__csrf__=' + encodeURIComponent(csrf.value)
      }, 5000);
      var json = await resp.json();
      if (!json || json.error_code || !json.result || !json.result.phid) return null;
      return { phid: json.result.phid, name: json.result.realName || json.result.userName };
    } catch (_e) {
      return null;
    }
  }

  async function autoJoinIfNeeded(form) {
    var isEvent = isEventEditForm(form);
    if (!form || (!isTaskEditForm(form) && !isEvent)) return;
    try {
      var nameHint = isEvent ? /invite/i : /subscri/i;
      var tokenizer = findMailableTokenizer(form, nameHint);
      if (!tokenizer) return;
      var viewer = await getViewerIdentity();
      if (!viewer) return;
      tokenizer.addToken(viewer.phid, viewer.name);
    } catch (_e) { /* never block save on auto-join failure */ }
  }

  async function doAutoMerge() {
    if (_mergeBusy) return;
    _mergeBusy = true;
    try {
      var ta = getTA();
      if (!ta) { alert('Editor not found'); return; }
      var form = ta.closest('form');
      if (!form) { alert('Form not found'); return; }
      /* Old comment edit (dialog mode): no concurrent editing possible,
         skip merge entirely to avoid picking up wrong textarea content. */
      if ($.isMulti) { form.submit(); return; }
      var MINE = ta.value;
      var ldr = showLoader('Fetching latest version…'), html;
      try { html = await (await fetch(PAGE, { credentials: 'include' })).text(); }
      catch (err) { ldr.remove(); alert('❌ ' + err.message); return; }
      ldr.remove();
      var doc2 = new DOMParser().parseFromString(html, 'text/html');
      var stA = doc2.querySelector('textarea[name="text"]') || doc2.querySelector('textarea');
      var THEIRS = stA ? stA.value : '';

      /* Safety: if remote textarea not found or THEIRS is empty but we had content,
         fall back to direct submit to prevent data loss. */
      if (!THEIRS && $.mergeBase) { submitMergedForm(form, doc2); return; }
      if (MINE === THEIRS) { submitMergedForm(form, doc2); return; }
      /* nobody else changed it since we loaded the page: just save, no prompt */
      if (THEIRS === $.mergeBase) { submitMergedForm(form, doc2); return; }
      var segs = threeWayMerge($.mergeBase, MINE, THEIRS);
      var autoN = segs.filter(function (s) { return s.autoResolved; }).length;
      if (!segs.filter(function (s) { return s.type === 'conflict'; }).length) {
        var merged = joinMerge(segs);
        if (confirm('✅ Auto-merged!' + (autoN ? '\n(' + autoN + ' whitespace diff(s) ignored)' : '') + '\n\nOK to save')) {
          submitMergedForm(form, doc2, merged);
        }
        return;
      }
      showConflictUI(segs, autoN,
        function (r) { submitMergedForm(form, doc2, r); },
        function () { getTA().value = MINE; }
      );
    } finally {
      _mergeBusy = false;
    }
  }
  /* ════════════════════════════════════════════════════════════
     LIVE PREVIEW REFRESH
     ════════════════════════════════════════════════════════════ */
  var _pvTimer = null, _pvLastText = '';
  var _pvRefreshToken = 0;
  var _pvWaitObserver = null;

  function stopPreviewWait() { if (_pvWaitObserver) { _pvWaitObserver.disconnect(); _pvWaitObserver = null; } }

  function waitPreviewUpdated(form, token, onReady) {
    stopPreviewWait();

    function isPreviewNode(node) {
      if (!node) return false;
      var el = node.nodeType === 1 ? node : node.parentElement;
      if (!el) return false;

      var pv = getActivePreviewEl(form);
      if (pv && (el === pv || pv.contains(el) || el.contains(pv))) return true;

      if (!el.matches || !el.closest) return false;
      var SEL = '.remarkup-inline-preview, .phui-comment-preview-view div.phui-timeline-view, .phui-remarkup-preview';
      return el.matches(SEL) || !!el.closest(SEL);
    }

    function mutationTouchesPreview(m) {
      if (isPreviewNode(m.target)) return true;
      if (Array.from(m.addedNodes || []).some(isPreviewNode)) return true;
      if (Array.from(m.removedNodes || []).some(isPreviewNode)) return true;
      return false;
    }

    function getPreviewState() {
      var el = getActivePreviewEl(form);
      if (!el) return { el: null, sig: '', renderable: false, textLen: 0, childCount: 0 };
      var textLen = ((el.textContent || '').trim()).length;
      var childCount = el.childElementCount;
      var sig = childCount + '|' + el.scrollHeight + '|' + el.clientHeight + '|' + textLen;
      return {
        el: el,
        sig: sig,
        renderable: childCount > 0 || textLen > 0,
        textLen: textLen,
        childCount: childCount
      };
    }

    var beforeState = getPreviewState();
    var beforePv = beforeState.el;
    var beforeSig = beforeState.sig;

    var done = false;
    function finish() {
      if (done || token !== _pvRefreshToken) return;
      done = true;
      stopPreviewWait();
      requestAnimationFrame(onReady);
    }

    var root = document.body || form || $.remarkEl;
    if (!root) {
      finish();
      return;
    }

    _pvWaitObserver = new MutationObserver(function (mutations) {
      if (token !== _pvRefreshToken) return;
      var touched = mutations.some(mutationTouchesPreview);
      if (touched) {
        sawMutation = true;
      }
    });
    _pvWaitObserver.observe(root, { childList: true, subtree: true, characterData: true });

    /* Wait until preview state is stable for several frames after update begins. */
    var sawMutation = false;
    var stableFrames = 0;
    var lastSig = beforeSig;
    var frames = 0;
    (function checkByFrame() {
      if (done || token !== _pvRefreshToken) return;
      var st = getPreviewState();
      var changed = (!!st.el && !beforePv) ||
        (!!st.el && !!beforePv && st.el !== beforePv) ||
        (st.sig !== beforeSig);

      if (changed && !sawMutation) {
        sawMutation = true;
      }

      if (sawMutation) {
        if (st.renderable && st.sig === lastSig) stableFrames++;
        else stableFrames = 0;

        if (stableFrames >= 6) {
          finish();
          return;
        }
      }

      lastSig = st.sig;
      frames++;
      if (frames >= 300) {
        finish();
        return;
      }
      requestAnimationFrame(checkByFrame);
    })();
  }

  function schedulePreviewRefresh() { if (!$.active || !$.autoPreview) return; clearTimeout(_pvTimer); _pvTimer = setTimeout(doPreviewRefresh, 50); }

  /* Attach a compositor-thread ScrollTimeline animation to #_PHE_HL so the
     backdrop transform tracks ta.scrollTop with zero JS lag.
     Falls back silently when ScrollTimeline is unavailable. */
  function setupBackdropScrollAnim(ta) {
    var hl = $.backdrop ? $.backdrop.querySelector('#_PHE_HL') : null;
    if (!hl) return;
    if (hl._pheBdAnim) { try { hl._pheBdAnim.cancel(); } catch(e){} hl._pheBdAnim = null; }
    /* Start from the current scroll offset so the manual-transform fallback
       stays aligned until the next scroll event. */
    hl.style.transform = 'translateY(-' + ta.scrollTop + 'px)';
    if (typeof ScrollTimeline === 'undefined') return;
    var maxScroll = ta.scrollHeight - ta.clientHeight;
    if (maxScroll <= 0) return;
    try {
      hl._pheBdAnim = hl.animate(
        [{ transform: 'translateY(0px)' }, { transform: 'translateY(-' + maxScroll + 'px)' }],
        { fill: 'both', timeline: new ScrollTimeline({ source: ta, axis: 'block' }) }
      );
    } catch(e) { /* textarea may not be a valid scroll source in this browser */ }
  }

  /* The backdrop copies the textarea's metrics once, and the scroll animation
     bakes in the scroll range at creation time.  Whenever the textarea's box
     changes (split drag, Half/Full, window resize, scrollbar appearing, the
     assist bar wrapping) both go stale and the highlight drifts away from the
     text, so re-copy the metrics and rebuild the animation. */
  function refreshBackdropLayout(ta) {
    if (!ta) return;
    if ($.backdrop) syncBackdropStyles(ta, $.backdrop, $.assistBar);
    if ($.selHighlight) {
      syncBackdropStyles(ta, $.selHighlight, $.assistBar);
      $.selHighlight.scrollTop = ta.scrollTop;
    }
    setupBackdropScrollAnim(ta);
  }
  function watchBackdropLayout(ta) {
    unwatchBackdropLayout();
    if (typeof ResizeObserver === 'undefined') return;
    var raf = 0;
    $.bdRO = new ResizeObserver(function () {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(function () { refreshBackdropLayout(ta); });
    });
    $.bdRO.observe(ta);
  }
  function unwatchBackdropLayout() {
    if ($.bdRO) { $.bdRO.disconnect(); $.bdRO = null; }
  }
  function findPreviewBtnInContainer() { if (!$.remarkEl) return null; var b = $.remarkEl.querySelector('div.fa-eye'); return b ? b.parentElement : null; }
  function getActivePreviewEl(form) {
    var lp = form ? (form.querySelector('.remarkup-inline-preview') || form.querySelector('.phui-comment-preview-view div.phui-timeline-view') || form.querySelector('.phui-remarkup-preview')) : null;
    return lp || $.previewEl || null;
  }
  function shouldForcePreviewToggle() { return $.isMulti || /\/calendar\/event\/edit\//.test(PAGE); }
  function focusNoScroll(ta) { if (!ta) return; try { ta.focus({ preventScroll: true }); } catch (_) { ta.focus(); } }

  function doPreviewRefresh() {
    if (!$.active || !$.previewEl || !$.remarkEl) return;
    var ta = $.remarkEl.querySelector('textarea');
    if (!ta) return;
    var form = $.remarkEl.closest('form');
    var text = ta.value;
    if (text === _pvLastText) return;
    _pvLastText = text;
    _pvRefreshToken++;
    var refreshToken = _pvRefreshToken;
    stopPreviewWait();

    function alignPreviewToEditor() {
      if (refreshToken !== _pvRefreshToken) return;

      var nextPv = getActivePreviewEl(form) || $.previewEl;
      if (nextPv && nextPv !== $.previewEl) {
        if ($.previewEl) { $.previewEl.removeAttribute('style'); $.previewEl.classList.remove('phe-pv'); }
        $.previewEl = nextPv;
        if (_mmMO) { _mmMO.disconnect(); }
        _mmMO = new MutationObserver(onPreviewMutated);
        _mmMO.observe($.previewEl, { childList: true, subtree: true });
        schedRebuild(300);
      }

      if (!$.previewEl) return;

      applyRight($.previewEl);

      /* Normal case: heading-anchored mapping, same as live scrolling. */
      if (ta.scrollHeight - ta.clientHeight > 1 && $.syncer) {
        $.syncer.invalidate();
        $.syncer.syncFromEditor();
        focusNoScroll(ta);
        return;
      }

      var taRange = Math.max(1, ta.scrollHeight - ta.clientHeight);
      var ratio = ta.scrollTop / taRange;
      if (taRange <= 1) {
        var formRect = ($.remarkEl || ta).getBoundingClientRect();
        var viewH = Math.max(1, window.innerHeight);
        var docTop = window.scrollY + formRect.top;
        var formH = Math.max(1, formRect.height);
        var centerY = window.scrollY + (viewH * 0.5);
        ratio = (centerY - docTop) / formH;
      }
      ratio = Math.max(0, Math.min(1, ratio));
      var pvRange = Math.max(1, $.previewEl.scrollHeight - $.previewEl.clientHeight);
      var nextPvTop = Math.max(0, Math.min(pvRange, Math.round(ratio * pvRange)));
      $.previewEl.scrollTop = nextPvTop;
      focusNoScroll(ta);
    }

    waitPreviewUpdated(form, refreshToken, alignPreviewToEditor);

    /* Toggle the preview button within the same remarkup container
       to trigger Phabricator's native preview refresh mechanism.
       Needed for existing comment edit (isMulti) and calendar event edit pages;
       task editing and new comments usually update via native events. */
    var pvBtn = shouldForcePreviewToggle() ? findPreviewBtnInContainer() : null;
    if (pvBtn) {
      if (pvBtn.classList.contains('preview-active')) {
        pvBtn.click(); pvBtn.click();
      } else {
        pvBtn.click();
      }
      /* Phabricator may add remarkup-preview-active and disable toolbar buttons;
         undo those side-effects to keep split-pane layout working. */
      $.remarkEl.classList.remove('remarkup-preview-active');
      applyLeft($.remarkEl);
      /* Re-enable any toolbar buttons that Phabricator disabled */
      $.remarkEl.querySelectorAll('.remarkup-assist-button[disabled]').forEach(function (b) {
        b.removeAttribute('disabled');
        b.style.pointerEvents = '';
        b.style.opacity = '';
      });
      ensureHighlightAssistButton($.remarkEl, ta);
      var currentPv = getActivePreviewEl(form);
      if (currentPv) {
        if (currentPv !== $.previewEl) $.previewEl = currentPv;
        applyRight($.previewEl);
      }
      /* Calendar event preview pane may be replaced by Phabricator's AJAX refresh.
         If it is, the existing _mmMO is watching a detached node and the minimap
         stops updating.  Re-sync after the AJAX settles. */
      setTimeout(function () {
        var newPv = getActivePreviewEl(form);
        if (newPv && newPv !== $.previewEl) {
          if ($.previewEl) {
            $.previewEl.removeAttribute('style'); $.previewEl.classList.remove('phe-pv');
            $.previewEl.removeEventListener('scroll', updateMinimapActive);
          }
          $.previewEl = newPv;
          applyRight($.previewEl);
          $.previewEl.addEventListener('scroll', updateMinimapActive);
          if (_mmMO) _mmMO.disconnect();
          _mmMO = new MutationObserver(onPreviewMutated);
          _mmMO.observe($.previewEl, { childList: true, subtree: true });
        }
        schedRebuild(350);
      }, 600);
      return;
    }

    /* Fallback: dispatch native events to trigger Phabricator built-in update */
    ['input', 'change', 'keyup'].forEach(function (type) {
      ta.dispatchEvent(new Event(type, { bubbles: true }));
    });
  }

  function attachAutoMerge() {
    var ta = getTA(); if (!ta) return;
    var form = ta.closest('form'); if (!form) return;
    form.addEventListener('submit', function (e) {
      e.preventDefault(); e.stopImmediatePropagation();
      doAutoMerge();
    }, true);
  }

  /* ════════════════════════════════════════════════════════════
     TOOLBAR
     ════════════════════════════════════════════════════════════ */
  var TB_EL = document.createElement('div'); TB_EL.id = '_PHE_TB';
  TB_EL.innerHTML =
    '<a class="logo" href="' + window.location.origin + '/" title="Phabricator home">✏ Phab Editor ' + PLUGIN_VERSION + '</a>' +
    '<div class="sep"></div>' +
    '<button id="_PHE_EDIT" class="ph-btn">Edit Mode</button>' +
    '<span id="_PHE_VIEW" class="phe-seg" title="View mode (Ctrl+Alt+E / B / V)">' +
    '<button class="ph-btn" data-m="edit" title="Editor only (Ctrl+Alt+E)">✎ Edit</button>' +
    '<button class="ph-btn" data-m="both" title="Editor and preview side by side (Ctrl+Alt+B)">⇔ Both</button>' +
    '<button class="ph-btn" data-m="view" title="Preview only (Ctrl+Alt+V)">👁 View</button></span>' +
    '<button id="_PHE_SYNTAX" class="ph-btn">Syntax Highlight</button>' +
    '<button id="_PHE_FINDBTN" class="ph-btn">🔍 Find</button>' +
    '<button id="_PHE_PVSEL" class="ph-btn on" title="Select text in the editor or the preview to highlight the same text on the other side">⇄ Locate</button>' +
    '<label class="phe-sw" title="Auto Preview"><input type="checkbox" id="_PHE_AUTOPREVIEW_CB" checked><span class="phe-sw-track"></span><span class="phe-sw-lbl">Auto Update</span></label>' +
    '<div class="sep"></div>' +
    '<span class="phe-badge ok" title="Save runs a three-way merge against the latest server version">✓ AutoMerge</span>' +
    '<div class="sp"></div>' +
    '<button id="_PHE_THEME" class="phe-theme-sw" type="button" role="switch">' +
    '<span class="phe-ts-icon sun" aria-hidden="true">☀️</span><span class="phe-ts-icon moon" aria-hidden="true">🌙</span>' +
    '<span class="phe-ts-knob" aria-hidden="true"></span></button>' +
    '<button id="_PHE_TOUR_BTN" class="ph-btn"></button>' +
    '<button id="_PHE_CLONE" class="ph-btn" style="display:none">Clone</button>' +
    '<div class="sep"></div>' +
    '<button id="_PHE_CANCEL" class="ph-btn cancel">✕ Cancel</button>' +
    '<button id="_PHE_SAVE" class="ph-btn save">💾 Save</button>';
  document.body.appendChild(TB_EL);

  /* ── Day / night switch ── */
  var THEME_BTN = document.getElementById('_PHE_THEME');
  function themeLabel() {
    /* the knob carries the current mode's icon and sits on its side */
    THEME_BTN.setAttribute('aria-checked', LIGHT ? 'false' : 'true');
    THEME_BTN.querySelector('.phe-ts-knob').textContent = LIGHT ? '☀️' : '🌙';
    THEME_BTN.title = (LIGHT ? 'Light' : 'Dark') + ' theme — click to switch to ' + (LIGHT ? 'dark' : 'light') +
      '\n(right-click: follow the page again)';
    THEME_BTN.setAttribute('aria-label', 'Dark theme');
  }
  /* Outside Edit Mode the page is Phabricator's own: flip it when the
     chosen theme is not the page's. */
  function updatePageFlip() {
    document.documentElement.classList.toggle('phe-page-flip', !$.active && LIGHT !== PAGE_LIGHT);
  }
  var _themeAnimT = 0;
  function applyTheme(light, remember) {
    /* fade: transitions on while the colours change */
    var root = document.documentElement;
    root.classList.add('phe-theme-anim'); void root.offsetWidth;
    clearTimeout(_themeAnimT);
    _themeAnimT = setTimeout(function () { root.classList.remove('phe-theme-anim'); }, 450);
    setPalette(light);
    _styleEl.textContent = buildCSS();
    themeLabel();
    updatePageFlip();
    if (remember !== undefined) {
      try { if (remember) localStorage.setItem('phe.theme', light ? 'light' : 'dark'); else localStorage.removeItem('phe.theme'); } catch (e) { }
    }
    /* inline pane styles carry the palette too */
    if ($.active) {
      if ($.remarkEl) applyLeft($.remarkEl);
      if ($.previewEl) applyRight($.previewEl);
      applyDivider();
      var ta = $.activeTA;
      if (ta && $.backdrop) { var h = document.getElementById('_PHE_HL'); if (h) h.innerHTML = hlText(ta.value); }
    }
  }
  themeLabel();
  updatePageFlip();
  THEME_BTN.addEventListener('click', function () { applyTheme(!LIGHT, true); });
  THEME_BTN.addEventListener('contextmenu', function (e) { e.preventDefault(); applyTheme(PAGE_LIGHT, false); });

  var SAVE_BTN = document.getElementById('_PHE_SAVE');
  SAVE_BTN.setAttribute('disabled', '');
  function updateSaveBtn() {
    var ta = getTA();
    if (ta && ta.value !== $.mergeBase) SAVE_BTN.removeAttribute('disabled');
    else SAVE_BTN.setAttribute('disabled', '');
  }
  SAVE_BTN.addEventListener('click', function () {
    if (SAVE_BTN.hasAttribute('disabled')) return;
    doAutoMerge();
  });
  document.getElementById('_PHE_CANCEL').addEventListener('click', function () {
    if (confirm('Discard all changes and reload?')) window.location.reload();
  });
  document.getElementById('_PHE_PVSEL').addEventListener('click', function () {
    _previewSelSyncEnabled = !_previewSelSyncEnabled;
    this.classList.toggle('on', _previewSelSyncEnabled);
    if (!_previewSelSyncEnabled) { clearPreviewSelHighlight(); clearPreviewMark(); }
  });
  document.getElementById('_PHE_AUTOPREVIEW_CB').addEventListener('change', function () {
    $.autoPreview = this.checked;
    var updBtn = document.getElementById('_PHE_PVUPD');
    if (updBtn) positionUpdateBtn();
    if ($.autoPreview && $.active) { _pvLastText = ''; schedulePreviewRefresh(); }
  });

  var DIV = document.createElement('div'); DIV.id = '_PHE_DIV'; document.body.appendChild(DIV);
  /* The editor position is captured once at drag start and restored after
     every step, so it does not accumulate rounding drift while dragging.
     Relayout is throttled to one per frame. */
  var _dragFrac = null, _dragRaf = 0, _dragX = 0;
  DIV.addEventListener('mousedown', function (e) {
    $.drag = true; DIV.classList.add('drag'); e.preventDefault();
    _dragFrac = editorScrollFraction();
  });
  document.addEventListener('mousemove', function (e) {
    if (!$.drag) return;
    _dragX = e.clientX;
    if (_dragRaf) return;
    _dragRaf = requestAnimationFrame(function () {
      _dragRaf = 0;
      if ($.drag) updateSplit((_dragX / window.innerWidth) * 100, _dragFrac);
    });
  });
  document.addEventListener('mouseup', function () {
    if (!$.drag) return;
    $.drag = false; DIV.classList.remove('drag');
    if (_dragRaf) { cancelAnimationFrame(_dragRaf); _dragRaf = 0; updateSplit((_dragX / window.innerWidth) * 100, _dragFrac); }
    _dragFrac = null;
  });

  document.getElementById('_PHE_VIEW').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-m]');
    if (b) setViewMode(b.getAttribute('data-m'));
  });
  Array.prototype.forEach.call(document.querySelectorAll('#_PHE_VIEW button'), function (b) {
    b.classList.toggle('on', b.getAttribute('data-m') === _viewMode);
  });
  /* HackMD shortcuts: Ctrl+Alt+E / B / V */
  window.addEventListener('keydown', function (e) {
    if (!$.active || !e.ctrlKey || !e.altKey || e.shiftKey || e.metaKey) return;
    var m = { KeyE: 'edit', KeyB: 'both', KeyV: 'view' }[e.code];
    if (!m) return;
    e.preventDefault(); e.stopPropagation();
    setViewMode(m);
  }, true);

  /* Measure the actual 'normal' line-height for a textarea's font.
     Chrome returns 'normal' for textarea lineHeight; Firefox returns a px value.
     We create a hidden single-line element with identical font metrics and measure it. */
  function measureNormalLineHeight(ta, cs) {
    var s = document.createElement('span');
    s.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;font-family:' + cs.fontFamily + ';font-size:' + cs.fontSize + ';font-weight:' + cs.fontWeight + ';letter-spacing:' + cs.letterSpacing + ';';
    s.textContent = 'Xg'; ta.parentElement.appendChild(s);
    var h = s.offsetHeight; ta.parentElement.removeChild(s); return h + 'px';
  }

  function syncBackdropStyles(ta, el, bar) {
    var cs = getComputedStyle(ta);
    var bar_cs = bar ? getComputedStyle(bar) : null;
    var borderX =
      (parseFloat(cs.borderLeftWidth) || 0) +
      (parseFloat(cs.borderRightWidth) || 0);
    var scrollbarGutter = Math.max(0, ta.offsetWidth - ta.clientWidth - borderX);
    el.style.fontFamily = cs.fontFamily;
    el.style.fontSize = cs.fontSize;
    el.style.fontWeight = cs.fontWeight;
    var lh = cs.lineHeight;
    el.style.lineHeight = (lh === 'normal')
      ? measureNormalLineHeight(ta, cs)
      : lh;
    el.style.letterSpacing = cs.letterSpacing;
    el.style.wordSpacing = cs.wordSpacing;
    el.style.textIndent = cs.textIndent;
    el.style.paddingTop = cs.paddingTop;
    el.style.paddingRight = ((parseFloat(cs.paddingRight) || 0) + scrollbarGutter) + 'px';
    el.style.paddingBottom = cs.paddingBottom;
    el.style.paddingLeft = cs.paddingLeft;
    el.style.borderTopWidth = cs.borderTopWidth;
    el.style.borderRightWidth = cs.borderRightWidth;
    el.style.borderBottomWidth = cs.borderBottomWidth;
    el.style.borderLeftWidth = cs.borderLeftWidth;

    el.style.marginTop = bar_cs ? bar_cs.height : '0px';
    try { el.style.tabSize = cs.tabSize; } catch (_) { }
  }

  function hlText(text) {
    var escaped = text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    var out = escaped.replace(/\n$/g, '\n\n')
      .replace(/^```.*$/gm, function (a) { return '<marker class="codefence">' + a + '</marker>'; })
      .replace(/`[^`\n]+`/g, function (a) { return '<marker class="mono">' + a + '</marker>'; });
    for (var _n = 1; _n <= 6; _n++) {
      (function (n) {
        out = out
          .replace(new RegExp('^#{' + n + '}' + (n === 1 ? ' ' : '(?!#)') + '.*$', 'gm'), function (a) { return '<marker class="bold lb h' + n + '">' + a + '</marker>'; })
          .replace(new RegExp('^={' + n + '}(?!=).*$', 'gm'), function (a) { return '<marker class="bold lb h' + n + '">' + a + '</marker>'; });
      })(_n);
    }
    return out
      /* Bold **text** */
      .replace(/\*\*.*?\*\*/gm, function (a) { return '<marker class="bold">' + a + '</marker>'; })
      /* Italic //text// — negative lookbehind avoids URLs like http:// */
      .replace(/(^|[^\w:])(\/\/.*?\/\/)/gm, function (a, p, it) { return p + '<marker class="italic">' + it + '</marker>'; })
      /* Strikethrough ~~text~~ */
      .replace(/~~.*?~~/gm, function (a) { return '<marker class="strike">' + a + '</marker>'; })
      /* Underline __text__ */
      .replace(/__.*?__/gm, function (a) { return '<marker class="uline">' + a + '</marker>'; })
      /* Highlight !!text!! */
      .replace(/!!.*?!!/gm, function (a) { return '<marker class="rect">' + a + '</marker>'; })
      /* Blockquote > lines */
      .replace(/^>.*$/gm, function (a) { return '<marker class="quote">' + a + '</marker>'; })
      /* Callouts NOTE: / WARNING: / IMPORTANT: */
      .replace(/^(?:\(NOTE\)|NOTE:).*$/gm, function (a) { return '<marker class="callout-note">' + a + '</marker>'; })
      .replace(/^(?:\(WARNING\)|WARNING:).*$/gm, function (a) { return '<marker class="callout-warn">' + a + '</marker>'; })
      .replace(/^(?:\(IMPORTANT\)|IMPORTANT:).*$/gm, function (a) { return '<marker class="callout-imp">' + a + '</marker>'; })
      /* Horizontal divider --- */
      .replace(/^-{3,}\s*$/gm, function (a) { return '<marker class="lb divider">' + a + '</marker>'; })
      /* @mentions */
      .replace(/(^|\s)(@\w+)/gm, function (a, p, m) { return p + '<marker class="mention">' + m + '</marker>'; })
      /* #project hashtags */
      .replace(/(^|\s)(#[a-zA-Z_]\w*)/gm, function (a, p, t) { return p + '<marker class="hashtag">' + t + '</marker>'; })
      /* Object references T123, D123 */
      .replace(/(^|\W)([TD]\d+(#\d{6})?)/gm, function (a, p, r) { return p + '<marker class="objref">' + r + '</marker>'; })
      /* Bullet lists - or + */
      .replace(/^(\s*[-+]\s)/gm, function (a) { return '<marker class="dash">' + a + '</marker>'; })
      /* Numbered lists */
      .replace(/\W(\d+\.\s)/gm, function (a) { return '<marker class="num">' + a + '</marker>'; })
      /* Curly brace references {F123}, {icon ...} — supports one level of nesting */
      .replace(/\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}/g, function (a) { return '<marker class="bord">' + a + '</marker>'; })
      /* Markdown links [text](url) — matched before generic [...] */
      .replace(/\[([^\[\]]*)\]\(([^)]*)\)/g, function (a) { return '<marker class="link">' + a + '</marker>'; })
      /* Square bracket references [[wiki]] — supports one level of nesting */
      .replace(/\[[^\[\]]*(?:\[[^\[\]]*\][^\[\]]*)*\]/g, function (a) { return '<marker class="bord">' + a + '</marker>'; });
  }

  document.getElementById('_PHE_SYNTAX').addEventListener('click', function () {
    if (!$.active) return;
    $.syntaxEnabled = !$.syntaxEnabled;
    this.classList.toggle('on', $.syntaxEnabled);
    if ($.backdrop) {
      $.backdrop.style.display = $.syntaxEnabled ? '' : 'none';
      var h = document.getElementById('_PHE_HL');
      if (h) h.innerHTML = hlText($.activeTA.value);
      /* The box may have changed while the backdrop was hidden. */
      if ($.syntaxEnabled) refreshBackdropLayout($.activeTA);
    }
  });

  function toggleHighlightSelection(ta) {
    if (!ta) return;
    var s = ta.selectionStart, e = ta.selectionEnd;
    if (s === e) return;

    var v = ta.value;
    var selected = v.substring(s, e);

    if (selected.length >= 4 && selected.slice(0, 2) === '!!' && selected.slice(-2) === '!!') {
      ta.setRangeText(selected.slice(2, -2), s, e, 'select');
      ta.setSelectionRange(s, e - 4);
    } else if (s >= 2 && e + 2 <= v.length && v.substring(s - 2, s) === '!!' && v.substring(e, e + 2) === '!!') {
      ta.setRangeText(selected, s - 2, e + 2, 'select');
      ta.setSelectionRange(s - 2, e - 2);
    } else {
      ta.setRangeText('!!' + selected + '!!', s, e, 'select');
      ta.setSelectionRange(s + 2, e + 2);
    }

    ta.dispatchEvent(new Event('input', { bubbles: true }));
    ta.dispatchEvent(new Event('change', { bubbles: true }));
  }

  /* ════════════════════════════════════════════════════════════
     CHECKBOXES IN THE PREVIEW
     {icon square-o} and {icon check-square-o} render as an empty / ticked
     box.  Clicking one in the preview (Both or View) flips it in the source:
     square-o <-> check-square-o, one undo step, the rest of the text and
     the cursor untouched.  The n-th box in the preview is the n-th
     {icon …} box in the source outside code (``` blocks and `inline`
     code, which Phabricator shows literally); if the counts differ (a stale
     preview) nothing is changed.
     ════════════════════════════════════════════════════════════ */
  var CB_SEL = '.fa-square-o,.fa-check-square-o';
  function sourceCheckboxes(text) {
    var out = [], inFence = false, pos = 0, re = /\{icon\s+(check-square-o|square-o)(?=[\s}])[^}\n]*\}/g;
    text.split('\n').forEach(function (line) {
      if (/^\s*```/.test(line)) inFence = !inFence;
      else if (!inFence) {
        var code = [], m;
        line.replace(/`[^`]*`/g, function (c, o) { code.push([o, o + c.length]); return c; });
        re.lastIndex = 0;
        while ((m = re.exec(line))) {
          var o = m.index;
          if (code.some(function (c) { return o >= c[0] && o < c[1]; })) continue;
          var ns = pos + o + m[0].indexOf(m[1], 5);
          out.push({ start: ns, end: ns + m[1].length, checked: m[1] === 'check-square-o' });
        }
      }
      pos += line.length + 1;
    });
    return out;
  }
  function previewCheckboxes() {
    return Array.prototype.filter.call($.previewEl.querySelectorAll(CB_SEL), function (x) {
      return !x.closest('pre, code, .remarkup-code-block, [id^="_PHE"]');
    });
  }
  document.addEventListener('click', function (e) {
    if (!$.active || !$.previewEl || !$.activeTA || e.button !== 0) return;
    var ic = e.target.closest && e.target.closest(CB_SEL);
    if (!ic || !$.previewEl.contains(ic)) return;
    var icons = previewCheckboxes(), k = icons.indexOf(ic);
    var ta = $.activeTA, src = sourceCheckboxes(ta.value);
    if (k < 0 || icons.length !== src.length) return;
    e.preventDefault(); e.stopPropagation();
    var box = src[k], checked = box.checked;
    ta.setRangeText(checked ? 'square-o' : 'check-square-o', box.start, box.end, 'preserve');
    /* show it at once, before the preview re-renders */
    ic.classList.toggle('fa-square-o', checked); ic.classList.toggle('fa-check-square-o', !checked);
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    ta.dispatchEvent(new Event('change', { bubbles: true }));
  }, true);

  var _hlFloatBtn = null;
  var _hlFloatTA = null;
  var _hlFloatGlobalBound = false;
  var _hlPinnedPos = null;
  var _hlIgnoreMouseUp = false;
  var _hlDragStartTA = null;

  function hideHighlightFloatButton() {
    if (_hlFloatBtn) _hlFloatBtn.style.display = 'none';
  }

  function adjustHighlightAwayFromTableBtn() {
    if (!_hlFloatBtn || _hlFloatBtn.style.display === 'none') return;
    var tblBtn = document.getElementById('_PHE_TBLBTN');
    if (!tblBtn || tblBtn.style.display === 'none') return;

    var h = _hlFloatBtn.getBoundingClientRect();
    var t = tblBtn.getBoundingClientRect();
    var overlapX = h.left < t.right && h.right > t.left;
    var overlapY = h.top < t.bottom && h.bottom > t.top;
    if (!overlapX || !overlapY) return;

    var bw = h.width || 24, bh = h.height || 24, pad = 8;
    var left = h.left, top = h.top;

    var upTop = t.top - bh - pad;
    if (upTop >= pad) {
      top = upTop;
    } else {
      var rightLeft = t.right + pad;
      if (rightLeft <= window.innerWidth - bw - pad) {
        left = rightLeft;
      } else {
        var leftLeft = t.left - bw - pad;
        left = Math.max(pad, leftLeft);
      }
    }

    _hlPinnedPos = { left: left, top: top };
    _hlFloatBtn.style.left = left + 'px';
    _hlFloatBtn.style.top = top + 'px';
  }

  function showHighlightFloatButtonAt(x, y) {
    if (!_hlFloatBtn) return;
    var bw = 24, bh = 24, pad = 8;
    var left = x + 8;
    var top = y + 8;
    left = Math.max(pad, Math.min(window.innerWidth - bw - pad, left));
    top = Math.max(pad, Math.min(window.innerHeight - bh - pad, top));

    _hlPinnedPos = { left: left, top: top };
    _hlFloatBtn.style.left = left + 'px';
    _hlFloatBtn.style.top = top + 'px';
    _hlFloatBtn.style.display = 'inline-flex';

    adjustHighlightAwayFromTableBtn();
    requestAnimationFrame(adjustHighlightAwayFromTableBtn);
    setTimeout(adjustHighlightAwayFromTableBtn, 20);
  }

  function isHighlightSelectionOn(ta) {
    if (!ta) return false;
    var s = ta.selectionStart, e = ta.selectionEnd;
    if (typeof s !== 'number' || typeof e !== 'number' || s === e) return false;
    var v = ta.value;
    var selected = v.substring(s, e);
    if (selected.length >= 4 && selected.slice(0, 2) === '!!' && selected.slice(-2) === '!!') return true;
    if (s >= 2 && e + 2 <= v.length && v.substring(s - 2, s) === '!!' && v.substring(e, e + 2) === '!!') return true;
    return false;
  }

  function updateHighlightButtonState(ta) {
    if (!_hlFloatBtn) return;
    var on = isHighlightSelectionOn(ta);
    _hlFloatBtn.classList.toggle('is-on', on);
    _hlFloatBtn.classList.toggle('is-off', !on);
  }

  function syncHighlightFloatVisibility() {
    if (!_hlFloatBtn || _hlFloatBtn.style.display === 'none') return;
    var ta = getCurrentHighlightTA();
    if (!ta) { hideHighlightFloatButton(); return; }
    var s = ta.selectionStart, e = ta.selectionEnd;
    if (typeof s !== 'number' || typeof e !== 'number' || s === e) {
      hideHighlightFloatButton();
      return;
    }
    _hlFloatTA = ta;
    updateHighlightButtonState(ta);
  }

  function getCurrentHighlightTA() {
    if (!$.active) return null;
    var ae = document.activeElement;
    var inTableEditor = function (el) {
      return !!(el && el.tagName === 'TEXTAREA' && el.closest && el.closest('#_PHE_TBLMOD'));
    };
    if (ae && ae.tagName === 'TEXTAREA') {
      if (inTableEditor(ae)) return ae;
      if (!$.activeTA || ae === $.activeTA) return ae;
    }
    if (_hlFloatTA && document.body.contains(_hlFloatTA)) {
      if (inTableEditor(_hlFloatTA)) return _hlFloatTA;
      if (!$.activeTA || _hlFloatTA === $.activeTA) return _hlFloatTA;
    }
    if ($.activeTA && document.body.contains($.activeTA)) return $.activeTA;
    return null;
  }

  function updateHighlightFloatButtonByMouse(e) {
    if (_hlIgnoreMouseUp || (e && e.target === _hlFloatBtn)) {
      _hlIgnoreMouseUp = false;
      return;
    }
    setTimeout(function () {
      var target = e ? e.target : null;
      var ta = getCurrentHighlightTA();
      if (!ta) { _hlDragStartTA = null; hideHighlightFloatButton(); return; }

      var targetTa = target && target.closest ? target.closest('textarea') : null;
      var taInTable = !!(ta.closest && ta.closest('#_PHE_TBLMOD'));
      var clickInTable = !!(target && target.closest && target.closest('#_PHE_TBLMOD'));
      var draggedFromSameTA = (_hlDragStartTA && _hlDragStartTA === ta);

      if (targetTa) {
        if (targetTa !== ta && !draggedFromSameTA) { _hlDragStartTA = null; hideHighlightFloatButton(); return; }
      } else {
        if (!(taInTable && clickInTable) && !draggedFromSameTA) { _hlDragStartTA = null; hideHighlightFloatButton(); return; }
      }

      var s = ta.selectionStart, end = ta.selectionEnd;
      if (typeof s !== 'number' || typeof end !== 'number' || s === end) {
        _hlDragStartTA = null;
        hideHighlightFloatButton();
        return;
      }
      _hlFloatTA = ta;
      updateHighlightButtonState(ta);
      showHighlightFloatButtonAt(e.clientX, e.clientY);
      _hlDragStartTA = null;
    }, 10);
  }

  function ensureHighlightAssistButton(container, ta) {
    if (!ta) return;
    if (container) {
      container.querySelectorAll('.phe-highlight-btn').forEach(function (n) { n.remove(); });
    }

    _hlFloatTA = ta;

    if (!_hlFloatBtn) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.id = '_PHE_HLBTN';
      btn.textContent = '!!';
      btn.setAttribute('data-phe-highlight', '1');
      btn.title = 'Toggle highlight (!!text!!).';
      btn.setAttribute('aria-label', 'Toggle highlight');
      btn.addEventListener('mousedown', function (e) {
        e.preventDefault();
        _hlIgnoreMouseUp = true;
      });
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        var activeTa = getCurrentHighlightTA();
        if (!activeTa) return;
        _hlFloatTA = activeTa;
        focusNoScroll(activeTa);
        toggleHighlightSelection(activeTa);
        updateHighlightButtonState(activeTa);
        if (_hlPinnedPos) {
          _hlFloatBtn.style.left = _hlPinnedPos.left + 'px';
          _hlFloatBtn.style.top = _hlPinnedPos.top + 'px';
          _hlFloatBtn.style.display = 'inline-flex';
        }
        setTimeout(syncHighlightFloatVisibility, 0);
      });
      document.body.appendChild(btn);
      _hlFloatBtn = btn;
    }

    if (!_hlFloatGlobalBound) {
      window.addEventListener('mousedown', function (e) {
        var target = e ? e.target : null;
        var targetTa = target && target.closest ? target.closest('textarea') : null;
        if (targetTa) {
          _hlDragStartTA = targetTa;
          return;
        }
        _hlDragStartTA = null;
      }, true);
      window.addEventListener('mouseup', updateHighlightFloatButtonByMouse, true);
      window.addEventListener('keyup', function () { setTimeout(syncHighlightFloatVisibility, 0); }, true);
      window.addEventListener('input', function () { setTimeout(syncHighlightFloatVisibility, 0); }, true);
      document.addEventListener('selectionchange', function () { setTimeout(syncHighlightFloatVisibility, 0); }, true);
      _hlFloatGlobalBound = true;
    }
  }

  document.getElementById('_PHE_EDIT').addEventListener('click', function () {
    if (!$.active) {
      var bars = document.getElementsByClassName('remarkup-assist-bar');
      if (!bars.length) { alert('Remarkup editor not found'); return; }
      var multi = bars.length > 1;
      var container = bars[bars.length - 1].parentElement;
      var preview = getPreviewEl(multi, container);
      if (!preview) { alert('Preview area unavailable'); return; }
      showPreviewAncestors(preview);
      $.remarkEl = container; $.previewEl = preview; $.isMulti = multi;
      $.savedScrollY = window.scrollY;
      container.classList.remove('remarkup-preview-active');
      applyLeft(container); applyRight(preview); applyDivider();
      if (multi) hideDialog(true);
      var ta = container.querySelector('textarea');
      if (ta) {
        ta.focus();
        $.activeTA = ta;
        _pvLastText = ta.value;
        $._hadMono = ta.classList.contains('PhabricatorMonospaced');
        if (!$._hadMono) {
          ta.classList.add('PhabricatorMonospaced');
        }
        $.assistBar = bars[bars.length - 1];
        $.backdrop = document.createElement('div');
        $.backdrop.className = 'phe-bd';
        $.backdrop.innerHTML = '<div id="_PHE_HL" style="will-change:transform"></div>';
        ta.parentElement.insertBefore($.backdrop, ta);
        syncBackdropStyles(ta, $.backdrop, bars[bars.length - 1]);
        $.selHighlight = document.createElement('div');
        $.selHighlight.className = 'phe-bd';
        $.selHighlight.id = '_PHE_SEL_HL';
        ta.parentElement.insertBefore($.selHighlight, ta);
        syncBackdropStyles(ta, $.selHighlight, bars[bars.length - 1]);
        ta.addEventListener('input', function () {
          if (!$.syntaxEnabled) return;
          var h = document.getElementById('_PHE_HL');
          if (h) h.innerHTML = hlText(ta.value);
          setupBackdropScrollAnim(ta);
        });
        ta.dispatchEvent(new Event('input'));
        setupBackdropScrollAnim(ta);
        watchBackdropLayout(ta);
        ta.addEventListener('scroll', function () {
          var st = ta.scrollTop;
          _lastEdFrac = editorScrollFraction();
          /* Backdrop: use ScrollTimeline animation when available (compositor thread,
             zero lag); otherwise fall back to manual transform (1-frame lag). */
          if ($.backdrop) {
            var _hl = $.backdrop.querySelector('#_PHE_HL');
            if (_hl && !_hl._pheBdAnim) _hl.style.transform = 'translateY(-' + st + 'px)';
          }
          /* Defer layout writes to rAF so the synchronous scroll path stays
             layout-write-free, preventing forced synchronous layout on ScrollSyncer reads. */
          var _sh = $.selHighlight, _g = document.getElementById('_PHE_SEL_GLOW');
          requestAnimationFrame(function () {
            if (_sh) _sh.scrollTop = st;
            if (_g && _sh) {
              var sp = _sh.querySelector('.phe-preview-sel');
              if (sp) { var r = sp.getBoundingClientRect(); _g.style.top = r.top + 'px'; _g.style.left = r.left + 'px'; }
            }
          });
        });
        $.syntaxEnabled = true;
        document.getElementById('_PHE_SYNTAX').classList.add('on');
        ensureHighlightAssistButton(container, ta);
        ta.addEventListener('input', schedulePreviewRefresh);
        ta.addEventListener('input', updateSaveBtn);
        $.syncer = new ScrollSyncer(ta);
      }
      $.active = true;
      /* Update button: shown only when auto-preview is OFF */
      var _existingUpd = document.getElementById('_PHE_PVUPD');
      if (_existingUpd) _existingUpd.parentElement.removeChild(_existingUpd);
      var _updBtn = document.createElement('button');
      _updBtn.id = '_PHE_PVUPD'; _updBtn.textContent = '↻ Update';
      _updBtn.style.display = $.autoPreview ? 'none' : 'block';
      document.body.appendChild(_updBtn);
      positionUpdateBtn();
      _updBtn.addEventListener('click', function () { _pvLastText = ''; doPreviewRefresh(); });
      updateSaveBtn();
      stopMinimap();
      startMinimap();
      this.textContent = '← Back'; this.classList.add('on');
      updatePageFlip();
    } else {
      if ($.syncer) { $.syncer.destroy(); $.syncer = null; }
      unwatchBackdropLayout();
      $.activeTA = null; $.assistBar = null; _lastEdFrac = null;
      clearTimeout(_pvTimer);
      stopPreviewWait();
      stopMinimap();
      if ($.remarkEl) {
        $.remarkEl.removeAttribute('style');
        var bar = $.remarkEl.querySelector('.remarkup-assist-bar');
        if (bar) bar.removeAttribute('style');
        var ta = $.remarkEl.querySelector('textarea');
        if (ta) {
          if (!$._hadMono) ta.classList.remove('PhabricatorMonospaced');
          var node = ta.parentElement; while (node && node !== $.remarkEl) { node.removeAttribute('style'); node = node.parentElement; } ta.removeAttribute('style');
        }
      }
      if ($.previewEl) { $.previewEl.removeAttribute('style'); $.previewEl.classList.remove('phe-pv'); }
      if ($.backdrop) {
        var _hlClean = $.backdrop.querySelector('#_PHE_HL');
        if (_hlClean && _hlClean._pheBdAnim) { try { _hlClean._pheBdAnim.cancel(); } catch(e){} }
        if ($.backdrop.parentElement) $.backdrop.parentElement.removeChild($.backdrop);
      }
      if ($.selHighlight && $.selHighlight.parentElement) $.selHighlight.parentElement.removeChild($.selHighlight);
      var _g = document.getElementById('_PHE_SEL_GLOW');
      if (_g && _g.parentElement) _g.parentElement.removeChild(_g);
      var _pu = document.getElementById('_PHE_PVUPD');
      if (_pu && _pu.parentElement) _pu.parentElement.removeChild(_pu);
      hideHighlightFloatButton();
      $.backdrop = null; $.selHighlight = null; DIV.style.display = 'none';
      document.getElementById('_PHE_SYNTAX').classList.remove('on');
      restorePreviewAncestors();
      if ($.isMulti) { setPreview(true); hideDialog(false); }
      else setPreview(false);
      $.active = false; $.remarkEl = null; $.previewEl = null;
      this.textContent = 'Edit Mode'; this.classList.remove('on');
      updatePageFlip();
      window.scrollTo(0, $.savedScrollY);
      updateSaveBtn();
      startMinimap();
    }
  });

  var fb = document.createElement('div'); fb.id = '_PHE_FB';
  fb.innerHTML = '<div class="fb-row"><input type="text" id="_PHE_FI" placeholder="Find…"><span id="_PHE_FC"></span>' +
    '<label><input type="checkbox" id="_PHE_FCASE"> Aa</label><label><input type="checkbox" id="_PHE_FWORD"> [W]</label>' +
    '<button class="ph-btn sm" id="_PHE_FFIND">Find ↵</button></div>' +
    '<div class="fb-row"><input type="text" id="_PHE_RI" placeholder="Replace…">' +
    '<label><input type="checkbox" id="_PHE_RALL"> All</label><button class="ph-btn sm" id="_PHE_FREPLACE">Replace</button></div>';
  document.body.appendChild(fb);
  document.getElementById('_PHE_FINDBTN').addEventListener('click', function () { fb.classList.toggle('open'); if (fb.classList.contains('open')) document.getElementById('_PHE_FI').focus(); });
  function getSearchRe(txt) { var flags = document.getElementById('_PHE_FCASE').checked ? 'g' : 'gi'; var ww = document.getElementById('_PHE_FWORD').checked; txt = txt.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&'); return new RegExp(ww ? '\\b' + txt + '\\b' : txt, flags); }
  document.getElementById('_PHE_FFIND').addEventListener('click', function () {
    var ta = getTA(); if (!ta) return; var ft = document.getElementById('_PHE_FI').value; if (!ft) return;
    var re = getSearchRe(ft), text = ta.value, total = ((text || '').match(re) || []).length;
    if (!total) { document.getElementById('_PHE_FC').textContent = '0/0'; return; }
    var cur = ta.selectionEnd, below = text.substring(cur), belowN = ((below || '').match(re) || []).length;
    if (belowN === 0) { ta.setSelectionRange(0, 0); below = text; cur = 0; belowN = total; }
    var pos = below.search(re) + cur; ta.setSelectionRange(pos, pos + ft.length); ta.focus();
    document.getElementById('_PHE_FC').textContent = (total - belowN + 1) + '/' + total;
  });
  document.getElementById('_PHE_FI').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); document.getElementById('_PHE_FFIND').click(); } });
  document.getElementById('_PHE_FREPLACE').addEventListener('click', function () {
    var ta = getTA(); if (!ta) return; var ft = document.getElementById('_PHE_FI').value, rt = document.getElementById('_PHE_RI').value;
    var all = document.getElementById('_PHE_RALL').checked, re = getSearchRe(ft), text = ta.value; if (!re.test(text)) return;
    if (all) ta.value = text.replace(re, rt); else { var pos = text.search(re); ta.setRangeText(rt, pos, pos + ft.length, 'select'); }
  });

  function ins(ta, tok) { insT(ta, tok, tok); }
  function insT(ta, t1, t2) { var s = ta.selectionStart, e = ta.selectionEnd; ta.setRangeText(t1 + ta.value.substring(s, e) + t2, s, e, 'select'); }
  window.addEventListener('keydown', function (e) {
    if (document.activeElement.type !== 'textarea') return;
    var ta = document.activeElement;
    /* Keep native editing behavior for non-primary textareas (e.g. table modal). */
    if (!$.activeTA || ta !== $.activeTA) return;
    if (e.ctrlKey && e.key === 'b') { ins(ta, '**'); ta.setSelectionRange(ta.selectionEnd - 2, ta.selectionEnd - 2); e.preventDefault(); }
    else if (e.ctrlKey && e.key === 'i') { ins(ta, '//'); ta.setSelectionRange(ta.selectionEnd - 2, ta.selectionEnd - 2); e.preventDefault(); }
    else if (e.ctrlKey && e.key === 's') { e.preventDefault(); document.getElementById('_PHE_SAVE').click(); }
    else if (e.key === '`' || e.key === '"' || e.key === "'") { ins(ta, e.key); ta.setSelectionRange(ta.selectionEnd - 1, ta.selectionEnd - 1); e.preventDefault(); }
    else if (e.key === '(') { insT(ta, '(', ')'); ta.setSelectionRange(ta.selectionEnd - 1, ta.selectionEnd - 1); e.preventDefault(); }
    else if (e.key === '[') { insT(ta, '[', ']'); ta.setSelectionRange(ta.selectionEnd - 1, ta.selectionEnd - 1); e.preventDefault(); }
    else if (e.key === '{') { insT(ta, '{', '}'); ta.setSelectionRange(ta.selectionEnd - 1, ta.selectionEnd - 1); e.preventDefault(); }
    else if (e.key === 'Tab') {
      var s = ta.selectionStart; while (s > 0 && ta.value[s - 1] !== '\n') s--;
      var end = ta.selectionEnd; while (end < ta.value.length && ta.value[end] !== '\n' && ta.value[end + 1] !== '\n') end++;
      ta.setRangeText(ta.value.substring(s, end).split('\n').map(function (l) { return e.shiftKey ? l.replace(/^  /, '') : '  ' + l; }).join('\n'), s, end, 'select'); e.preventDefault();
    }
    else if (e.key === 'Enter') {
      e.preventDefault(); var s = ta.selectionStart; while (s > 0 && ta.value[s - 1] !== '\n') s--;
      var cur = ta.value.substring(s, ta.selectionStart);
      var ind = (cur.match(/^\s*[-+]*(\d+\.)*\s*/m) || [''])[0];
      if (ind.match(/\d+\./)) ind = ind.replace(/\d+/, function (n) { return parseInt(n) + 1; });
      var br = ta.closest('td') ? '{newline} \n' : '\n';
      ta.setRangeText(ta.value.substring(s, ta.selectionEnd) + br + ind, s, ta.selectionEnd, 'end');
      ta.dispatchEvent(new Event('input'));
    }
  });

  (function () {
    /* A table row: | cell | cell | … (cells may be empty) */
    var TR = /^\s*\|(?:[^|\n]*\|)+\s*$/, oRange = null, oTA = null;
    var SEP_RE = /^\s*:?-{3,}:?\s*$/;
    var tBtn = document.createElement('button'); tBtn.id = '_PHE_TBLBTN'; tBtn.textContent = 'Table Editor';
    var tMd = document.createElement('div'); tMd.id = '_PHE_TBLMOD';
    document.body.appendChild(tBtn); document.body.appendChild(tMd);
    function isTable(t) { var ls = t.trim().split('\n'); return ls.length > 0 && ls.every(function (l) { return TR.test(l); }); }
    function isSepRow(row) { return row.length > 0 && row.every(function (c) { return SEP_RE.test(c); }); }
    /* Cells of one row; keeps empty cells so columns don't shift. */
    function splitRow(r) { return r.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(function (c) { return c.trim(); }); }

    /* The table rows touched by the selection [s, e) — only those rows: a
       selection inside one row (even part of one cell) gives that row, one
       spanning two rows gives those two.  A separator row (| --- |) at the
       top is left out so it isn't edited as data; header + separator keeps
       the header.  Returns null when no row is touched, or when rows of two
       different tables are (ambiguous). */
    function findTableBlock(text, s, e) {
      var lines = text.split('\n'), starts = [], p = 0;
      for (var i = 0; i < lines.length; i++) { starts.push(p); p += lines[i].length + 1; }
      function lineAt(pos) { var lo = 0, hi = lines.length - 1; while (lo < hi) { var mid = (lo + hi + 1) >> 1; if (starts[mid] <= pos) lo = mid; else hi = mid - 1; } return lo; }
      var a = lineAt(s), b = lineAt(e > s ? e - 1 : e); /* a selection ending at a line start doesn't touch that line */
      var first = -1, last = -1, tableStart = -1;
      for (var li = a; li <= b; li++) {
        if (!TR.test(lines[li])) continue;
        var bs = li; while (bs > 0 && TR.test(lines[bs - 1])) bs--;
        if (tableStart >= 0 && bs !== tableStart) return null;
        tableStart = bs;
        if (first < 0) first = li;
        last = li;
      }
      if (first < 0) return null;
      while (first <= last && isSepRow(splitRow(lines[first]))) first++;
      if (first > last) return null;
      var start = starts[first], end = starts[last] + lines[last].length;
      var rows = lines.slice(first, last + 1).map(splitRow);
      var body = rows.filter(function (r) { return !isSepRow(r); });
      return {
        start: start, end: end, text: text.substring(start, end),
        rows: body.length, cols: Math.max.apply(null, body.map(function (r) { return r.length; }).concat([0]))
      };
    }

    /* Screen position of character `pos` in a textarea (for keyboard selections). */
    function caretXY(ta, pos) {
      var m = document.createElement('div');
      m.className = 'phe-bd'; m.style.visibility = 'hidden';
      ta.parentElement.insertBefore(m, ta);
      syncBackdropStyles(ta, m, null);
      m.textContent = ta.value.substring(0, pos);
      var sp = document.createElement('span'); sp.textContent = '​'; m.appendChild(sp);
      var r = ta.getBoundingClientRect();
      var xy = { x: r.left + sp.offsetLeft, y: r.top + sp.offsetTop - ta.scrollTop + (sp.offsetHeight || 16) };
      m.parentElement.removeChild(m);
      return { x: Math.max(r.left + 8, Math.min(r.right - 8, xy.x)), y: Math.max(r.top + 8, Math.min(r.bottom - 8, xy.y)) };
    }

    function hideTableBtn() { tBtn.style.display = 'none'; }
    /* Show the Table Editor button when the selection touches table rows. */
    function checkTableSelection(x, y) {
      var ta = document.activeElement;
      if (!ta || ta.tagName !== 'TEXTAREA' || tMd.contains(ta)) { hideTableBtn(); return; }
      var s = ta.selectionStart, end = ta.selectionEnd;
      var blk = s !== end ? findTableBlock(ta.value, s, end) : null;
      if (!blk) { hideTableBtn(); return; }
      oTA = ta; oRange = { selectionStart: blk.start, selectionEnd: blk.end, originalText: blk.text };
      tBtn.textContent = 'Table Editor · ' + blk.rows + '×' + blk.cols;
      tBtn.title = 'Edit the selected table rows (' + blk.rows + ' rows × ' + blk.cols + ' columns)';
      if (x == null) { var c = caretXY(ta, end); x = c.x; y = c.y; }
      tBtn.style.display = 'block';
      var bw = tBtn.offsetWidth, bh = tBtn.offsetHeight;
      tBtn.style.left = Math.max(8, Math.min(window.innerWidth - bw - 8, x)) + 'px';
      tBtn.style.top = Math.max(52, Math.min(window.innerHeight - bh - 8, y)) + 'px';
      adjustHighlightAwayFromTableBtn();
    }
    /* Table button and highlight button are both shown on mouseup timers so
       the selection is stable before we decide whether to show them. */
    window.addEventListener('mouseup', function (e) {
      if (e.target === tBtn) return;
      if (document.activeElement.type !== 'textarea') { hideTableBtn(); return; }
      setTimeout(function () { checkTableSelection(e.clientX, e.clientY); }, 10);
    });
    /* keyboard selections: Shift+arrows, Shift+Home/End, Ctrl+A, … */
    window.addEventListener('keyup', function (e) {
      var ta = document.activeElement;
      if (!ta || ta.tagName !== 'TEXTAREA') return;
      if (ta.selectionStart === ta.selectionEnd) { if (tBtn.style.display !== 'none') hideTableBtn(); return; }
      var k = e.key || ''; /* synthetic keyup events (preview refresh) carry no key */
      if (e.shiftKey || /^(Shift|a|A)$/.test(k) || k.indexOf('Arrow') === 0) checkTableSelection(null, null);
    });
    tBtn.addEventListener('click', function () {
      if (!oRange || !isTable(oRange.originalText)) return;
      var parsed = oRange.originalText.trim().split('\n').map(splitRow);
      var hasHeader = false;
      if (parsed.length >= 2 && isSepRow(parsed[1])) {
        hasHeader = true;
        parsed.splice(1, 1);
      }
      buildMod(parsed, hasHeader);
      tBtn.style.display = 'none';
    });
    function replaceWith(text) { text = text.replace(/(\n)(?=[^|])/g, ''); oTA.setRangeText(text, oRange.selectionStart, oRange.selectionEnd, 'select'); }

    function buildMod(data, hasHeader) {
      tMd.innerHTML = ''; tMd.style.display = 'block';

      /* ── Modal header ── */
      var header = document.createElement('div'); header.className = 'tm-header';
      var titleWrap = document.createElement('div');
      var titleEl = document.createElement('span'); titleEl.className = 'tm-title'; titleEl.textContent = '📊 Table Editor';
      var infoEl = document.createElement('span'); infoEl.className = 'tm-info';
      titleWrap.appendChild(titleEl); titleWrap.appendChild(infoEl);
      var headerActions = document.createElement('div'); headerActions.className = 'tm-header-actions';
      header.appendChild(titleWrap); header.appendChild(headerActions);
      tMd.appendChild(header);

      /* ── Save / Discard in header actions ── */
      var saveBtn = document.createElement('button'); saveBtn.textContent = '💾 Save'; saveBtn.className = 'ph-btn save';
      var discardBtn = document.createElement('button'); discardBtn.textContent = 'Discard'; discardBtn.className = 'ph-btn cancel';
      discardBtn.addEventListener('click', function () { tMd.style.display = 'none'; });
      headerActions.appendChild(saveBtn); headerActions.appendChild(discardBtn);

      /* ── Table ── */
      var tbl = document.createElement('table');

      function autoSize(ta) {
        ta.style.height = 'auto';
        ta.style.height = Math.max(ta.scrollHeight, 24) + 'px';
      }

      function mkCell(text, r, c) {
        var td = document.createElement('td');
        var ta = document.createElement('textarea');
        ta.value = text.replace(/\{newline\}/g, '{newline}\n');
        ta.rows = 1;
        ta.dataset.row = r; ta.dataset.col = c;
        ta.addEventListener('input', function () { autoSize(ta); });
        /* Allow non-textarea targets inside table editor (td/tr wrappers) to
           receive Tab navigation; the global keydown handler skips these since
           they are not $.activeTA. */
        ta.addEventListener('keydown', function (e) {
          if (e.key !== 'Tab') return;
          e.preventDefault();
          var cells = Array.from(tbl.querySelectorAll('td textarea'));
          var idx = cells.indexOf(ta);
          if (idx < 0) return;
          var next = idx + (e.shiftKey ? -1 : 1);
          if (next < 0) next = cells.length - 1;
          if (next >= cells.length) next = 0;
          var nextTa = cells[next];
          nextTa.focus();
          nextTa.select();
        });
        td.appendChild(ta);
        return td;
      }

      function updateInfo() {
        var rc = tbl.rows.length - 1; /* -1 for colDelRow */
        var cc = tbl.rows[1] ? tbl.rows[1].cells.length - 1 : 0; /* -1 for row-delete col */
        infoEl.textContent = rc + ' rows × ' + cc + ' cols' + (hasHeader ? ' (header)' : '');
      }

      function rebuildRowIndices() {
        Array.from(tbl.rows).forEach(function (tr, ri) {
          if (tr === colDelRow) return;
          Array.from(tr.cells).forEach(function (td) {
            var ta = td.querySelector('textarea');
            if (ta) { ta.dataset.row = ri; }
          });
          /* Update header class — first data row (row index 1 in DOM, since 0 is colDelRow) */
          tr.classList.toggle('phe-tbl-hdr', hasHeader && tr === tbl.rows[1]);
        });
      }

      function ensureColDelRowAttached() {
        var firstRow = tbl.rows[0];
        if (firstRow !== colDelRow) tbl.insertBefore(colDelRow, firstRow || null);
      }

      /* ── Column delete buttons row ── */
      var colDelRow = document.createElement('tr');
      function buildColDelRow() {
        colDelRow.innerHTML = '';
        /* Count columns from first data row (rows[0] is colDelRow itself). */
        var firstDataRow = tbl.rows[1];
        var cc = firstDataRow ? firstDataRow.cells.length - 1 : 0;
        for (var ci = 0; ci < cc; ci++) {
          (function (col) {
            var td = document.createElement('td'); td.className = 'tm-del-col'; td.textContent = '✕';
            td.title = 'Delete column ' + (col + 1);
            td.addEventListener('click', function () {
              /* Check if column has content */
              var hasContent = false;
              Array.from(tbl.rows).forEach(function (tr) {
                if (tr === colDelRow) return;
                var cell = tr.cells[col + 1]; /* +1 for row-delete column */
                if (cell) { var ta = cell.querySelector('textarea'); if (ta && ta.value.trim()) hasContent = true; }
              });
              if (hasContent && !confirm('Delete column ' + (col + 1) + '? It contains data.')) return;
              Array.from(tbl.rows).forEach(function (tr) {
                if (tr === colDelRow) return;
                var cell = tr.cells[col + 1];
                if (cell) tr.removeChild(cell);
              });
              buildColDelRow();
              rebuildRowIndices();
              updateInfo();
            });
            colDelRow.appendChild(td);
          })(ci);
        }
        /* Empty corner cell for the row-delete column */
        var corner = document.createElement('td'); corner.style.border = 'none'; corner.style.minWidth = 'auto';
        colDelRow.insertBefore(corner, colDelRow.firstChild);
      }

      /* ── Build data rows ── */
      data.forEach(function (row, ri) {
        var tr = document.createElement('tr');
        if (hasHeader && ri === 0) tr.classList.add('phe-tbl-hdr');
        /* Row delete button */
        var delTd = document.createElement('td'); delTd.className = 'tm-del-row'; delTd.textContent = '✕';
        delTd.title = 'Delete row ' + (ri + 1);
        delTd.addEventListener('click', function () {
          var hasContent = false;
          Array.from(tr.cells).forEach(function (td) {
            if (td === delTd) return;
            var ta = td.querySelector('textarea'); if (ta && ta.value.trim()) hasContent = true;
          });
          if (hasContent && !confirm('Delete this row? It contains data.')) return;
          tbl.removeChild(tr);
          rebuildRowIndices();
          updateInfo();
        });
        tr.appendChild(delTd);
        row.forEach(function (cell, ci) { tr.appendChild(mkCell(cell, ri, ci)); });
        tbl.appendChild(tr);
      });

      ensureColDelRowAttached();
      buildColDelRow();
      tMd.appendChild(tbl);

      /* ── Auto-size after DOM insertion so scrollHeight is available ── */
      requestAnimationFrame(function () {
        redistributeColWidths();
        tMd.querySelectorAll('textarea').forEach(autoSize);
      });

      /* ── Measure max content width per column, then distribute proportionally ── */
      function redistributeColWidths() {
        var dataRows = Array.from(tbl.rows).filter(function (tr) { return tr !== colDelRow; });
        if (!dataRows.length) return;
        var cc = dataRows[0].cells.length - 1; /* -1 for row-delete col */
        if (cc <= 0) return;

        /* Hidden measuring element */
        var ruler = document.createElement('span');
        ruler.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;font:13px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;padding:0 8px;';
        document.body.appendChild(ruler);

        var maxWidths = [];
        for (var ci = 0; ci < cc; ci++) {
          var maxW = 60; /* minimum floor */
          dataRows.forEach(function (tr) {
            var td = tr.cells[ci + 1]; /* +1 for row-delete col */
            if (!td) return;
            var ta = td.querySelector('textarea');
            if (!ta) return;
            /* Measure the longest line in this cell */
            var lines = ta.value.split('\n');
            lines.forEach(function (line) {
              ruler.textContent = line;
              var w = ruler.offsetWidth + 20; /* +20 for padding */
              if (w > maxW) maxW = w;
            });
          });
          maxWidths.push(Math.min(maxW, 500)); /* cap at 500px */
        }
        document.body.removeChild(ruler);

        var totalW = maxWidths.reduce(function (sum, w) { return sum + w; }, 0);
        /* Set proportional widths via colgroup */
        var cg = tbl.querySelector('colgroup');
        if (!cg) { cg = document.createElement('colgroup'); tbl.insertBefore(cg, tbl.firstChild); }
        cg.innerHTML = '';
        /* First col: row-delete column (fixed narrow) */
        var delCol = document.createElement('col'); delCol.style.width = '22px'; cg.appendChild(delCol);
        maxWidths.forEach(function (w) {
          var col = document.createElement('col');
          col.style.width = Math.max(Math.round((w / totalW) * 100), 5) + '%';
          cg.appendChild(col);
        });
      }

      /* ── Toolbar buttons ── */
      var btns = document.createElement('div'); btns.className = 'tm-btns';
      var hdrBtn = document.createElement('button'); hdrBtn.className = 'ph-btn' + (hasHeader ? ' on' : '');
      hdrBtn.textContent = 'Toggle Header';
      hdrBtn.addEventListener('click', function () {
        hasHeader = !hasHeader;
        hdrBtn.classList.toggle('on', hasHeader);
        rebuildRowIndices();
        updateInfo();
      });
      btns.appendChild(hdrBtn);

      [['+ Row', function () {
        var cc = tbl.rows[1] ? tbl.rows[1].cells.length - 1 : 0; /* -1 for del col */
        var ri = tbl.rows.length - 1; /* -1 for colDelRow */
        var tr = document.createElement('tr');
        var delTd = document.createElement('td'); delTd.className = 'tm-del-row'; delTd.textContent = '✕';
        delTd.addEventListener('click', function () {
          var hasContent = false;
          Array.from(tr.cells).forEach(function (td) {
            if (td === delTd) return;
            var ta = td.querySelector('textarea'); if (ta && ta.value.trim()) hasContent = true;
          });
          if (hasContent && !confirm('Delete this row? It contains data.')) return;
          tbl.removeChild(tr);
          rebuildRowIndices(); updateInfo();
        });
        tr.appendChild(delTd);
        for (var c = 0; c < cc; c++) tr.appendChild(mkCell('', ri, c));
        tbl.appendChild(tr);
        rebuildRowIndices(); updateInfo();
        requestAnimationFrame(function () { tr.querySelectorAll('textarea').forEach(autoSize); });
      }],
      ['+ Col', function () {
        var ci = tbl.rows[1] ? tbl.rows[1].cells.length - 1 : 0;
        Array.from(tbl.rows).forEach(function (tr, ri) {
          if (tr === colDelRow) return;
          tr.appendChild(mkCell('', ri, ci));
        });
        buildColDelRow();
        rebuildRowIndices(); updateInfo();
        redistributeColWidths();
      }]
      ].forEach(function (pair) {
        var b = document.createElement('button'); b.textContent = pair[0]; b.className = 'ph-btn';
        b.addEventListener('click', pair[1]); btns.appendChild(b);
      });
      tMd.appendChild(btns);

      function serializeCellValue(ta) {
        return ta.value
          .replace(/\{newline\}[ \t]*\n[ \t]*/g, '{newline} ')
          .replace(/\n/g, '{newline} ')
          .trim();
      }

      /* ── Save handler ── */
      saveBtn.addEventListener('click', function () {
        var rows = Array.from(tbl.rows).filter(function (tr) { return tr !== colDelRow; });
        var lines = rows.map(function (tr) {
          return Array.from(tr.cells).filter(function (td) { return !td.classList.contains('tm-del-row'); })
            .map(function (td) { return serializeCellValue(td.firstChild); });
        }).map(function (r) { return '| ' + r.join(' | ') + ' |'; });
        /* Insert header separator after first row if header is active */
        if (hasHeader && lines.length > 0) {
          var cc = rows[0] ? rows[0].cells.length - 1 : 1;
          var sep = '| ' + Array(cc).fill('-----').join(' | ') + ' |';
          lines.splice(1, 0, sep);
        }
        replaceWith(lines.join('\n'));
        if (oTA) {
          oTA.dispatchEvent(new Event('input', { bubbles: true }));
          oTA.dispatchEvent(new Event('change', { bubbles: true }));
        }
        tMd.style.display = 'none';
      });

      updateInfo();
    }
  })();

  /* ────────────────── PASTE WITH FORMATTING ──────────────────
     Text copied from a web page, Word, Google Docs, Outlook, Excel or a
     Phabricator page reaches the clipboard as HTML as well as plain text.
     The browser would paste only the plain text, losing headings, bold /
     italic / underline / strikethrough, lists, links, tables, quotes and
     code, so the HTML is converted to the matching Remarkup instead.
     Plain text is still pasted with Ctrl+Shift+V (Cmd+Shift+V), when the
     HTML is all monospace (code copied from an editor such as VS Code),
     when it carries no formatting, and in table-editor cells. */
  function htmlToRemarkup(html) {
    var doc = new DOMParser().parseFromString(html, 'text/html'), body = doc.body;
    if (!body || !/\S/.test(body.textContent || '')) return null; /* e.g. an image only */
    /* Private-use stand-ins that tidy() leaves alone, restored at the end:
       newline / space / tab inside code blocks and indentation, a line break
       between line-like blocks (div, list item, Word list paragraph) and an
       intentionally empty line. */
    var P_NL = '', P_SP = '', LB = '', P_TAB = '', EMPTY = '';
    var BB = '\n\n', IND = P_SP + P_SP;
    var BLOCK_TAGS = 'address,article,aside,blockquote,center,dd,details,div,dl,dt,fieldset,figcaption,figure,footer,form,h1,h2,h3,h4,h5,h6,header,hr,li,main,nav,ol,p,pre,section,summary,table,tbody,td,tfoot,th,thead,tr,ul';
    var BLOCK = new RegExp('^(' + BLOCK_TAGS.toUpperCase().replace(/,/g, '|') + ')$');
    var SKIP = /^(SCRIPT|STYLE|HEAD|TITLE|META|LINK|TEMPLATE|NOSCRIPT|BUTTON|SELECT|TEXTAREA|SVG|CANVAS|IFRAME|OBJECT|AUDIO|VIDEO)$/;
    var CODE_TAG = /^(PRE|CODE|TT|KBD|SAMP)$/;
    var MONO = /monospace|consolas|courier|menlo|monaco|source code|cascadia|fira code|jetbrains/i;

    function tagOf(el) { return (el.tagName || '').toUpperCase(); }
    function css(el, p) { return ((el.style && el.style.getPropertyValue(p)) || '').toLowerCase().trim(); }
    function ext(ctx, o) { var c = {}, k; for (k in ctx) c[k] = ctx[k]; for (k in o) c[k] = o[k]; return c; }
    function protect(t) { return t.replace(/\n/g, P_NL).replace(/ /g, P_SP).replace(/\t/g, P_TAB); }
    /* Collapse whitespace the way HTML renders it; LB / newline runs become
       one line break, or a blank line when two real newlines are in the run. */
    function tidy(s) {
      return s.replace(/[ \t]+/g, ' ')
        .replace(/ ?([\n]+) ?/g, function (m, br) { return br.replace(//g, '').length >= 2 ? '\n\n' : '\n'; })
        .replace(/\*\*\*\*|\/\/\/\/|____|~~~~|!!!!/g, '') /* **a****b** → **ab** */
        .replace(/^[ \n]+|[ \n]+$/g, '');
    }
    function oneLine(s) { return s.replace(/\s*\n\s*/g, ' ').trim(); }
    /* Put a marker around each line, keeping surrounding spaces outside it
       (`** a **` would not render). */
    function wrap(s, m) {
      return s.split('\n').map(function (l) {
        var x = /^(\s*)([\s\S]*?)(\s*)$/.exec(l);
        return x[2] ? x[1] + m + x[2] + m + x[3] : l;
      }).join('\n');
    }
    /* Formatting an element turns on (by tag or inline style), skipping what
       an ancestor already turned on. */
    function formats(el, ctx) {
      var t = tagOf(el), c = ext(ctx, {}), mk = [];
      if (c.code) return { c: c, mk: mk };
      if (CODE_TAG.test(t) || MONO.test(css(el, 'font-family'))) { c.code = true; return { c: c, mk: ['`'] }; }
      var fw = css(el, 'font-weight'), fs = css(el, 'font-style'), cls = el.getAttribute('class') || '',
        deco = css(el, 'text-decoration') + ' ' + css(el, 'text-decoration-line');
      function on(flag, yes, m) { if (yes && !c[flag]) { c[flag] = true; mk.push(m); } }
      /* Google Docs wraps everything in <b style="font-weight:normal"> */
      on('b', /^(bold|bolder|[6-9]00)$/.test(fw) || (/^(B|STRONG)$/.test(t) && !/^(normal|lighter|[1-5]00)$/.test(fw)), '**');
      on('i', /^(italic|oblique)/.test(fs) || (/^(I|EM|CITE|VAR|DFN)$/.test(t) && fs !== 'normal'), '//');
      on('u', !c.link && (/underline/.test(deco) || /^(U|INS)$/.test(t)), '__');
      on('s', /line-through/.test(deco) || /^(S|STRIKE|DEL)$/.test(t), '~~');
      on('m', t === 'MARK' || /(^|\s)remarkup-highlight(\s|$)/.test(cls), '!!');
      return { c: c, mk: mk };
    }
    function kids(el, ctx) {
      var s = '';
      for (var n = el.firstChild; n; n = n.nextSibling) s += conv(n, ctx);
      return s;
    }
    function conv(node, ctx) {
      if (node.nodeType === 3) return node.nodeValue.replace(/\s+/g, ' ');
      if (node.nodeType !== 1) return '';
      var el = node, tag = tagOf(el), st = el.getAttribute('style') || '', cls = el.getAttribute('class') || '';
      if (SKIP.test(tag) || css(el, 'display') === 'none' || /mso-list\s*:\s*ignore/i.test(st)) return '';
      /* Phabricator's rendered {icon …}, e.g. the preview's checkboxes */
      var icon = /(^|\s)phui-icon-view(\s|$)/.test(cls) && /(?:^|\s)fa-([\w-]+)/.exec(cls);
      if (icon) return '{icon ' + icon[1] + '}';
      switch (tag) {
        case 'BR': return '\n';
        case 'HR': return ctx.cell ? '' : BB + '---' + BB;
        case 'IMG': return img(el, ctx);
        case 'PRE': return pre(el, ctx);
        case 'UL': case 'OL': return list(el, ctx);
        case 'TABLE': return table(el, ctx);
        case 'BLOCKQUOTE': return quote(el, ctx);
        case 'A': if (!ctx.link) return link(el, ctx); break;
      }
      if (/^H[1-6]$/.test(tag)) {
        var h = oneLine(tidy(kids(el, ext(ctx, { b: true }))));
        if (!h || ctx.cell || ctx.list) return h;
        var eq = new Array(+tag[1] + 1).join('=');
        return BB + eq + ' ' + h + ' ' + eq + BB;
      }
      /* Word list paragraph: <p style="mso-list:l0 level2 lfo1"><span style="mso-list:Ignore">1.</span>… */
      var ml = tag === 'P' && /mso-list\s*:\s*l\d+\s+level(\d+)/i.exec(st);
      if (ml) return wordItem(el, ctx, +ml[1]);
      var inner;
      if (el.querySelector(BLOCK_TAGS)) inner = kids(el, ctx); /* formatting can't span blocks */
      else {
        var f = formats(el, ctx);
        inner = kids(el, f.c);
        for (var k = 0; k < f.mk.length; k++) inner = wrap(inner, f.mk[k] === '`' && inner.indexOf('`') >= 0 ? '##' : f.mk[k]);
      }
      if (!BLOCK.test(tag)) return inner;
      if (/\n/.test(inner) && !/\S/.test(inner)) return LB + EMPTY + LB; /* <div><br></div>: an empty line */
      return tag === 'P' ? BB + inner + BB : LB + inner + LB;
    }
    function img(el, ctx) {
      var src = (el.getAttribute('src') || '').trim(), alt = (el.getAttribute('alt') || '').replace(/\s+/g, ' ').trim();
      if (ctx.link) return alt;
      if (!/^https?:/i.test(src)) return ''; /* data: / file: / cid: images can't be linked */
      return '[[ ' + src + ' | ' + (alt || 'image') + ' ]]';
    }
    function pre(el, ctx) {
      var c = el.cloneNode(true);
      Array.prototype.forEach.call(c.querySelectorAll('br'), function (b) { b.parentNode.replaceChild(doc.createTextNode('\n'), b); });
      var t = (c.textContent || '').replace(/\r\n?/g, '\n').replace(/^\n+|\s+$/g, '');
      if (!t) return '';
      if (ctx.cell) return t;
      return BB + '```' + P_NL + protect(t) + P_NL + '```' + BB;
    }
    function link(el, ctx) {
      var text = oneLine(tidy(kids(el, ext(ctx, { link: true }))));
      var href = (el.getAttribute('href') || '').trim(), url;
      if (!href || /^(#|javascript:)/i.test(href)) return text;
      try { url = new URL(href, location.href); } catch (err) { return text; }
      if (/^(file|data|blob):$/.test(url.protocol)) return text;
      var same = url.origin === location.origin;
      var target = same ? url.pathname + url.search + url.hash : (/^[a-z][\w+.-]*:/i.test(href) ? href : url.href);
      if (!text) return el.querySelector('img') ? target : '';
      function norm(u) { try { u = decodeURI(u); } catch (err) { } return u.replace(/^[a-z]+:(\/\/)?/i, '').replace(/\/$/, ''); }
      if (norm(text) === norm(href) || norm(text) === norm(url.href)) return url.href; /* a bare URL links itself */
      if (same && /^(@[\w.-]+|[A-Z]\d+(#\d+)?)$/.test(text)) return text; /* @mention, T123 */
      return '[[ ' + target + ' | ' + text + ' ]]';
    }
    function list(el, ctx) {
      var ordered = tagOf(el) === 'OL', n = parseInt(el.getAttribute('start'), 10), out = [];
      if (isNaN(n)) n = 1;
      var c2 = ext(ctx, { list: true });
      function add(body, first) {
        body.split('\n').forEach(function (l, i) { out.push(i === 0 && first != null ? first + l : (l ? IND + l : l)); });
      }
      for (var ch = el.firstChild; ch; ch = ch.nextSibling) {
        var t = tagOf(ch);
        if (t === 'UL' || t === 'OL') add(tidy(list(ch, c2))); /* nested list written straight in the list (Google Docs) */
        else if (t === 'LI') add(tidy(conv(ch, c2)).replace(/\n\n+/g, '\n'), ordered ? (n++) + '. ' : '- ');
        else { var s = tidy(conv(ch, c2)); if (s) out.push(s); }
      }
      return out.length ? BB + out.join('\n') + BB : '';
    }
    function wordItem(el, ctx, level) {
      var mark = '';
      Array.prototype.forEach.call(el.querySelectorAll('[style]'), function (s) {
        if (!mark && /mso-list\s*:\s*ignore/i.test(s.getAttribute('style'))) mark = (s.textContent || '').replace(/\s+/g, '');
      });
      var num = /^[(\[]?([0-9a-z]{1,5})[.)\]]$/i.exec(mark);
      var body = tidy(kids(el, ext(ctx, { list: true }))).replace(/\n\n+/g, '\n');
      var pad = new Array(level).join(IND);
      return LB + pad + (num ? (/^\d+$/.test(num[1]) ? num[1] : '1') + '. ' : '- ') +
        body.split('\n').join('\n' + pad + IND) + LB;
    }
    function quote(el, ctx) {
      var body = tidy(kids(el, ctx));
      if (!body || ctx.cell) return body;
      return BB + body.split('\n').map(function (l) { return l ? '> ' + l : '>'; }).join('\n') + BB;
    }
    function table(el, ctx) {
      var rows = Array.prototype.slice.call(el.rows);
      /* layout tables (one cell, or holding other tables) are not data */
      if (ctx.cell || !rows.length || (rows.length === 1 && rows[0].cells.length === 1) || el.querySelector('table')) {
        return rows.map(function (r) {
          return Array.prototype.map.call(r.cells, function (td) { return LB + kids(td, ctx) + LB; }).join('');
        }).join('');
      }
      var c2 = ext(ctx, { cell: true }), grid = [], width = 0;
      rows.forEach(function (r) {
        var cells = [];
        Array.prototype.forEach.call(r.cells, function (td) {
          cells.push(tidy(kids(td, c2)).replace(/\s*\n\s*/g, '{newline} '));
          for (var k = 1; k < (td.colSpan || 1); k++) cells.push('');
        });
        width = Math.max(width, cells.length); grid.push(cells);
      });
      var first = rows[0], head = tagOf(first.parentNode) === 'THEAD' ||
        Array.prototype.every.call(first.cells, function (c) { return tagOf(c) === 'TH'; });
      var lines = grid.map(function (cells) {
        while (cells.length < width) cells.push('');
        return '| ' + cells.join(' | ') + ' |';
      });
      if (head && lines.length > 1) lines.splice(1, 0, '| ' + new Array(width + 1).join('----- | ').slice(0, -3) + ' |');
      return BB + lines.join('\n') + BB;
    }
    /* Code copied from an editor (VS Code, a code block …) is pasted as it is. */
    function allMono() {
      var w = doc.createTreeWalker(body, 4 /* NodeFilter.SHOW_TEXT */), n;
      while ((n = w.nextNode())) {
        if (!/\S/.test(n.nodeValue)) continue;
        var mono = false, skip = false;
        for (var el = n.parentNode; el && el !== body; el = el.parentNode) {
          var t = tagOf(el);
          if (SKIP.test(t)) { skip = true; break; }
          if (CODE_TAG.test(t) || MONO.test(css(el, 'font-family'))) mono = true;
        }
        if (!skip && !mono) return false;
      }
      return true;
    }
    if (allMono()) return null;
    var out = tidy(conv(body, {})).replace(//g, '').replace(/\n{3,}/g, '\n\n').replace(/^\n+|\n+$/g, '');
    out = out.replace(//g, '\n').replace(//g, ' ').replace(//g, '\t').replace(//g, '\n');
    return out || null;
  }

  var plainPasteAt = 0;
  window.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey && (e.code === 'KeyV' || (e.key || '').toLowerCase() === 'v')) plainPasteAt = Date.now();
  }, true);
  document.addEventListener('paste', function (e) {
    var ta = e.target;
    if (!ta || ta.tagName !== 'TEXTAREA' || ta.readOnly || ta.disabled || e.defaultPrevented) return;
    if (ta.closest('#_PHE_TBLMOD')) return; /* table-editor cells take plain text */
    if (Date.now() - plainPasteAt < 1000) { plainPasteAt = 0; return; } /* Ctrl+Shift+V */
    var cd = e.clipboardData, html = cd && cd.getData('text/html'); if (!html) return;
    var md; try { md = htmlToRemarkup(html); } catch (err) { return; }
    if (!md) return;
    var plain = cd.getData('text/plain') || '';
    if (md.replace(/\s+/g, ' ').trim() === plain.replace(/\s+/g, ' ').trim()) return; /* nothing gained */
    /* blocks (tables, lists, headings, quotes, code) start and end on their own line */
    var v = ta.value, s = ta.selectionStart, end = ta.selectionEnd;
    var BLK = /^(\||=|- |\d+\. |> ?|```|---)/;
    if (s > 0 && v[s - 1] !== '\n' && BLK.test(md)) md = '\n' + md;
    if (end < v.length && v[end] !== '\n' && BLK.test(md.slice(md.lastIndexOf('\n') + 1))) md += '\n';
    e.preventDefault();
    ta.setRangeText(md, s, end, 'end');
    revealInTextarea(ta, ta.selectionEnd);
  });

  (function () {
    var body = document.getElementById('phabricator-standard-page-body'); if (!body) return;
    var frm = body.querySelector('form'); if (!frm) return; var action = frm.action;
    var evRe = /\/calendar\/event\/edit\/(\d+)/, taskRe = /\/maniphest\/task\/edit\/(\d+)/;
    var cloneBtn = document.getElementById('_PHE_CLONE');
    function handleClone(url) { cloneBtn.addEventListener('click', function () { alert('Clone clicked!'); body.querySelectorAll('button[name="__submit__"]').forEach(function (b) { b.textContent = 'Make Clone'; frm.action = url; }); }); }
    if (evRe.test(action)) { cloneBtn.textContent = 'Clone E' + action.match(evRe)[1]; cloneBtn.style.display = ''; handleClone('/calendar/event/edit/form/3/'); }
    else if (taskRe.test(action)) { cloneBtn.textContent = 'Clone T' + action.match(taskRe)[1]; cloneBtn.style.display = ''; handleClone('/maniphest/task/edit/form/2/'); }
  })();

  (function () {
    var crumb = document.querySelector('.phabricator-last-crumb .phui-crumb-name');
    var taskId = crumb ? crumb.innerText.replace(/\s/g, '') : (window.location.href.match(/[T|E]\d{4}/) || [null])[0];
    document.querySelectorAll('.phui-timeline-extra').forEach(function (extra) {
      var a = extra.querySelector('a'); if (!a) return;
      var href = (taskId || '') + a.getAttribute('href');
      var span = document.createElement('span'); span.className = 'block-id'; span.textContent = href; span.title = 'Copy';
      span.onclick = function (evt) { var h = evt.target.textContent; navigator.clipboard.writeText(h); evt.target.textContent = 'Copied!'; evt.target.classList.add('show-copied'); setTimeout(function () { evt.target.textContent = h; evt.target.classList.remove('show-copied'); }, 1000); };
      extra.appendChild(span);
    });
  })();

  function showLoader(msg) {
    var el = document.createElement('div'); el.className = 'phe-loader';
    var card = document.createElement('div'); card.className = 'phe-loader-card';
    card.innerHTML = '<span class="phe-spinner"></span>';
    card.appendChild(document.createTextNode(msg));
    el.appendChild(card); document.body.appendChild(el); return el;
  }

  /* ════════════════════════════════════════════════════════════
     GUIDED TOUR — step-by-step walkthrough, English / 中文
     A spotlight follows one control at a time while a card explains it.
     Steps that need the editor enter Edit Mode themselves, and the tour
     leaves it again when it ends if it was the one that entered it.
     ════════════════════════════════════════════════════════════ */
  (function () {
    var LANGS = ['en', 'zh'];
    var lang = (function () {
      try { var l = localStorage.getItem('phe.lang'); if (LANGS.indexOf(l) >= 0) return l; } catch (e) { }
      return /^zh/i.test(navigator.language || '') ? 'zh' : 'en';
    })();
    var UI = {
      en: { btn: '？ Guide', btnTip: 'Step-by-step guide to the editor', next: 'Next', back: 'Back', skip: 'Skip', done: 'Done', of: ' / ' },
      zh: { btn: '？ 教學', btnTip: '一步一步認識這個編輯器', next: '下一步', back: '上一步', skip: '略過', done: '完成', of: ' / ' }
    };
    function K(s) { return '<kbd>' + s + '</kbd>'; }
    /* target: element (or function returning one) to spotlight; null = centred card.
       edit: the step needs Edit Mode (skipped where the page has no editor). */
    function MG_PIC(l) {
      var z = l === 'zh', A = z ? ['原稿', '你', '別人', '存檔結果 ✓'] : ['Original', 'You', 'Someone else', 'Saved ✓'];
      var o = z ? '負責人：Alice' : 'Owner: Alice', o2 = z ? '負責人：Bob' : 'Owner: Bob', d = z ? '日期：05-01' : 'Date: 05-01', d2 = z ? '日期：05-08' : 'Date: 05-08';
      return '<div class="phe-tour-mg">' +
        '<div><b>' + A[0] + '</b><i>' + o + '</i><i>' + d + '</i></div>' +
        '<div><b>' + A[1] + '</b><i>' + o + '</i><i class="cur">' + d2 + '</i></div>' +
        '<div><b>' + A[2] + '</b><i class="inc">' + o2 + '</i><i>' + d + '</i></div>' +
        '<div class="ok"><b>' + A[3] + '</b><i class="inc">' + o2 + '</i><i class="cur">' + d2 + '</i></div></div>';
    }
    var STEPS = [
      { target: null, t: { en: 'Welcome to Phab Editor', zh: '歡迎使用 Phab Editor' },
        b: { en: 'A quick tour of everything the editor adds to Phabricator. Use ' + K('→') + ' / ' + K('←') + ' to move, ' + K('Esc') + ' to leave. You can switch language here at any time.',
             zh: '帶你快速認識這個編輯器為 Phabricator 加上的功能。用 ' + K('→') + ' / ' + K('←') + ' 切換步驟，' + K('Esc') + ' 離開。右上角可以隨時切換語言。' } },
      { target: '#_PHE_EDIT', t: { en: 'Edit Mode', zh: '編輯模式' },
        b: { en: 'Opens a full-screen editor with a live preview. Click it again (← Back) to return to the page.',
             zh: '開啟全螢幕編輯器，旁邊有即時預覽。再按一次（← Back）就回到原本的頁面。' } },
      { target: '#_PHE_VIEW', t: { en: 'Edit / Both / View', zh: '編輯 / 雙欄 / 預覽' },
        b: { en: 'Show only the editor, both side by side, or only the preview. Shortcuts: ' + K('Ctrl') + K('Alt') + K('E') + ' / ' + K('B') + ' / ' + K('V') + '. Your place is kept when switching.',
             zh: '只看編輯器、左右對照，或只看預覽。快捷鍵 ' + K('Ctrl') + K('Alt') + K('E') + ' / ' + K('B') + ' / ' + K('V') + '。切換時會停在同一個位置。' } },
      { target: '#_PHE_SYNTAX', t: { en: 'Syntax highlight', zh: '語法高亮' },
        b: { en: 'Colours headings, bold, lists, links and other Remarkup syntax inside the editor. Click to turn it on or off.',
             zh: '在編輯器裡把標題、粗體、清單、連結等 Remarkup 語法標上顏色。點一下可開關。' } },
      { target: '#_PHE_FINDBTN', t: { en: 'Find & Replace', zh: '尋找與取代' },
        b: { en: 'Search the text (match case, whole word) and replace one or all matches. ' + K('Enter') + ' in the search box finds the next one.',
             zh: '搜尋內文（可區分大小寫、全字比對），並取代一個或全部。在搜尋框按 ' + K('Enter') + ' 找下一個。' } },
      { target: '#_PHE_PVSEL', t: { en: 'Locate', zh: 'Locate 對應定位' },
        b: { en: 'Select text in the editor <b>or</b> in the preview and the same text is highlighted on the other side — even when the selection crosses formatting such as bold or links. Click to turn it off.',
             zh: '在編輯器<b>或</b>預覽裡選取文字，另一邊會標示出相同的內容；就算選取範圍跨過粗體、連結等格式也找得到。點一下可以關閉。' } },
      { target: function () { return document.querySelector('#_PHE_TB .phe-sw'); }, t: { en: 'Auto Update', zh: '自動更新預覽' },
        b: { en: 'Re-renders the preview as you type. Turn it off for very long documents and use the ↻ Update button instead.',
             zh: '打字時自動重新產生預覽。文件很長時可以關掉，改用 ↻ Update 按鈕手動更新。' } },
      { target: function () { return document.querySelector('#_PHE_TB .phe-badge.ok'); }, t: { en: 'AutoMerge', zh: '自動合併' },
        b: { en: 'If someone else saved while you were editing, Save merges both versions. Real conflicts open a screen where you pick yours, theirs or both.',
             zh: '如果你編輯時別人也存檔了，按 Save 會自動合併兩邊的修改。真的衝突時會出現一個畫面，讓你選自己的、對方的或兩者都要。' } },
      { target: null, t: { en: 'How AutoMerge works', zh: '自動合併怎麼運作' },
        b: { en: 'When you press Save, the plugin fetches the latest text from the server and compares three versions: the one you started from, yours, and the server\'s. Changes to <b>different</b> lines are combined automatically:' + MG_PIC('en'),
             zh: '按下 Save 時，外掛會先抓伺服器上最新的內容，比較三個版本：你開始編輯時的原稿、你的版本、伺服器上的版本。改到<b>不同</b>行的修改會自動合在一起：' + MG_PIC('zh') } },
      { demo: 'fresh', target: function () { return document.querySelector('#_PHE_CX .cx-block'); }, t: { en: 'When edits collide (example)', zh: '修改撞在一起時（示範）' },
        b: { en: 'If you both changed the <b>same</b> lines, Save opens this screen instead. This is a made-up example — nothing here is saved. <span style="color:var(--phe-cur)">Green</span> is your version (Current), <span style="color:var(--phe-inc)">purple</span> is what is on the server now (Incoming).',
             zh: '如果兩人改到<b>同一行</b>，按 Save 會改為開啟這個畫面。這是假的示範內容，不會存檔。<span style="color:var(--phe-cur)">綠色</span>是你的版本（Current），<span style="color:var(--phe-inc)">紫色</span>是伺服器上目前的版本（Incoming）。' } },
      { demo: 'picked', target: function () { return document.querySelector('#_PHE_CX .cx-block'); }, t: { en: 'Pick a version', zh: '選擇要留哪個版本' },
        b: { en: '<b>✔ Current</b> keeps yours, <b>✔ Incoming</b> keeps the server\'s, <b>Both</b> keeps the two one after the other. The result is shown under ✓ Selected — here Both was picked as an example. You can change your mind until you save.',
             zh: '<b>✔ Current</b> 保留你的，<b>✔ Incoming</b> 保留伺服器的，<b>Both</b> 兩個都留（一前一後）。結果會顯示在 ✓ Selected 底下，這裡示範選了 Both。存檔前都可以改選。' } },
      { demo: 'picked', target: function () { return document.querySelector('#_PHE_CX .cx-actions'); }, t: { en: 'Resolve all, then save', zh: '一次全選，然後存檔' },
        b: { en: '<b>All Current</b> / <b>All Incoming</b> / <b>All Both</b> settle every conflict at once. <b>💾 Save</b> unlocks when no conflict is left unresolved; <b>Cancel</b> goes back to the editor with nothing saved and your text untouched.',
             zh: '<b>All Current</b> / <b>All Incoming</b> / <b>All Both</b> 一次處理所有衝突。全部都選好後 <b>💾 Save</b> 才能按；<b>Cancel</b> 會回到編輯器，不存檔，你的內容也不會變。' } },
      { target: '#_PHE_SAVE', t: { en: 'Save', zh: '儲存' },
        b: { en: 'Enabled once you have changed something. While typing in the editor, ' + K('Ctrl') + K('S') + ' saves too. ✕ Cancel discards your changes.',
             zh: '有修改後才能按。在編輯器裡打字時也可以按 ' + K('Ctrl') + K('S') + ' 儲存。✕ Cancel 會放棄所有修改。' } },
      { edit: true, target: function () { return $.remarkEl; }, t: { en: 'The editor', zh: '編輯區' },
        b: { en: K('Ctrl') + K('B') + ' bold, ' + K('Ctrl') + K('I') + ' italic, ' + K('Tab') + ' / ' + K('Shift') + K('Tab') + ' indent, ' + K('Enter') + ' continues lists, and brackets / quotes close themselves.',
             zh: K('Ctrl') + K('B') + ' 粗體、' + K('Ctrl') + K('I') + ' 斜體、' + K('Tab') + ' / ' + K('Shift') + K('Tab') + ' 縮排、' + K('Enter') + ' 自動延續清單，括號和引號會自動補上另一半。' } },
      { edit: true, target: function () { return $.remarkEl; }, t: { en: 'Undo & redo', zh: '復原與重做' },
        b: { en: K('Ctrl') + K('Z') + ' undoes any change — typing, shortcuts, toolbar buttons, table edits, replace. ' + K('Ctrl') + K('Y') + ' or ' + K('Ctrl') + K('Shift') + K('Z') + ' redoes.',
             zh: K('Ctrl') + K('Z') + ' 可以復原任何修改：打字、快捷鍵、工具列按鈕、表格編輯、取代都可以。' + K('Ctrl') + K('Y') + ' 或 ' + K('Ctrl') + K('Shift') + K('Z') + ' 重做。' } },
      { edit: true, target: function () { return $.remarkEl; }, t: { en: 'Selection helpers', zh: '選取文字的小工具' },
        b: { en: 'Select text to get a !! button that toggles highlight. Select any part of a table row — even one cell — to get a Table Editor button for the rows you touched. Pasting a table from Excel or a web page turns it into Remarkup.',
             zh: '選取文字會出現 !! 按鈕，可加上或移除螢光標示。選取表格的任何一部分（就算只有一格），會出現 Table Editor 按鈕，只編輯選到的那幾列。從 Excel 或網頁貼上表格會自動轉成 Remarkup。' } },
      { edit: true, target: '#_PHE_DIV', t: { en: 'Resize the panes', zh: '調整左右寬度' },
        b: { en: 'Drag the divider to change the width of the editor and the preview. Your place in the text is kept.',
             zh: '拖曳中間的分隔線可以調整編輯器和預覽的寬度，閱讀位置會保持不動。' } },
      { edit: true, target: function () { return $.previewEl; }, t: { en: 'Live preview', zh: '即時預覽' },
        b: { en: 'Scrolls together with the editor, lined up heading by heading, so images and tables don\'t throw it off. Checkboxes written as <code>{icon square-o}</code> / <code>{icon check-square-o}</code> can be ticked right here with a click.',
             zh: '跟著編輯器一起捲動，以標題為基準對齊，就算有圖片或表格也不會跑掉。用 <code>{icon square-o}</code> / <code>{icon check-square-o}</code> 寫的核取方塊，可以直接在這裡點一下勾選或取消。' } },
      { edit: true, target: function () { return $.previewEl; }, t: { en: 'Matching highlight', zh: '對應標示' },
        b: { en: 'Try it: select a few words on either side. The matching text lights up on the other side and scrolls into view if needed. Formatting symbols are ignored, so selecting rendered bold text finds its **source**, and a selection that stops halfway through a word still works.',
             zh: '試試看：在任一邊選取幾個字，另一邊的對應文字會亮起來，必要時自動捲過去。比對時會忽略格式符號，所以在預覽選粗體字也能找到原始碼的 **…**，選到一半的字也沒關係。' } },
      { target: '#_PHE_MM', t: { en: 'Minimap', zh: '小地圖' },
        b: { en: 'One bar per main heading — click to jump there, right-click to mark it in red. Hover a bar and a panel peeks in at the screen edge: move right onto it to see that section\'s sub-headings and jump to any of them.',
             zh: '每條橫線是一個大標題，點一下跳過去，按右鍵可以標成紅色做記號。滑鼠移到橫線上，螢幕右邊會露出一個面板，往右移過去就會展開，列出這一段的小標題，點一下就能跳過去。' } },
      { target: '#_PHE_THEME', t: { en: 'Day / night', zh: '日間 / 夜間' },
        b: { en: 'Slide to switch between light and dark — the editor, the preview and, outside Edit Mode, the page itself. Your choice is remembered; right-click to follow the page\'s own theme again.',
             zh: '滑動切換淺色 / 深色：編輯器、預覽，以及非編輯模式下的整個頁面都會一起切換。會記住你的選擇；按右鍵可改回跟隨頁面本身的主題。' } },
      { target: '#_PHE_TOUR_BTN', t: { en: 'That\'s it!', zh: '介紹完畢！' },
        b: { en: 'Open this guide again any time from here.', zh: '之後隨時可以從這裡再打開這份教學。' } }
    ];

    var ov = null, hole = null, card = null, steps = [], idx = 0, enteredEdit = false, demoEl = null, demoKey = '';

    /* The AutoMerge example: a fake conflict screen built from a made-up
       document with the real merge code; nothing in it can be saved. */
    var MG_DOC = {
      en: { base: ['= Release plan =', 'Owner: Alice', 'Date: 2026-05-01', '- build', '- test', '- ship'],
            mine: { 2: 'Date: 2026-05-08', 4: '- test on staging' }, theirs: { 0: '= Release plan (v2) =', 2: 'Date: 2026-05-15', 4: '- test (QA team)' }, label: 'Example' },
      zh: { base: ['= 發佈計畫 =', '負責人：Alice', '日期：2026-05-01', '- 建置', '- 測試', '- 上線'],
            mine: { 2: '日期：2026-05-08', 4: '- 在測試站測試' }, theirs: { 0: '= 發佈計畫（v2）=', 2: '日期：2026-05-15', 4: '- 測試（QA 組）' }, label: '示範' }
    };
    function mgText(d, ch) { return d.base.map(function (l, i) { return ch && ch[i] != null ? ch[i] : l; }).join('\n') + '\n'; }
    function demoOff() { if (demoEl && demoEl.parentNode) demoEl.parentNode.removeChild(demoEl); demoEl = null; demoKey = ''; }
    function syncDemo(st) {
      if (!st.demo) { demoOff(); return; }
      var key = st.demo + '|' + lang;
      if (key === demoKey && demoEl && demoEl.isConnected) return;
      demoOff();
      var d = MG_DOC[lang], segs = threeWayMerge(mgText(d), mgText(d, d.mine), mgText(d, d.theirs));
      demoEl = showConflictUI(segs, 0, function () { }, function () { }, d.label);
      demoEl.classList.add('phe-demo'); demoKey = key;
      if (st.demo === 'picked') { var b = demoEl.querySelector('.cx-block ._CB'); if (b) b.click(); }
    }
    var tourBtn = document.getElementById('_PHE_TOUR_BTN');
    function label() { tourBtn.textContent = UI[lang].btn; tourBtn.title = UI[lang].btnTip; }
    label();

    function resolve(s) {
      var el = typeof s.target === 'function' ? s.target() : (s.target ? document.querySelector(s.target) : null);
      if (!el) return null;
      var r = el.getBoundingClientRect();
      var vis = r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden' &&
        r.right > 0 && r.bottom > 0 && r.left < window.innerWidth && r.top < window.innerHeight;
      return vis ? r : null;
    }
    function editorAvailable() { return $.active || document.getElementsByClassName('remarkup-assist-bar').length > 0; }
    function ensureEdit(on) {
      var b = document.getElementById('_PHE_EDIT');
      if (on && !$.active && editorAvailable()) { b.click(); enteredEdit = true; }
    }

    function build() {
      ov = document.createElement('div'); ov.id = '_PHE_TOUR';
      hole = document.createElement('div'); hole.className = 'phe-tour-hole';
      card = document.createElement('div'); card.className = 'phe-tour-card';
      card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true');
      ov.appendChild(hole); ov.appendChild(card);
      document.body.appendChild(ov);
      card.addEventListener('click', function (e) {
        var a = e.target.closest('[data-act]'); if (!a) return;
        var act = a.getAttribute('data-act');
        if (act === 'next') go(idx + 1);
        else if (act === 'back') go(idx - 1);
        else if (act === 'skip' || act === 'done') close();
        else if (act === 'lang') {
          lang = a.getAttribute('data-lang');
          try { localStorage.setItem('phe.lang', lang); } catch (err) { }
          label(); render();
        }
      });
      /* clicks on the dimmed page do nothing while the tour is open */
      ov.addEventListener('mousedown', function (e) { if (!card.contains(e.target)) e.preventDefault(); });
    }

    function render() {
      var s = steps[idx], L = UI[lang], last = idx === steps.length - 1;
      syncDemo(s);
      card.innerHTML =
        '<div class="phe-tour-top"><span class="phe-tour-count">' + (idx + 1) + L.of + steps.length + '</span>' +
        '<span class="phe-seg phe-tour-lang">' +
        '<button class="ph-btn sm' + (lang === 'en' ? ' on' : '') + '" data-act="lang" data-lang="en">EN</button>' +
        '<button class="ph-btn sm' + (lang === 'zh' ? ' on' : '') + '" data-act="lang" data-lang="zh">中文</button></span></div>' +
        '<div class="phe-tour-title">' + s.t[lang] + '</div>' +
        '<div class="phe-tour-body">' + s.b[lang] + '</div>' +
        '<div class="phe-tour-dots">' + steps.map(function (x, i) { return '<i' + (i === idx ? ' class="on"' : '') + '></i>'; }).join('') + '</div>' +
        '<div class="phe-tour-actions">' +
        (last ? '' : '<button class="phe-tour-skip" data-act="skip">' + L.skip + '</button>') +
        '<span class="sp"></span>' +
        (idx > 0 ? '<button class="ph-btn" data-act="back">' + L.back + '</button>' : '') +
        '<button class="ph-btn primary" data-act="' + (last ? 'done' : 'next') + '">' + (last ? L.done : L.next) + '</button></div>';
      place();
      var primary = card.querySelector('.ph-btn.primary'); if (primary) primary.focus({ preventScroll: true });
    }

    /* Spotlight the target and put the card beside it, inside the viewport. */
    function place() {
      if (!ov) return;
      var r = resolve(steps[idx]), pad = 6, vw = window.innerWidth, vh = window.innerHeight;
      if (r) {
        var x = Math.max(4, r.left - pad), y = Math.max(4, r.top - pad);
        var w = Math.min(vw - 4, r.right + pad) - x, h = Math.min(vh - 4, r.bottom + pad) - y;
        hole.style.cssText = 'left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;height:' + h + 'px;';
        hole.classList.remove('none');
      } else {
        hole.style.cssText = 'left:50%;top:50%;width:0;height:0;';
        hole.classList.add('none');
      }
      var cw = card.offsetWidth, ch = card.offsetHeight, m = 12, cx, cy;
      if (!r) { cx = (vw - cw) / 2; cy = (vh - ch) / 2; }
      else {
        var big = r.width > vw * 0.4 || r.height > vh * 0.5;
        if (big) {                          /* large area: card inside it, near the top */
          cx = r.left + (r.width - cw) / 2; cy = Math.max(r.top + 40, 60);
        } else if (r.bottom + m + ch <= vh - 8) {  /* below */
          cx = r.left + r.width / 2 - cw / 2; cy = r.bottom + m + pad;
        } else if (r.top - m - ch >= 8) {   /* above */
          cx = r.left + r.width / 2 - cw / 2; cy = r.top - m - pad - ch;
        } else {                            /* beside */
          cy = r.top + r.height / 2 - ch / 2;
          cx = r.left - m - pad - cw >= 8 ? r.left - m - pad - cw : r.right + m + pad;
        }
      }
      card.style.left = Math.round(Math.max(8, Math.min(vw - cw - 8, cx))) + 'px';
      card.style.top = Math.round(Math.max(8, Math.min(vh - ch - 8, cy))) + 'px';
    }

    function go(i) {
      if (i < 0 || i >= steps.length) return;
      idx = i;
      if (steps[idx].edit) ensureEdit(true);
      render();
      /* layout may still be settling after entering Edit Mode */
      requestAnimationFrame(function () { requestAnimationFrame(place); });
      setTimeout(place, 250);
    }

    function onKey(e) {
      if (!ov) return;
      var k = e.key;
      if (k === 'Escape') close();
      else if (k === 'ArrowRight' || (k === 'Enter' && !e.target.closest('[data-act="back"],[data-act="lang"],[data-act="skip"]'))) {
        if (idx === steps.length - 1) close(); else go(idx + 1);
      }
      else if (k === 'ArrowLeft') go(idx - 1);
      else if (k === 'Tab') { /* keep focus inside the card */
        var f = card.querySelectorAll('button'); if (!f.length) return;
        var a = Array.prototype.indexOf.call(f, document.activeElement);
        var n = e.shiftKey ? (a <= 0 ? f.length - 1 : a - 1) : (a + 1) % f.length;
        f[n].focus();
      }
      else return;
      e.preventDefault(); e.stopPropagation();
    }

    function open() {
      if (ov) return;
      enteredEdit = false;
      var withEdit = editorAvailable();
      steps = STEPS.filter(function (s) { return !s.edit || withEdit; });
      build();
      window.addEventListener('keydown', onKey, true);
      window.addEventListener('resize', place);
      go(0);
    }
    function close() {
      if (!ov) return;
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('resize', place);
      ov.parentNode.removeChild(ov); ov = hole = card = null;
      demoOff();
      if (enteredEdit && $.active) document.getElementById('_PHE_EDIT').click();
      enteredEdit = false;
      tourBtn.focus({ preventScroll: true });
    }
    tourBtn.addEventListener('click', open);
  })();

  $.mergeBase = getTA() ? getTA().value : '';
  attachAutoMerge();
  startMinimap();

  /* Auto-enter edit mode on any edit page, or when an inline comment editor dialog is open */
  if (/\/edit\//.test(PAGE) ||
    document.querySelector('.jx-client-dialog .remarkup-assist-bar')) {
    document.getElementById('_PHE_EDIT').click();
  }

})();