/* WiNDS Notes — GitHub Pages-friendly handwriting web app.
   Writing works completely offline. Optional Google Drive backup uses Google Identity Services. */
(() => {
  'use strict';
  let W = 840, H = 1188;
  let RENDER_SCALE = 2;
  const EXPORT_SCALE = 2;
  const ORIENTATIONS = Object.freeze({portrait:{width:840,height:1188},landscape:{width:1188,height:840}});
  const pageDimensions = p => p?.background?.type==='pdf'&&Number.isFinite(p.background.width)&&Number.isFinite(p.background.height)&&p.background.width>0&&p.background.height>0&&p.background.width<=2376&&p.background.height<=2376?{width:p.background.width/2,height:p.background.height/2}:ORIENTATIONS[p?.orientation==='landscape'?'landscape':'portrait'];
  let pageTurn=0;
  function viewDimensions(p){
    const {width,height}=pageDimensions(p);
    return (p?.background?.turn||0)%180?{width:height,height:width}:{width,height};
  }
  function viewContext(canvas,p){
    const ctx=canvas.getContext('2d'),d=viewDimensions(p),base=pageDimensions(p);
    ctx.setTransform(canvas.width/d.width,0,0,canvas.height/d.height,0,0);
    switch(p.background?.turn){
      case 90:ctx.transform(0,1,-1,0,base.height,0);break;
      case 180:ctx.transform(-1,0,0,-1,base.width,base.height);break;
      case 270:ctx.transform(0,-1,1,0,0,base.width);break;
    }
    return ctx;
  }
  const displayedPageScale=rect=>(pageTurn%180?rect.height:rect.width)/W;
  function syncPageGeometry(){
    const active=page(),{width,height}=pageDimensions(active);W=width;H=height;pageTurn=active?.background?.turn||0;
    const shell=$('pageShell');shell.style.aspectRatio=`${W}/${H}`;
    shell.toggleAttribute('data-turned',Boolean(pageTurn));shell.style.setProperty('--page-turn',`${pageTurn}deg`);
    for(const id of ['pageCanvas','inkCanvas','liveCanvas']){
      if(id==='liveCanvas'&&window.WINDS_REALTIME_ENABLED!==true)continue;
      const c=$(id);if(c.width!==W*RENDER_SCALE)c.width=W*RENDER_SCALE;
      if(c.height!==H*RENDER_SCALE)c.height=H*RENDER_SCALE;
    }
  }
  // Keep expensive storage and page composition out of rapid pen-up/pen-down cycles.
  const SAVE_IDLE_MS = 2500, INK_COMPOSE_IDLE_MS = 2400, PALM_GUARD_MS = 2400;
  const CLOUD_IDLE_MS = 2500;
  const $ = id => document.getElementById(id);
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);
  const clone = value => JSON.parse(JSON.stringify(value));
  const workspaceActor = 'tab-'+uid();
  const safe = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const COVER_COLORS = ['purple','blue','peach','green','lilac','yellow'];
  const COLORS = ['#2b2d4c','#6457ed','#e96576','#e7a43a','#39a68c','#4777c8','#9a62b4'];
  const MORE_COLORS = ['#e2e8f0','#f1f5f9','#ddd6fe','#e9d5ff','#f5d0fe','#fbcfe8','#fecdd3','#fecaca','#fed7aa','#fde68a','#fef08a','#fef9c3','#d9f99d','#bef264','#bbf7d0','#a7f3d0','#99f6e4','#a5f3fc','#bae6fd','#bfdbfe','#c7d2fe','#fce7f3','#fae8ff','#ede9fe','#e0e7ff','#dbeafe','#ccfbf1','#dcfce7'];
  const CREATIVE = window.WindsCreative;
  const EMOJI_STICKERS = [
    ['😊','Smile'],['😍','Love'],['😂','Laugh'],['🥳','Celebrate'],['😎','Cool'],['🤩','Excited'],['🤔','Thinking'],['🥹','Grateful'],['😴','Sleep'],['😇','Angel'],
    ['👍','Thumbs up'],['👏','Clap'],['🙌','Hooray'],['🙏','Thanks'],['💪','Strong'],['✍️','Writing'],['🤝','Together'],['❤️','Heart'],['💜','Purple heart'],['💙','Blue heart'],
    ['⭐','Star'],['✨','Sparkles'],['🔥','Fire'],['💡','Idea'],['🎯','Target'],['✅','Check'],['❌','Cross'],['⚠️','Warning'],['📌','Pin'],['📍','Location'],
    ['📚','Books'],['📖','Reading'],['📝','Notes'],['🎓','Graduate'],['🔬','Science'],['🧪','Chemistry'],['💻','Computer'],['📈','Chart'],['📊','Statistics'],['🚀','Rocket'],
    ['🌻','Flower'],['🌈','Rainbow'],['☀️','Sun'],['🌙','Moon'],['☁️','Cloud'],['🌍','Earth'],['🍀','Clover'],['🌸','Bloom'],['🎨','Art'],['🎵','Music']
  ];
  // Education add-on: regular editable stickers, available offline.
  const EDUCATION_STICKERS = [
    ['🏫','School','classroom campus university'],['🎒','Backpack','school bag supplies'],
    ['🧑‍🏫','Teacher','professor tutor lesson classroom'],['🧑‍🎓','Student','graduate learner university'],
    ['📕','Red textbook','book reading study'],['📗','Green textbook','book reading study'],
    ['📘','Blue textbook','book reading study'],['📙','Orange textbook','book reading study'],
    ['📓','Notebook','journal homework study'],['📔','Study journal','notebook diary reading'],
    ['📒','Lesson planner','timetable schedule notebook'],['📃','Worksheet','assignment paper homework'],
    ['📄','Assignment','document essay paper'],['📑','Revision tabs','bookmark exam notes'],
    ['🔖','Bookmark','reading revision study'],['📋','Study checklist','clipboard task homework'],
    ['🗂️','Subject folders','organize files index'],['🗃️','Flashcards','revision memory study cards'],
    ['📎','Paperclip','stationery organize'],['🖇️','Linked paperclips','stationery connection'],
    ['✏️','Pencil','writing sketch stationery'],['🖊️','Ballpoint pen','writing ink stationery'],
    ['🖋️','Fountain pen','writing calligraphy ink'],['🖌️','Paintbrush','art painting design'],
    ['🖍️','Crayon','art coloring drawing'],['📐','Set square','geometry triangle maths math'],
    ['📏','Ruler','measurement length geometry maths math'],['✂️','Scissors','craft art cut'],
    ['🧮','Abacus','calculation arithmetic maths math'],['🔢','Numbers','counting arithmetic maths math'],
    ['➕','Addition','plus arithmetic maths math'],['➖','Subtraction','minus arithmetic maths math'],
    ['✖️','Multiplication','times arithmetic maths math'],['➗','Division','divide arithmetic maths math'],
    ['🟰','Equals','equation algebra maths math'],['♾️','Infinity','calculus algebra maths math'],
    ['⚛️','Atom','physics science atomic'],['🧬','DNA','biology genetics science'],
    ['🔭','Telescope','astronomy space science'],['🧫','Petri dish','biology bacteria laboratory science'],
    ['⚗️','Chemistry flask','experiment laboratory science'],['🧲','Magnet','physics magnetism science'],
    ['🔋','Battery','physics electricity energy circuit science'],['⚙️','Gear','engineering mechanics technology'],
    ['🌡️','Thermometer','temperature physics chemistry science'],['🌋','Volcano','geology geography earth science'],
    ['🧭','Compass','geography navigation direction'],['🗺️','World map','geography countries atlas'],
    ['🗣️','Speaking practice','language speech presentation debate'],['🏅','Achievement medal','award success exam reward']
  ];
  const ALL_STICKERS=[...EMOJI_STICKERS,...EDUCATION_STICKERS];
  const SVG_STICKERS=window.WindsSvgStickers;
  const ILLUSTRATED_STICKERS=(SVG_STICKERS?.catalog||[]).map(({id,name,keywords,emoji,subject})=>[emoji,name,keywords,id,subject]);
  const STICKER_SUBJECTS=[['science','Science'],['art','Art'],['engineering','Engineering']];
  const STICKER_COLLECTIONS=[
    ['all','All',[...ILLUSTRATED_STICKERS,...ALL_STICKERS]],
    ['svg','Illustrated',ILLUSTRATED_STICKERS],
    ['everyday','Everyday',EMOJI_STICKERS],
    ['education','Education',EDUCATION_STICKERS],
    ...STICKER_SUBJECTS.map(([id,label])=>[id,label,ILLUSTRATED_STICKERS.filter(sticker=>sticker[4]===id)])
  ].filter(([, , stickers])=>stickers.length>0);
  let stickerCollection='all';
  const ICONS = {
    plus:'<path d="M12 5v14M5 12h14"/>',
    back:'<path d="M19 12H5m7-7-7 7 7 7"/>',
    download:'<path d="M12 3v12m-4-4 4 4 4-4M4 17v4h16v-4"/>',
    upload:'<path d="M12 16V4m-4 4 4-4 4 4M4 17v4h16v-4"/>',
    search:'<circle cx="10.8" cy="10.8" r="7"/><path d="m16 16 5 5"/>',
    pen:'<path d="m13 6 5 5M4 20l5-.9L20 7a2.1 2.1 0 0 0-3-3L5 16z"/>',
    highlighter:'<path d="m3 17 4 4 4-4-4-4zM7 13 17.4 2.6l4 4L11 17M2 22h13"/>',
    eyedropper:'<path d="m12 7-7.4 7.4a2 2 0 0 0-.6 1.4V20h4.2a2 2 0 0 0 1.4-.6L17 12M10 5l9 9M14 9l4.5-4.5a2.12 2.12 0 0 1 3 3L17 12M4 20l-2 2"/>',
    eraser:'<path d="m4 12 8.2-8.2a2 2 0 0 1 2.8 0L21 9.7a2 2 0 0 1 0 2.8L13.5 20h-5L4 15a2 2 0 0 1 0-3Z"/><path d="m8 8 8.5 8.5M13.5 20H22"/>',
    pan:'<path d="M8 12V5a2 2 0 0 1 4 0v6-8a2 2 0 0 1 4 0v8-5a2 2 0 0 1 4 0v10c0 4-3 6-7 6-3 0-5-2-7-5l-3-4a2 2 0 0 1 3-2l2 2z"/>',
    area:'<rect x="3" y="3" width="18" height="18" rx="2" stroke-dasharray="3 3"/><path d="M8 12h8m-4-4v8"/>',
    select:'<path d="M4 8V4h4m8 0h4v4m0 8v4h-4M8 20H4v-4"/><path d="m8 7 9 6-4.3.8-2.2 3.6Z" fill="currentColor" stroke-width="1"/>',
    copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 5V4H6a2 2 0 0 0-2 2v10h1"/>',
    cut:'<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="m8.2 8.2 12.3 12.3M8.2 15.8 20.5 3.5"/>',
    clipboard:'<path d="M8 5H5v16h14V5h-3M9 3h6l1 4H8zM8 12h8m-8 4h5"/>',
    cloud:'<path d="M7 18a4 4 0 1 1 .3-8A5 5 0 0 1 17 9.5 4.3 4.3 0 0 1 17 18Z"/>',
    moon:'<path d="M20.5 14.6A8.5 8.5 0 0 1 9.4 3.5a8.5 8.5 0 1 0 11.1 11.1Z"/>',
    keyboard:'<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h1m2 0h1m2 0h1m2 0h1m2 0h1M7 14h10"/>',
    smile:'<circle cx="12" cy="12" r="9"/><path d="M8 13a4 4 0 0 0 8 0M9 9h.01M15 9h.01"/>',
    text:'<path d="M4 5h16M12 5v15M7 20h10M4 5v3M20 5v3"/>',
    rectangle:'<rect x="4" y="5" width="16" height="14" rx="1"/>',
    square:'<rect x="5" y="5" width="14" height="14" rx="1"/>',
    ellipse:'<ellipse cx="12" cy="12" rx="9" ry="7"/>',
    circle:'<circle cx="12" cy="12" r="8"/>',
    line:'<path d="M4 20 20 4"/>',
    arrow:'<path d="M4 20 20 4M11 4h9v9"/>',
    triangle:'<path d="M12 3 2 21h20z"/>',
    diamond:'<path d="m12 2 10 10-10 10L2 12z"/>',
    star:'<path d="m12 2 3 7 7.5.5-5.7 5 1.8 7.5L12 18l-6.6 4 1.8-7.5-5.7-5L9 9z"/>',
    image:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9" r="1.5"/><path d="m21 16-5-5L5 20"/>',
    graph:'<path d="M4 4v16h16M7 15c2 0 3-7 6-7s3 6 7 6"/>',
    vector:'<path d="M5 18c4-11 11-1 14-12"/><rect x="3" y="16" width="4" height="4" rx=".5"/><rect x="17" y="4" width="4" height="4" rx=".5"/>',
    pages:'<path d="M8 5h11a2 2 0 0 1 2 2v12H8zM5 2h10M3 5v15"/>',
    undo:'<path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-2"/>',
    redo:'<path d="m15 14 5-5-5-5m5 5H10a6 6 0 0 0 0 12h2"/>',
    more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
    paper:'<path d="M6 2h9l4 4v16H6zM14 2v5h5M9 12h7M9 16h7"/>',
    orientation:'<rect x="3" y="6" width="18" height="12" rx="1.5"/><path d="M9 3h6M9 21h6"/>',
    pencil:'<path d="M15.5 5.5 18.5 8.5M4 20l5-1 11-11a2.12 2.12 0 0 0-3-3L6 16z"/>',
    artist:'<path d="M12 19 4 21l2-8L17 2l5 5-10 12zM14 5l5 5M4 21l5-3"/>',
    zoomIn:'<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5M7.5 10.5h6m-3-3v6"/>',
    zoomOut:'<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5M7.5 10.5h6"/>',
    chevronLeft:'<path d="m14 18-6-6 6-6"/>',
    chevronRight:'<path d="m10 18 6-6-6-6"/>',
    x:'<path d="M18 6 6 18M6 6l12 12"/>',
    trash:'<path d="M4 7h16M10 11v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3"/>'
  };
  const icon = (key, size=20) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[key] || CREATIVE.shapeIcon(key) || ICONS.plus}</svg>`;
  const state = {notebooks:[],activeId:null,pageIndex:0,tool:'pen',color:COLORS[0],size:7,pendingInteractions:0,eraserSize:28,eraserInkOnly:false,zoom:1,penOnly:true,textStyle:null,artistGrade:'HB',artistGroup:'graphite',artistFlow:1,shapeFillEnabled:false,shapeFillColor:'#b9adff',shapeFillOpacity:1,shapeOutlineColor:'#2b2d4c',shapeOutlineSize:7,shapeOutlineStyle:'solid',selected:-1,draft:null,drag:null,pointers:new Map(),pinch:null,sidebarOpen:false,saveTimer:null,toastTimer:null,editingText:null,lastPenAt:0,stylusSeen:false,stylusPreferenceChanged:false};
  let eraserPreview=null,eraserPrepareTimer=0;
  const history = new Map();
  const imageCache = new Map(),pdfBackgroundCache=new Map();
  let pdfRepaintTimer=0,preparedExport=null,preparedExportTimer=0;
  let imageCropSession = null;
  let database = null, persistence = 'indexeddb', saving = false;
  let workspaceId='guest';
  let tombstones={};
  const workspaceDatabaseName=()=>workspaceId==='guest'?'winds-notes-v2':`winds-notes-account-${workspaceId}`;
  const workspaceLocalStorageKey=()=>workspaceId==='guest'?'winds-notes-data-v2':`winds-notes-data-${workspaceId}`;
  let dirtyAll = false, saveVersion = 0, lastInkAt = 0, thumbnailsDirty = true, thumbnailTimer = 0, inkRAF = 0, drawnIndex = 0;
  let inkComposeTimer = 0, bufferedPenInk = false, bufferedPenItems = [];
  let shapeSnapTimer=0,shapeSuggestion=null,shapePopupFrame=0;
  const shapeSnapQueue=[];
  let cloudRenderTimer = 0;
  let livePreviewItems=[],livePreviewRAF=0;
  function clearLiveLayer(){
    livePreviewItems=[];if(livePreviewRAF){cancelAnimationFrame(livePreviewRAF);livePreviewRAF=0;}
    const canvas=$('liveCanvas');if(canvas){canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);canvas.dataset.livePreviews='0';}
  }
  function paintLiveLayer(){
    livePreviewRAF=0;
    if(window.WINDS_REALTIME_ENABLED!==true)return;
    if(state.drag||state.pinch||state.editingText||state.pendingInteractions||imageCropSession||globalThis.WindsText?.isOpen()){window.WindsLive?.render();return;}
    const canvas=$('liveCanvas'),n=notebook(),p=page();if(!canvas)return;
    const ctx=canvas.getContext('2d');ctx.setTransform(RENDER_SCALE,0,0,RENDER_SCALE,0,0);ctx.clearRect(0,0,W,H);
    canvas.dataset.livePreviews='0';
    if(!n||!p||$('editorView').hidden)return;
    const ids=new Set(p.items.map(item=>item.id)),room=n._sharing?'shared:'+n._sharing.folderId:'account';
    ctx.globalAlpha=.8;
    let painted=0;
    for(const preview of livePreviewItems){
      const packet=preview.packet;
      if(preview.room!==room||packet.bookId!==n.id||packet.pageId!==p.id||ids.has(packet.item.id))continue;
      drawItem(ctx,packet.item);painted++;
      if(preview.receivedAt){
        window.WindsDrive?.recordTiming?.('livePaint',Date.now()-preview.receivedAt);
        preview.receivedAt=0;
      }
    }
    canvas.dataset.livePreviews=String(painted);
    ctx.globalAlpha=1;
  }
  // This log is opt-in, kept entirely on the device, and does not perform any
  // work while its panel is closed. It distinguishes WebKit event loss from
  // application-side stroke rejection when testing on a physical iPad.
  const pencilDiagnostics = {enabled:false,events:[],counts:{down:0,move:0,up:0,cancel:0,touchstart:0,touchend:0,touchmove:0},lastReportAt:0};
  function recordInputEvent(e){
    if(!pencilDiagnostics.enabled)return;
    const target=e.target;
    if(!(target instanceof Element) || !target.closest('#pageShell'))return;
    let kind=e.type.replace('pointer','');
    if(e.type.startsWith('pointer')){
      if(e.type==='pointermove'){
        // Reduce log noise without losing the count of actual input samples.
        pencilDiagnostics.counts.move++;
        if(pencilDiagnostics.counts.move%15!==1)return;
      }else if(kind in pencilDiagnostics.counts)pencilDiagnostics.counts[kind]++;
    }else if(e.type in pencilDiagnostics.counts){
      pencilDiagnostics.counts[e.type]++;
      if(e.type==='touchmove' && pencilDiagnostics.counts.touchmove%15!==1)return;
    }
    const touch=e.changedTouches?.[0];
    const type=e.pointerType||touch?.touchType||'contact';
    const data=`${new Date().toLocaleTimeString()} ${e.type} ${type} ${e.pointerId??touch?.identifier??''}${e.pressure!=null?' p='+e.pressure.toFixed(2):''}`;
    pencilDiagnostics.events.push(data);
    if(pencilDiagnostics.events.length>90)pencilDiagnostics.events.shift();
    const text=$('pencilEventStats');
    if(text){const c=pencilDiagnostics.counts;text.textContent=`Starts ${c.down} · Ends ${c.up} · Cancels ${c.cancel} · Touch starts ${c.touchstart} · Touch ends ${c.touchend}`;}
    const log=$('pencilEventLog');if(log)log.textContent=pencilDiagnostics.events.slice(-15).join('\n');
  }
  function togglePencilDiagnostics(open){
    const panel=$('pencilDiagnostics');if(!panel)return;
    pencilDiagnostics.enabled=Boolean(open);panel.hidden=!open;
    if(open){
      pencilDiagnostics.events=[];
      for(const key of Object.keys(pencilDiagnostics.counts))pencilDiagnostics.counts[key]=0;
      $('pencilEventStats').textContent='Write with Apple Pencil, lifting it between letters.';
      $('pencilEventLog').textContent='Event log will appear here. Nothing is uploaded.';
    }
  }
  function copyPencilDiagnostics(){
    const c=pencilDiagnostics.counts;
    const report=`WiNDS Notes Pencil diagnostics\nBrowser: ${navigator.userAgent}\nCounts: ${JSON.stringify(c)}\nRecent canvas events:\n${pencilDiagnostics.events.join('\n')}`;
    if(navigator.clipboard?.writeText)navigator.clipboard.writeText(report).then(()=>toast('Input report copied')).catch(()=>toast('Could not copy report'));
    else toast('Clipboard unavailable on this page');
  }
  // On iPadOS, WebKit's native double-tap / Scribble recognition may consume
  // rapid repeated stylus strokes *before pointerdown is dispatched*.
  // Non-passive touchstart/touchend suppression keeps the browser from treating
  // a handwriting burst as double-tap zoom. touchmove also works around older
  // Scribble interference. Leave two-finger gestures to the application's pan.
  function preventWritingGesture(e){
    if(e.cancelable)e.preventDefault();
  }
  const dirtyBooks = new Set(), dirtyPages = new Set();
  const now = () => new Date().toISOString();
  const makePage = (template,orientation='portrait') => ({id:uid(),template:template || 'ruled',orientation,items:[]});
  const makeNotebook = (title,cover,template,orientation='portrait') => ({id:uid(),title:title.trim() || 'Untitled notebook',cover,createdAt:now(),updatedAt:now(),pages:[makePage(template,orientation)]});
  const notebook = () => state.notebooks.find(n => n.id === state.activeId);
  const page = () => notebook()?.pages[state.pageIndex];
  const filename = title => String(title || 'WiNDS-Notes').replace(/[\\/:*?"<>|\x00-\x1f]/g,'-').trim().slice(0,90) || 'WiNDS-Notes';
  const delay = ms => new Promise(resolve => setTimeout(resolve,ms));

  function initIcons(){
    const set = (id, name) => {const el=$(id);if(el)el.innerHTML=icon(name)};
    set('copySelected','copy');set('cutSelected','cut');
    Object.entries({openFileIcon:'upload',heroPlus:'plus',newPlus:'plus',searchIcon:'search',goLibrary:'back',undoBtn:'undo',redoBtn:'redo',moreOptionsBtn:'more',exportIcon:'download',togglePages:'pages',pencilOnlyIcon:'pencil',insertImageBtn:'image',paperStyleBtn:'paper',pageOrientationBtn:'orientation',addPageSidebar:'plus',addPageTop:'plus',addPageBottomIcon:'plus',zoomOut:'zoomOut',zoomIn:'zoomIn',floatPlus:'plus',prevPage:'chevronLeft',nextPage:'chevronRight',closeModal:'x'}).forEach(([id,name])=>set(id,name));
    document.querySelectorAll('[data-tool]').forEach(btn => {if(btn.dataset.tool!=='artist'&&btn.id!=='shapeToolBtn')btn.innerHTML=icon(btn.dataset.tool);});
    buildShapePicker();
    restoreShapePreference();
    $('shapeFillSwatches').innerHTML=['#b9adff','#f6b4c4','#f8db8e','#a2e8d1','#a7d6fa','#f7f7f7','#2b2d4c','#f3a75f'].map(c=>`<button class="fill-swatch" type="button" data-fill-color="${c}" title="${c}" aria-label="Use fill color ${c}" style="--fill-color:${c}"></button>`).join('');
    $('colorPalette').innerHTML = COLORS.map((c,i)=>`<button class="color-button ${i===0?'selected':''}" data-color="${c}" title="Ink ${i+1}" aria-label="Choose ink color ${i+1}"><span style="background:${c}"></span></button>`).join('');
    $('extendedColors').innerHTML = MORE_COLORS.map(c=>`<button class="extended-swatch" data-more-color="${c}" aria-label="Choose color ${c}" title="${c}" style="--swatch:${c}"></button>`).join('');
    ensureStickerCollections();
    $('coverChoices').innerHTML = COVER_COLORS.map((c,i)=>`<button class="cover-choice cover-${c} ${i===0?'active':''}" data-cover="${c}" aria-label="${c} cover" title="${c} cover"></button>`).join('');
  }
  // v2 stores notebook metadata and individual pages separately. A stroke saves only
  // its page, rather than serializing every page of every notebook during writing.
  function storageOpen(){
    return new Promise((resolve,reject)=>{
      if(!window.indexedDB){persistence='localstorage';resolve();return;}
      let settled=false;
      try{
        const req=indexedDB.open(workspaceDatabaseName(),1);
        req.onupgradeneeded=()=>{
          const db=req.result;
          if(!db.objectStoreNames.contains('notebooks'))db.createObjectStore('notebooks',{keyPath:'id'});
          if(!db.objectStoreNames.contains('pages'))db.createObjectStore('pages',{keyPath:'id'});
          if(!db.objectStoreNames.contains('meta'))db.createObjectStore('meta');
        };
        req.onsuccess=()=>{
          if(settled){req.result.close();return;}
          settled=true;database=req.result;resolve();
        };
        req.onerror=()=>{if(settled)return;settled=true;persistence='localstorage';resolve();};
        req.onblocked=()=>{
          if(settled)return;settled=true;
          reject(new Error('Notebook storage is busy in another tab. Close that tab and try again.'));
        };
      }catch(err){persistence='localstorage';resolve();}
    });
  }
  function oldDatabase(){
    return new Promise(resolve=>{
      try{
        const req=indexedDB.open('folio-notes-v1',1);
        req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('app'))req.result.createObjectStore('app');};
        req.onsuccess=()=>{
          const db=req.result;
          try{
            const query=db.transaction('app','readonly').objectStore('app').get('notebooks');
            query.onsuccess=()=>{const result=query.result||null;db.close();resolve(result);};
            query.onerror=()=>{db.close();resolve(null);};
          }catch(err){db.close();resolve(null);}
        };
        req.onerror=()=>resolve(null);
      }catch(err){resolve(null);}
    });
  }
  function loadData(){
    if(persistence==='localstorage'){
      try{
        const stored=JSON.parse(localStorage.getItem(workspaceLocalStorageKey())||(workspaceId==='guest'?localStorage.getItem('folio-notes-data'):null));
        if(stored!==null&&(!Array.isArray(stored.notebooks)||stored.notebooks.some(n=>!n||!Array.isArray(n.pages)||!n.pages.length)))throw new Error('Saved notebook storage is damaged. Keep your website data and restore a backup.');
        return Promise.resolve(stored);
      }catch(err){return Promise.reject(err);}
    }
    return new Promise((resolve,reject)=>{
      try{
        const tx=database.transaction(['notebooks','pages','meta'],'readonly');
        const booksReq=tx.objectStore('notebooks').getAll();
        const pagesReq=tx.objectStore('pages').getAll();
        const initializedReq=tx.objectStore('meta').get('initialized');
        const deletionsReq=tx.objectStore('meta').get('deleted');
        tx.oncomplete=()=>{
          try{
            const books=booksReq.result||[];
            if(!books.length){resolve(initializedReq.result?{version:2,notebooks:[],deleted:deletionsReq.result||{}}:null);return;}
            const byId=new Map((pagesReq.result||[]).map(p=>[p.id,p]));
            const notebooks=books.map(n=>{
              if(!Array.isArray(n.pages)||!n.pages.length)throw new Error('Saved notebook pages could not be read. Keep your website data and restore a backup.');
              return {...n,pages:n.pages.map(entry=>{
                const saved=byId.get(typeof entry==='string'?entry:entry.id);
                if(!saved)throw new Error('A saved notebook page could not be read. Keep your website data and restore a backup.');
                return saved;
              })};
            });
            resolve({version:2,notebooks,deleted:deletionsReq.result||{}});
          }catch(error){reject(error);}
        };
        tx.onerror=()=>reject(tx.error||new Error('Unable to read saved notebooks'));
        tx.onabort=()=>reject(tx.error||new Error('Reading saved notebooks was interrupted'));
      }catch(err){reject(err);}
    });
  }
  function metadata(n){return {...n,pages:n.pages.map(p=>({id:p.id,template:p.template,orientation:p.orientation||'portrait'}))};}
  function writeWorkspaceRecords(update){
    return new Promise((resolve,reject)=>{
      const tx=database.transaction(['notebooks','pages','meta'],'readwrite');
      tx.oncomplete=()=>resolve();
      tx.onerror=()=>reject(tx.error||new Error('Storage error'));
      tx.onabort=()=>reject(tx.error||new Error('Storage aborted'));
      try{
        update(tx.objectStore('notebooks'),tx.objectStore('pages'),tx.objectStore('meta'));
        tx.commit?.();
      }catch(error){
        // Earlier requests can still succeed after a synchronous put() error.
        try{tx.abort();}catch{}
        reject(error);
      }
    });
  }
  function writeData(payload){
    if(persistence==='localstorage'){
      localStorage.setItem(workspaceLocalStorageKey(),JSON.stringify({...payload,deleted:tombstones}));return Promise.resolve();
    }
    return writeWorkspaceRecords((books,pages,meta)=>{
      books.clear();pages.clear();meta.put(true,'initialized');meta.put(tombstones,'deleted');
      for(const n of payload.notebooks){books.put(metadata(n));for(const p of n.pages)pages.put({...p,notebookId:n.id});}
    });
  }
  function writeChanged(bookIds,pageIds,removedBooks=[],removedPages=[]){
    if(persistence==='localstorage')return writeData({version:2,notebooks:state.notebooks});
    return writeWorkspaceRecords((books,pages,meta)=>{
      meta.put(true,'initialized');meta.put(tombstones,'deleted');
      for(const id of removedBooks)books.delete(id);
      for(const id of removedPages)pages.delete(id);
      for(const id of bookIds){const n=state.notebooks.find(b=>b.id===id);if(n)books.put(metadata(n));}
      const wanted=new Set(pageIds);
      for(const n of state.notebooks){
        if(!wanted.size)break;
        for(const p of n.pages)if(wanted.delete(p.id))pages.put({...p,notebookId:n.id});
      }
    });
  }
  function toast(message){const el=$('toast');el.textContent=message;el.classList.add('show');clearTimeout(state.toastTimer);state.toastTimer=setTimeout(()=>el.classList.remove('show'),2600);}
  function statusText(message,pending=false){
    const el=$('saveStatus');el.textContent=message==='Saved'?'Saved locally':message;el.classList.toggle('saving',pending);
    el.title=message==='Saved'?'Saved on this device. Open Google Drive to check cloud synchronization.':message==='Unsaved changes'?'Changes will save on this device automatically after you pause.':message;
  }
  function scheduleSave(structural=false,eraserOnly=false,metadataBook=null){
    const n=metadataBook||notebook(),changedPage=metadataBook?null:page();
    if(n){n.updatedAt=now();dirtyBooks.add(n.id);}
    if(changedPage){
      if(!eraserOnly)state.erasePreviewRevision=(state.erasePreviewRevision||0)+1;
      dirtyPages.add(changedPage.id);
      globalThis.WindsLayers?.invalidate(changedPage);
      window.WindsPageStack?.dirty(changedPage.id);
      window.WindsLive?.changed(n.id,changedPage.id);
    }
    if(structural)dirtyAll=true;
    saveVersion++;lastInkAt=Date.now();
    // A writing burst has a single pending state; there are NO writes between letters.
    if($('saveStatus').textContent!=='Unsaved changes')statusText('Unsaved changes',true);
    clearTimeout(state.saveTimer);
    state.saveTimer=setTimeout(()=>saveNow(),saveIdleDelay());
    if(changedPage&&state.tool==='eraser')queueEraserPreparation();
  }
  function saveIdleDelay(){return window.WindsDrive?.automatic?.()?650:SAVE_IDLE_MS;}
  let saveTask=null,lastTimedEditAt=0;
  async function saveNow(force=false,fromDrive=false,remoteChanges=null){
    clearTimeout(state.saveTimer);
    while(saving){
      if(!force){state.saveTimer=setTimeout(()=>saveNow(false,fromDrive),600);return;}
      // Explicit saves must finish before an account can close this database.
      await saveTask?.catch(()=>{});
    }
    const quiet=saveIdleDelay();
    const active=globalThis.WindsLibraryUI?.isOpen()||globalThis.WindsToolbarUI?.isOpen()||state.drag||state.pinch||state.editingText||state.pendingInteractions||imageCropSession||globalThis.WindsText?.isOpen(),scrolling=globalThis.WindsPageStack?.isScrolling?.();
    if(!force && (active||scrolling||Date.now()-lastInkAt<quiet)){
      const remaining=Math.max(active?quiet:scrolling?180:100,quiet-(Date.now()-lastInkAt));
      state.saveTimer=setTimeout(()=>saveNow(),remaining);return;
    }
    if(!dirtyAll && !dirtyBooks.size && !dirtyPages.size)return;
    const version=saveVersion,full=dirtyAll&&!remoteChanges,editedAt=lastInkAt;
    const bookIds=remoteChanges?.books||[...dirtyBooks],pageIds=remoteChanges?.pages||[...dirtyPages];
    dirtyAll=false;dirtyBooks.clear();dirtyPages.clear();
    saving=true;
    try{
      if(!remoteChanges){
        const changedPages=full?null:new Set(pageIds);
        for(const n of state.notebooks)if(full||bookIds.includes(n.id))globalThis.WindsWorkspaceModel.capture(n,workspaceActor,changedPages);
      }
      saveTask=full?writeData({version:2,notebooks:state.notebooks}):writeChanged(bookIds,pageIds,remoteChanges?.removedBooks,remoteChanges?.removedPages);
      await saveTask;
      if(version===saveVersion)statusText('Saved');
      else{statusText('Unsaved changes',true);clearTimeout(state.saveTimer);state.saveTimer=setTimeout(()=>saveNow(),saveIdleDelay());}
      globalThis.WindsStudy?.refreshReference?.();
      // Receiving a remote edit is not a new local edit. The merge reports
      // whether this device has additional content that needs uploading.
      if(!fromDrive){
        if(editedAt>lastTimedEditAt){
          lastTimedEditAt=editedAt;
          window.WindsDrive?.recordTiming?.('editToSave',Date.now()-editedAt);
        }
        window.WindsDrive?.onLocalSave?.();
      }
      return true;
    }catch(err){
      dirtyAll=true;statusText('Not saved — back up your notes',true);
      toast('Saving failed. Export an editable backup to protect your notes.');
      console.error(err);
      return false;
    }finally{saving=false;saveTask=null;}
  }
  // Each signed-in Google identity has a dedicated local IndexedDB.
  // The original installation remains the separate, unsigned guest workspace.
  // Tokens and user credentials are NEVER stored in IndexedDB.
  let interfaceLocks=0;
  function lockInterface(){
    interfaceLocks++;document.body.inert=true;
    let released=false;
    return ()=>{
      if(released)return;released=true;
      interfaceLocks--;document.body.inert=interfaceLocks>0;
    };
  }
  let workspaceTransition=Promise.resolve();
  function switchWorkspace(accountSub){
    const next=workspaceTransition.then(()=>activateWorkspace(accountSub));
    workspaceTransition=next.catch(()=>{});
    return next;
  }
  async function activateWorkspace(accountSub){
    if(accountSub!==null && !/^[a-zA-Z0-9_-]{5,200}$/.test(String(accountSub)))throw new Error('Invalid Google account identifier');
    const target=accountSub?`g-${accountSub}`:'guest';
    if(target===workspaceId)return;
    const unlock=lockInterface();
    try{
      closeMenus(false);globalThis.WindsStudy?.close();globalThis.WindsCards?.close();
      globalThis.WindsLibraryUI?.close();globalThis.WindsToolbarUI?.close();
      if($('renameDialog').open)$('renameDialog').close();
      if(state.widthAdjustment)finishWidthAdjustment(false);
      globalThis.WindsGraph?.cancel();
      globalThis.WindsVector?.cancel();
      globalThis.WindsMandala?.close();cancelBoundaryFill(true);globalThis.WindsText?.close();globalThis.WindsClipboard?.clear();closePageReader();clearPreparedExport();
      finishActiveStroke();composeInkNow();commitText();
      while(state.pendingInteractions)await delay(100);
      await saveNow(true);
      if(saving||dirtyAll||dirtyBooks.size||dirtyPages.size)throw new Error('Your current notes could not be saved. Export a backup before switching accounts.');
      clearTimeout(state.saveTimer);clearTimeout(thumbnailTimer);clearTimeout(inkComposeTimer);clearTimeout(cloudRenderTimer);
      state.drag=null;state.draft=null;state.pinch=null;state.pointers.clear();
      const previous={database,persistence,workspaceId};
      database=null;persistence='indexeddb';workspaceId=target;
      let incoming;
      try{
        await storageOpen();
        incoming=await loadData();
      }catch(error){
        if(database!==previous.database)database?.close();
        database=previous.database;persistence=previous.persistence;workspaceId=previous.workspaceId;
        throw error;
      }
      previous.database?.close();
      window.WindsPageStack.reset();eraserPreview?.reset();groupSelection=null;artLayersUI?.close();globalThis.WindsLayers?.reset();
      dirtyAll=false;dirtyBooks.clear();dirtyPages.clear();history.clear();
      state.activeId=null;state.pageIndex=0;state.selected=-1;
      state.notebooks=Array.isArray(incoming?.notebooks)?incoming.notebooks:[];
      tombstones=incoming?.deleted&&typeof incoming.deleted==='object'?incoming.deleted:{};
      initializeSyncHistory();
      globalThis.WindsLibraryUI?.reset();globalThis.WindsToolbarUI?.reset();
      statusText('Saved');
      $('searchNotebooks').value='';
      if(!resumeLastNotebook()){view('library',Boolean(pendingResume));renderLibrary();}
    }finally{unlock();}
  }

  function initializeSyncHistory(){
    // Establish old notebooks' baseline before the first edit. It is persisted
    // by the next idle save; a read-only reopen computes the same baseline.
    for(const n of state.notebooks)if(!n._sync&&!n._sharing)globalThis.WindsWorkspaceModel.capture(n,workspaceActor);
  }
  function workspaceSnapshot(){
    // Drive serializes this view synchronously before starting the upload.
    return {format:'winds-notes-backup',version:2,exportedAt:now(),syncVersion:1,notebooks:state.notebooks,deleted:tombstones};
  }
  function cloudSyncDelay(){
    const quiet=globalThis.WindsDrive?.automatic?.()?650:CLOUD_IDLE_MS;
    if(globalThis.WindsLibraryUI?.isOpen()||globalThis.WindsToolbarUI?.isOpen())return quiet;
    if(globalThis.WindsLayers&&$('artLayersDialog')?.open)return quiet;
    if(globalThis.WindsPageStack?.isScrolling?.())return 180;
    if(state.widthAdjustment||state.colorAdjustment||globalThis.WindsVector?.isEditing()||globalThis.WindsGraph?.isEditing()||globalThis.WindsMandala?.isOpen()||globalThis.WindsBoundaryFill?.isActive()||state.drag||state.pinch||state.editingText||state.pendingInteractions||imageCropSession||globalThis.WindsText?.isOpen()||globalThis.WindsPDFImport?.isOpen())return quiet;
    const remaining=quiet-(Date.now()-lastInkAt);
    if(remaining>0)return remaining;
    return saving||dirtyAll||dirtyBooks.size||dirtyPages.size?1000:0;
  }
  function renderCloudChanges(expectedWorkspace=workspaceId,receivedAt=0){
    clearTimeout(cloudRenderTimer);
    if(expectedWorkspace!==workspaceId)return;
    const remaining=cloudSyncDelay();
    if(remaining){cloudRenderTimer=setTimeout(()=>renderCloudChanges(expectedWorkspace,receivedAt),remaining);return;}
    if(state.activeId&&notebook()){
      for(const p of notebook().pages)globalThis.WindsPageStack?.dirty(p.id);
      state.pageIndex=Math.min(state.pageIndex,notebook().pages.length-1);
      renderEditor();
      globalThis.WindsStudy?.refreshReference?.();
    }
    else{state.activeId=null;view('library');renderLibrary();}
    if(receivedAt)globalThis.WindsDrive?.recordTiming?.('driveRender',Date.now()-receivedAt);
  }
  function reconcileCloudHistory(final,model){
    const nextBooks=new Map(final.map(n=>[n.id,n]));
    for(const before of state.notebooks){
      if(before._sharing)continue;
      const after=nextBooks.get(before.id);
      if(after===before)continue;
      const nextPages=new Map((after?.pages||[]).map(p=>[p.id,p]));
      for(const p of before.pages){
        const next=nextPages.get(p.id),h=history.get(p.id);
        if(!next){history.delete(p.id);continue;}
        globalThis.WindsLayers?.adopt(p,next);
        const unchanged=model.equal(p.items,next.items);
        if(state.activeId===before.id&&page()?.id===p.id&&globalThis.WindsLayers?.editable(next,next.items.find(item=>item.id===p.items[state.selected]?.id))===false){state.selected=-1;groupSelection=null;}
        if(!unchanged&&state.activeId===before.id&&page()?.id===p.id){
          const selected=p.items[state.selected],index=selected?next.items.findIndex(item=>item.id===selected.id):-1;
          state.selected=index>=0&&model.equal(selected,next.items[index])?index:-1;groupSelection=null;
        }
        if(!h)continue;
        const oldItems=new Map(p.items.map(i=>[i.id,i])),nextItems=new Map(next.items.map(i=>[i.id,i]));
        h.undo=h.undo.filter(action=>action.kind==='append'?nextItems.has(action.item.id)&&model.equal(oldItems.get(action.item.id),nextItems.get(action.item.id)):unchanged&&(action.kind!=='artLayers'||model.equal(p.artLayers,next.artLayers)));
        h.redo=h.redo.filter(action=>{
          if(action.kind!=='append')return unchanged&&(action.kind!=='artLayers'||model.equal(p.artLayers,next.artLayers));
          const key=JSON.stringify(['item',p.id,action.item.id]);
          return !nextItems.has(action.item.id)&&model.equal(before._sync?.fields[key],after._sync?.fields[key]);
        });
      }
    }
  }
  function planWorkspaceWrite(before,after,model){
    const previous=new Map(before.map(book=>[book.id,book]));
    const changes={books:[],pages:[],removedBooks:[],removedPages:[]};
    const withoutOwner=({notebookId,...content})=>content;
    for(const book of after){
      const prior=previous.get(book.id);
      previous.delete(book.id);
      if(prior===book)continue;
      changes.books.push(book.id);
      const pages=new Map((prior?.pages||[]).map(p=>[p.id,p]));
      for(const p of book.pages){
        const old=pages.get(p.id);
        pages.delete(p.id);
        if(!old||old!==p&&!model.equal(withoutOwner(old),withoutOwner(p)))changes.pages.push(p.id);
      }
      for(const id of pages.keys())changes.removedPages.push(id);
    }
    for(const book of previous.values()){
      changes.removedBooks.push(book.id);
      for(const p of book.pages)changes.removedPages.push(p.id);
    }
    return changes;
  }
  async function mergeWorkspace(snapshot,{manual=false,report=false}={}){
    const account=workspaceId,receivedAt=Date.now();
    if(globalThis.WindsLibraryUI?.isOpen()||globalThis.WindsToolbarUI?.isOpen()||globalThis.WindsPageStack?.isScrolling?.()||(globalThis.WindsLayers&&$('artLayersDialog')?.open)||state.widthAdjustment||state.colorAdjustment||globalThis.WindsVector?.isEditing()||globalThis.WindsGraph?.isEditing()||globalThis.WindsMandala?.isOpen()||globalThis.WindsBoundaryFill?.isActive()||state.drag||state.pinch||state.editingText||state.pendingInteractions||imageCropSession||globalThis.WindsText?.isOpen()||globalThis.WindsPDFImport?.isOpen()||saving||dirtyAll||dirtyBooks.size||dirtyPages.size||(!manual&&cloudSyncDelay())){
      const error=new Error('Writing or local saving resumed. Cloud synchronization will retry when idle.');
      error.syncDeferred=true;throw error;
    }
    if(!snapshot || snapshot.format!=='winds-notes-backup' || !Array.isArray(snapshot.notebooks) || snapshot.notebooks.length>750)throw new Error('Invalid Drive workspace');
    const model=globalThis.WindsWorkspaceModel;
    if(!model)throw new Error('Sync components are unavailable. Reload the app before syncing.');
    const remoteDeleted=snapshot.deleted&&typeof snapshot.deleted==='object'?snapshot.deleted:{};
    const mergedDeleted={...tombstones};
    for(const [id,mark] of Object.entries(remoteDeleted))mergedDeleted[id]=model.mergeDeletion(mergedDeleted[id],mark);
    const merged=new Map(state.notebooks.map(n=>[n.id,n])),remoteBooks=new Map();
    for(const raw of snapshot.notebooks){
      if(!raw || typeof raw.id!=='string' || typeof raw.title!=='string' || !Array.isArray(raw.pages)||!raw.pages.length||raw.pages.length>750 || raw.pages.some(p=>!Array.isArray(p?.items)||p.items.length>50000))throw new Error('Invalid Drive notebook data');
      remoteBooks.set(raw.id,raw);
      const local=merged.get(raw.id);
      // A compact update usually leaves the large PDF/art books untouched.
      // Exact equality avoids cloning and rehashing their embedded data again.
      if(local&&(local._sync||local._sharing)&&model.equal(local,raw))continue;
      if(globalThis.WindsLayers)for(const p of raw.pages){globalThis.WindsLayers.normalize(p.artLayers);for(const item of p.items)if(item.layerId!=null||item.tracingReference!=null||item.opacity!=null||item.referenceVisible!=null||item.referenceLocked!=null)globalThis.WindsLayers.itemFields(item);}
      const n=clone(raw);
      if(n.organization!=null)n.organization=globalThis.WindsLibrary.normalize(n.organization);
      // Shared notebooks retain their separate immutable edit history/outbox.
      if(local?._sharing)continue;
      if(n._sharing){if(!local)merged.set(n.id,n);continue;}
      if(!local){model.capture(n);merged.set(n.id,n);}
      else{
        const result=model.merge(local,n);
        if(!model.equal(local,result.book))merged.set(n.id,result.book);
      }
    }
    const final=[...merged.values()].filter(n=>!model.removes(mergedDeleted[n.id],n));
    const hasChanges=final.length!==state.notebooks.length||final.some((n,index)=>n!==state.notebooks[index])||!model.equal(mergedDeleted,tombstones);
    const needsUpload=final.length!==snapshot.notebooks.length||final.some(n=>!model.equal(n,remoteBooks.get(n.id)))||!model.equal(mergedDeleted,remoteDeleted);
    if(hasChanges){
      const writePlan=planWorkspaceWrite(state.notebooks,final,model);
      reconcileCloudHistory(final,model);
      const activeNotebook=notebook();
      const activePage=page()?.id;
      state.notebooks=final;tombstones=mergedDeleted;
      const activeIndex=notebook()?.pages.findIndex(p=>p.id===activePage);if(activeIndex>=0)state.pageIndex=activeIndex;
      const redraw=!activeNotebook||notebook()!==activeNotebook;
      dirtyAll=true;saveVersion++;
      if(await saveNow(true,report,writePlan)===false)throw new Error('Received changes could not be saved locally. Sync will retry.');
      // A new stroke may have started while the IndexedDB write was in flight.
      // Keep that stroke and canvas intact, and compose remote changes when idle.
      if(workspaceId===account)globalThis.WindsDrive?.recordTiming?.('driveApply',Date.now()-receivedAt);
      if(redraw)renderCloudChanges(account,receivedAt);
    }
    return report?{changed:hasChanges,needsUpload}:hasChanges;
  }
  function seed(){
    state.notebooks=[makeNotebook('Untitled notebook','purple','ruled')];
  }

  function view(which,preserveResume=false){
    if($(which==='library'?'libraryView':'editorView').hidden)closeMenus(false);
    if(which==='library'){
      cancelShapeSnaps();
      if(!preserveResume)clearEditorResume();
      if(state.widthAdjustment)finishWidthAdjustment(false);
      globalThis.WindsStudy?.close();globalThis.WindsGraph?.cancel();globalThis.WindsVector?.cancel();
    }
    $('libraryView').hidden=which!=='library';$('editorView').hidden=which!=='editor';
  }
  function displayDate(iso){const d=new Date(iso);return Number.isNaN(+d)?'Recently edited':`Edited ${d.toLocaleDateString(undefined,{month:'short',day:'numeric'})}`;}
  /* Library order: recently edited (default), name, newest or oldest created. */
  const SORT_KEY='winds-notes-sort-v1',SORT_MODES=['recent','name','created','oldest'];
  function librarySort(){let mode='recent';try{mode=localStorage.getItem(SORT_KEY)||'recent';}catch{}return SORT_MODES.includes(mode)?mode:'recent';}
  function sortNotebooks(books,mode){
    const time=value=>{const t=Date.parse(value);return Number.isFinite(t)?t:0;};
    const byName=(a,b)=>String(a.title).localeCompare(String(b.title),undefined,{sensitivity:'base',numeric:true});
    const compare={recent:(a,b)=>time(b.updatedAt)-time(a.updatedAt),name:byName,
      created:(a,b)=>time(b.createdAt||b.updatedAt)-time(a.createdAt||a.updatedAt),oldest:(a,b)=>time(a.createdAt||a.updatedAt)-time(b.createdAt||b.updatedAt)}[mode]||((a,b)=>time(b.updatedAt)-time(a.updatedAt));
    return [...books].sort((a,b)=>compare(a,b)||byName(a,b));
  }
  function renderContinue(){
    const button=$('heroContinue');if(!button)return;
    let saved;try{saved=JSON.parse(localStorage.getItem(`winds-notes-reading-position-${workspaceId}`));}catch{}
    const latest=state.notebooks.find(n=>n.id===saved?.bookId)||sortNotebooks(state.notebooks,'recent')[0];
    button.hidden=!latest;
    if(!latest)return;
    const index=latest.id===saved?.bookId?Math.max(0,latest.pages.findIndex(p=>p.id===saved.pageId)):0;
    button.dataset.notebook=latest.id;
    button.dataset.page=latest.pages[index].id;
    $('heroContinueTitle').textContent=index?`${latest.title} · Page ${index+1}`:latest.title;
    button.setAttribute('aria-label',`Continue writing ${latest.title}, page ${index+1}`);
  }
  const EDITOR_POSITION_KEY='winds-notes-editor-position-v1';
  let pendingResume=null;
  function readEditorPosition(){
    try{
      const saved=JSON.parse(sessionStorage.getItem(EDITOR_POSITION_KEY));
      if([saved?.workspace,saved?.bookId,saved?.pageId].every(value=>typeof value==='string'&&value.length))return saved;
    }catch{}
    return null;
  }
  function clearEditorResume(){
    pendingResume=null;
    try{sessionStorage.removeItem(EDITOR_POSITION_KEY);}catch{}
  }
  function resumeLastNotebook(){
    const saved=pendingResume;
    if(!saved||saved.workspace!==workspaceId)return false;
    if(!state.notebooks.some(book=>book.id===saved.bookId&&book.pages.length)){
      clearEditorResume();return false;
    }
    pendingResume=null;
    openNotebook(saved.bookId,saved.pageId);
    return true;
  }
  function rememberReadingPosition(){
    const n=notebook(),p=page();if(!n||!p)return;
    const position={bookId:n.id,pageId:p.id};
    pendingResume=null;
    try{sessionStorage.setItem(EDITOR_POSITION_KEY,JSON.stringify({workspace:workspaceId,...position}));}catch{}
    try{localStorage.setItem(`winds-notes-reading-position-${workspaceId}`,JSON.stringify(position));}catch{}
  }
  function renderLibrary(){
    if(openPopup?.menu.id==='notebookCardMenu')closeMenus(false);
    const query=$('searchNotebooks').value.trim().toLowerCase();
    $('notebookCount').textContent=state.notebooks.length;
    if($('sortNotebooks')&&$('sortNotebooks').value!==librarySort())$('sortNotebooks').value=librarySort();
    renderContinue();
    globalThis.WindsLibraryUI?.refresh();
    const found=sortNotebooks(state.notebooks,librarySort()).filter(n=>globalThis.WindsLibraryUI?globalThis.WindsLibraryUI.matches(n,query):n.title.toLowerCase().includes(query));
    if(!found.length){$('notebookGrid').innerHTML=`<div class="empty-state"><div style="font-size:34px">✳</div><h3>${state.notebooks.length?'No matching notebooks':'Your next idea starts here'}</h3><p>${state.notebooks.length?'Clear filters or try another name, folder or tag.':'Create a new notebook to start writing.'}</p></div>`;globalThis.WindsLibraryUI?.decorate();return;}
    $('notebookGrid').innerHTML=found.map(n=>`<article class="notebook-card" data-open="${safe(n.id)}" tabindex="0" role="button" aria-label="Open ${safe(n.title)}"><div class="book-cover cover-${COVER_COLORS.includes(n.cover)?n.cover:'purple'}"><div class="cover-name">${safe(n.title)}</div><div class="cover-rule"></div><div class="cover-foot">WiNDS / NOTES${n._sharing?' · SHARED':''}</div></div><div class="notebook-meta"><div style="min-width:0"><h3>${safe(n.title)}</h3><p>${n.pages.length} ${n.pages.length===1?'page':'pages'} · ${displayDate(n.updatedAt)}${n._sharing?' · Shared':''}</p></div><button type="button" class="card-menu" data-notebook-menu="${safe(n.id)}" title="Notebook actions" aria-label="Actions for ${safe(n.title)}" aria-haspopup="menu" aria-controls="notebookCardMenu" aria-expanded="false">${icon('more')}</button></div></article>`).join('');
    globalThis.WindsLibraryUI?.decorate();
  }
  let menuNotebookId=null;
  function openNotebookMenu(button){
    const n=state.notebooks.find(book=>book.id===button.dataset.notebookMenu);if(!n)return;
    menuNotebookId=n.id;
    $('cardDeleteNotebook').textContent=n._sharing?'Remove from my library':'Delete notebook';
    togglePopup(button,$('notebookCardMenu'));
  }
  async function copyNotebookForSharing(id){
    if(state.drag||state.pinch||state.editingText||state.pendingInteractions||imageCropSession||globalThis.WindsText?.isOpen()||saving||cloudSyncDelay())throw Error('Finish writing and try again when the notebook is saved.');
    const original=state.notebooks.find(n=>n.id===id);if(!original)throw Error('Notebook no longer exists.');
    const account=workspaceId,copy=window.WindsFile.parse(window.WindsFile.serialize(original)).notebooks[0];
    copy.title=(original.title+' (sharing copy)').slice(0,70);copy.updatedAt=now();
    state.notebooks.push(copy);dirtyAll=true;saveVersion++;await saveNow(true);
    if(account!==workspaceId)throw Error('The account changed. The copy stays in the original account.');
    if(dirtyAll)throw Error('The copy could not be saved on this device. Export a backup before sharing.');
    renderLibrary();return copy.id;
  }
  async function putSharedNotebook(book,sharing,version,attach=false,manual=false){
    if(globalThis.WindsLibraryUI?.isOpen()||globalThis.WindsToolbarUI?.isOpen()||globalThis.WindsPageStack?.isScrolling?.()||(globalThis.WindsLayers&&$('artLayersDialog')?.open)||version!==saveVersion||saving||state.widthAdjustment||state.colorAdjustment||state.drag||state.pinch||state.editingText||state.pendingInteractions||imageCropSession||globalThis.WindsVector?.isEditing()||globalThis.WindsGraph?.isEditing()||globalThis.WindsText?.isOpen()||globalThis.WindsPDFImport?.isOpen()||dirtyAll||dirtyBooks.size||dirtyPages.size||(!manual&&cloudSyncDelay())){
      const error=Error('Local editing changed while sharing. Try again when idle.');error.syncDeferred=true;throw error;
    }
    if(!/^[\w-]{5,200}$/.test(sharing?.folderId||''))throw Error('Invalid shared notebook folder');
    const previousBooks=state.notebooks.slice(),model=globalThis.WindsWorkspaceModel;
    const clean=window.WindsFile.validateShared(book),index=state.notebooks.findIndex(n=>n.id===clean.id),current=state.notebooks[index];
    if(current?._sharing&&current._sharing.folderId!==sharing.folderId)throw Error('This notebook ID belongs to another shared notebook.');
    if(current&&!current._sharing&&!attach){
      const copy=window.WindsFile.parse(window.WindsFile.serialize(current)).notebooks[0];
      copy.title=(copy.title+' (private copy)').slice(0,70);model.capture(copy,workspaceActor);state.notebooks.push(copy);
      toast('Your existing notebook was preserved as a private copy');
    }
    const before=current?window.WindsFile.validateShared(current):null;
    const changed=before&&!window.WindsSharedModel.sameValue({...before,updatedAt:null},{...clean,updatedAt:null});
    if(changed&&state.activeId===clean.id)state.selected=-1;
    const activePage=state.activeId===clean.id?current?.pages[state.pageIndex]?.id:null;
    const next={...clean,...(current?.organization?{organization:current.organization}:{}),_sharing:sharing};if(index<0)state.notebooks.push(next);else state.notebooks[index]=next;
    if(current&&globalThis.WindsLayers){const pages=new Map(next.pages.map(p=>[p.id,p]));for(const p of current.pages)if(pages.has(p.id))globalThis.WindsLayers.adopt(p,pages.get(p.id));}
    const activeIndex=activePage?next.pages.findIndex(p=>p.id===activePage):-1;
    if(activeIndex>=0)state.pageIndex=activeIndex;
    delete tombstones[clean.id];
    if(changed)for(const p of before.pages){
      const h=history.get(p.id);if(!h)continue;
      const after=new Map((clean.pages.find(next=>next.id===p.id)?.items||[]).map(item=>[item.id,item]));
      const previous=new Map(p.items.map(item=>[item.id,item]));
      // Keep safe stroke undo/redo; an old whole-page snapshot must not erase
      // a collaborator's new marks or changes to the same object.
      h.undo=h.undo.filter(action=>action.kind==='append'&&after.has(action.item.id)&&window.WindsSharedModel.sameValue(previous.get(action.item.id),after.get(action.item.id)));
      h.redo=h.redo.filter(action=>action.kind==='append'&&!after.has(action.item.id));
    }
    const writePlan=planWorkspaceWrite(previousBooks,state.notebooks,model);
    dirtyAll=true;const saved=++saveVersion,expectedWorkspace=workspaceId;
    await saveNow(true,true,writePlan);
    if(saving||dirtyAll||dirtyBooks.size||dirtyPages.size){const error=Error('Shared changes are waiting for durable local saving.');error.syncDeferred=true;throw error;}
    window.WindsLive?.refreshRooms();
    if(changed||!current?._sharing)renderCloudChanges(expectedWorkspace);
    return saved;
  }
  function openNotebook(id,pageId=null){
    cancelBoundaryFill(true);
    finishActiveStroke();if(state.pendingInteractions){setTimeout(()=>openNotebook(id,pageId),100);return;}
    const n=state.notebooks.find(x=>x.id===id);if(!n)return;
    if(id!==state.activeId)globalThis.WindsStudy?.close();
    composeInkNow();commitText();
    clearLiveLayer();prunePdfImages(n);
    state.activeId=id;state.pageIndex=pageId?Math.max(0,n.pages.findIndex(p=>p.id===pageId)):0;
    state.selected=-1;state.zoom=1;RENDER_SCALE=2;state.draft=null;
    state.sidebarOpen=false;thumbnailsDirty=true;
    view('editor');$('notebookTitle').value=n.title;
    syncPageGeometry();updateSidebar();setTool('pen',{repaint:false});resizePage(true);renderEditor();
    rememberReadingPosition();window.WindsPageStack.focus(page().id);requestAnimationFrame(updateToolbarArrows);window.WindsLive?.refreshRooms();
  }
  function goLibrary(){cancelBoundaryFill(true);finishActiveStroke();if(state.pendingInteractions){setTimeout(goLibrary,100);return;}rememberReadingPosition();window.WindsPageStack.reset();eraserPreview?.reset();groupSelection=null;commitText();state.draft=null;composeInkNow();saveNow(true);state.activeId=null;view('library');renderLibrary();}
  function renderEditor(){
    cancelShapeSnaps();
    eraserPreview?.invalidate();
    const n=notebook();if(!n)return;
    const dimensions=pageDimensions(page());
    if(W!==dimensions.width||H!==dimensions.height||pageTurn!==(page()?.background?.turn||0)){
      syncPageGeometry();resizePage(true);
    }
    $('notebookTitle').value=n.title;
    $('pageCount').textContent=n.pages.length;
    const pdf=page()?.background;
    $('pageBreadcrumb').textContent=`Page ${state.pageIndex+1} of ${n.pages.length}${pdf?' · PDF page '+pdf.sourcePage:''}`;
    $('paperStyleBtn').disabled=$('pageOrientationBtn').disabled=Boolean(pdf);
    $('paperStyleBtn').title=pdf?'PDF background is fixed':'Change paper template';
    $('pageOrientationBtn').title=pdf?'PDF page orientation is preserved':'Page orientation: Portrait / Landscape';
    $('pageIndicator').textContent=`${state.pageIndex+1} / ${n.pages.length}`;
    $('prevPage').disabled=state.pageIndex===0;
    $('nextPage').disabled=state.pageIndex===n.pages.length-1;
    $('railPreviousPage').disabled=state.pageIndex===0;
    $('railNextPage').disabled=state.pageIndex===n.pages.length-1;
    $('railPageNumber').textContent=`${state.pageIndex+1} / ${n.pages.length}`;
    $('moreMenu').querySelector('[data-action="deletePage"]').disabled=n.pages.length===1;
    window.WindsPageStack.sync();queueToolbarPosition();renderThumbs();renderCanvas();updateHistoryButtons();syncColorControls();artLayersUI?.refresh();
  }
  function updateSidebar(){
    $('pagesSidebar').classList.toggle('collapsed',!state.sidebarOpen);
    $('editorScrim').hidden=!state.sidebarOpen;
    $('togglePages').classList.toggle('active',state.sidebarOpen);
    $('togglePages').setAttribute('aria-pressed',String(state.sidebarOpen));
    $('railPages').setAttribute('aria-pressed',String(state.sidebarOpen));
    if(state.sidebarOpen && thumbnailsDirty)renderThumbs(true);
    if(!state.sidebarOpen)pauseThumbnailPreviews();
  }
  function switchPage(index,preserveScroll=false){
    cancelBoundaryFill(true);
    finishActiveStroke();if(state.pendingInteractions){setTimeout(()=>switchPage(index,preserveScroll),100);return;}
    finishActiveStroke();const n=notebook();if(!n||index<0||index>=n.pages.length)return;
    clearLiveLayer();composeInkNow();commitText();state.pageIndex=index;state.selected=-1;state.draft=null;syncPageGeometry();resizePage(true);renderEditor();
    rememberReadingPosition();
    if(!preserveScroll)window.WindsPageStack.focus(page().id);
    if(state.sidebarOpen){state.sidebarOpen=false;updateSidebar();}
  }
  function addPage(){
    finishActiveStroke();if(state.pendingInteractions){setTimeout(addPage,100);return;}const n=notebook();if(!n)return;
    if(n.pages.length>=750){toast('This notebook already has 750 pages. Create a new notebook for more pages.');return;}
    composeInkNow();commitText();n.pages.splice(state.pageIndex+1,0,makePage(page()?.template||'ruled',page()?.orientation||'portrait'));
    state.pageIndex++;state.selected=-1;syncPageGeometry();resizePage(true);renderEditor();scheduleSave(true);
    rememberReadingPosition();window.WindsPageStack.focus(page().id);toast('New page added');
  }
  function duplicatePage(){
    finishActiveStroke();if(state.pendingInteractions){setTimeout(duplicatePage,100);return;}const n=notebook();if(!n)return;
    if(n.pages.length>=750){toast('This notebook already has 750 pages. Create a new notebook for more pages.');return;}
    composeInkNow();commitText();
    const dupe=clone(page());dupe.id=uid();dupe.items.forEach(it=>it.id=uid());
    n.pages.splice(state.pageIndex+1,0,dupe);state.pageIndex++;state.selected=-1;
    syncPageGeometry();resizePage(true);renderEditor();scheduleSave(true);
    rememberReadingPosition();window.WindsPageStack.focus(dupe.id);toast('Page duplicated');
  }
  function deletePage(pageId,target={account:workspaceId,notebook:notebook()}){
    const n=notebook();if(!n||n!==target.notebook||workspaceId!==target.account||$('editorView').hidden)return;
    const index=n.pages.findIndex(p=>p.id===pageId);if(index<0)return;
    finishActiveStroke();if(state.pendingInteractions){setTimeout(()=>deletePage(pageId,target),100);return;}
    if(n.pages.length===1){toast('A notebook needs at least one page');return;}
    if(!confirm(`Delete page ${index+1}? This cannot be undone.`))return;
    cancelBoundaryFill(true);finishActiveStroke();composeInkNow();commitText();
    const activeId=page()?.id;n.pages.splice(index,1);
    const activeIndex=n.pages.findIndex(p=>p.id===activeId);
    state.pageIndex=activeIndex>=0?activeIndex:Math.min(index,n.pages.length-1);
    state.selected=-1;syncPageGeometry();resizePage(true);renderEditor();scheduleSave(true);rememberReadingPosition();toast('Page removed');
  }
  const thumbnailDirty=new Set(),thumbnailVisible=new Set(),thumbnailCards=new Map();
  let thumbnailObserver=null,thumbnailBook=null,thumbnailAccount='',thumbnailOrder='',thumbnailPaintTimer=0,thumbnailPainting=false,thumbnailGeneration=0;
  function pauseThumbnailPreviews(){
    clearTimeout(thumbnailTimer);clearTimeout(thumbnailPaintTimer);thumbnailPaintTimer=0;thumbnailGeneration++;
    thumbnailObserver?.disconnect();thumbnailVisible.clear();
    for(const [id,record] of thumbnailCards){record.canvas.width=record.canvas.height=1;thumbnailDirty.add(id);}
    thumbnailsDirty=true;
  }
  function thumbnailBusy(){return inputBusy()||state.pendingInteractions||state.widthAdjustment||state.colorAdjustment||globalThis.WindsPageStack?.isScrolling?.()||globalThis.WindsPDFImport?.isOpen()||Date.now()-lastInkAt<350;}
  function queueThumbnailPreview(){
    if(thumbnailPaintTimer||!state.sidebarOpen||$('editorView').hidden)return;
    thumbnailPaintTimer=setTimeout(paintThumbnailPreview,40);
  }
  async function paintThumbnailPreview(){
    thumbnailPaintTimer=0;
    if(thumbnailPainting||!state.sidebarOpen||$('editorView').hidden)return;
    if(thumbnailBusy()){queueThumbnailPreview();return;}
    const id=[...thumbnailVisible].find(id=>thumbnailDirty.has(id)),record=thumbnailCards.get(id);
    if(!record)return;
    const book=notebook(),account=workspaceId,stamp=thumbnailGeneration,p=record.page;
    const valid=()=>stamp===thumbnailGeneration&&account===workspaceId&&book===notebook()&&state.sidebarOpen&&thumbnailVisible.has(id)&&thumbnailCards.get(id)===record&&record.page===p&&!$('editorView').hidden;
    thumbnailPainting=true;
    try{
      if(p.background)await pdfImage(p.background.src).promise;
      for(const item of p.items){
        if(!valid())return;
        if(item.type!=='image')continue;
        let image=imageCache.get(item.src);if(!image){image=new Image();image.src=item.src;imageCache.set(item.src,image);}
        if(!image.complete)try{await image.decode();}catch{}
      }
      if(!valid()||thumbnailBusy())return;
      const d=viewDimensions(p),canvas=record.canvas;
      canvas.width=250;canvas.height=Math.round(250*d.height/d.width);
      // The active page already has a raster. Reuse it when no selection/crop
      // overlay is present, including completed ink awaiting composition.
      if(p===page()&&state.selected<0&&!groupSelection&&!imageCropSession){
        const ctx=canvas.getContext('2d');ctx.drawImage($('pageCanvas'),0,0,canvas.width,canvas.height);ctx.drawImage($('inkCanvas'),0,0,canvas.width,canvas.height);
      }else drawPage(viewContext(canvas,p),p);
      thumbnailDirty.delete(id);
    }catch(error){if(valid()){thumbnailDirty.delete(id);console.warn('Page thumbnail:',error.message);}}
    finally{thumbnailPainting=false;if(state.sidebarOpen&&[...thumbnailVisible].some(id=>thumbnailDirty.has(id)))queueThumbnailPreview();}
  }
  function renderThumbs(force=false,changedPage=page()?.id){
    thumbnailsDirty=true;
    if(changedPage)thumbnailDirty.add(changedPage);
    if(!state.sidebarOpen)return;
    clearTimeout(thumbnailTimer);
    if(!force){thumbnailTimer=setTimeout(()=>renderThumbs(true),720);return;}
    if(thumbnailBusy()){thumbnailTimer=setTimeout(()=>renderThumbs(true),180);return;}
    const n=notebook();if(!n)return;
    const root=$('thumbList'),order=JSON.stringify(n.pages.map(p=>p.id));
    if(thumbnailBook!==n.id||thumbnailAccount!==workspaceId||thumbnailOrder!==order){
      pauseThumbnailPreviews();thumbnailCards.clear();thumbnailDirty.clear();
      thumbnailBook=n.id;thumbnailAccount=workspaceId;thumbnailOrder=order;
      root.innerHTML=n.pages.map((p,i)=>{
        const d=viewDimensions(p);
        return `<div class="page-thumb ${i===state.pageIndex?'active':''}" data-page="${i}" data-thumbnail-page="${safe(p.id)}"><div class="thumb-canvas-wrap" style="height:${Math.round(125*d.height/d.width)}px"><canvas width="1" height="1" data-preview="${i}" aria-hidden="true"></canvas></div><div class="thumb-meta">Page ${i+1}<button data-remove-page="${safe(p.id)}" class="thumb-actions" title="Delete page ${i+1}" aria-label="Delete page ${i+1}" ${n.pages.length===1?'disabled':''}>${icon('trash')}</button></div></div>`;
      }).join('');
      for(const card of root.querySelectorAll('[data-thumbnail-page]')){
        const p=n.pages[Number(card.dataset.page)];thumbnailCards.set(p.id,{card,canvas:card.querySelector('canvas'),wrap:card.querySelector('.thumb-canvas-wrap'),page:p});thumbnailDirty.add(p.id);
      }
    }
    if(!thumbnailObserver)thumbnailObserver=new IntersectionObserver(entries=>{
      for(const entry of entries){
        const id=entry.target.dataset.thumbnailPage,record=thumbnailCards.get(id);if(record?.card!==entry.target)continue;
        if(entry.isIntersecting)thumbnailVisible.add(id);
        else{thumbnailVisible.delete(id);record.canvas.width=record.canvas.height=1;thumbnailDirty.add(id);}
      }
      queueThumbnailPreview();
    },{root,rootMargin:'140px'});
    for(const p of n.pages){
      const record=thumbnailCards.get(p.id);
      if(record.page!==p){record.page=p;thumbnailDirty.add(p.id);}
      const dimensions=viewDimensions(p),height=`${Math.round(125*dimensions.height/dimensions.width)}px`;
      if(record.wrap.style.height!==height){record.wrap.style.height=height;thumbnailDirty.add(p.id);}
      const current=p.id===page()?.id;record.card.classList.toggle('active',current);record.card.setAttribute('aria-current',current?'page':'false');
      thumbnailObserver.observe(record.card);
    }
    thumbnailsDirty=false;queueThumbnailPreview();
  }
  function availablePageWidth(){
    const scroller=$('pageScroller'),minimum=$('editorView').classList.contains('has-study-pane')?96:250;
    return Math.max(minimum,scroller.clientWidth-32);
  }
  function pageBaseWidth(){return Math.min(pageTurn%180?H:W,availablePageWidth());}
  function resizePage(skipRender=false){if($('editorView').hidden)return;if(!skipRender)syncPageGeometry();const width=Math.round(pageBaseWidth()*state.zoom)*(pageTurn%180?W/H:1);$('pageShell').style.width=`${width}px`;window.WindsPageStack.resize(state.zoom);$('zoomValue').textContent=`${Math.round(state.zoom*100)}%`;globalThis.WindsStudy?.syncNotesZoom(state.zoom);if(!skipRender)renderCanvas();}
  function setZoom(value){
    if(!Number.isFinite(value))return;
    if(!imageCropSession)finishActiveStroke();
    state.zoom=Math.min(8,Math.max(.35,Math.round(value*100)/100));
    adjustInkResolution();resizePage();
  }
  function changeZoom(amount){setZoom(state.zoom+amount);}

  function setOrientation(orientation){
    finishActiveStroke();if(state.pendingInteractions){setTimeout(()=>setOrientation(orientation),100);return;}
    if(!page() || !ORIENTATIONS[orientation] || page().background)return;
    finishActiveStroke();composeInkNow();commitText();
    const p=page(),previous=pageDimensions(p),next=ORIENTATIONS[orientation];
    if(previous.width===next.width&&previous.height===next.height)return;
    const factor=Math.min(next.width/previous.width,next.height/previous.height);
    const ox=(next.width-previous.width*factor)/2,oy=(next.height-previous.height*factor)/2;
    if(p.items.length)remember();
    for(const item of p.items){
      if(item.type==='stroke'){
        item.points=item.points.map(([x,y,pressure])=>[x*factor+ox,y*factor+oy,pressure]);
        item.size*=factor;
      }else{
        item.x=item.x*factor+ox;item.y=item.y*factor+oy;
        if(item.w!=null)item.w*=factor;
        if(item.h!=null)item.h*=factor;
        if(item.size!=null)item.size*=factor;
      }
    }
    p.orientation=orientation;state.selected=-1;
    syncPageGeometry();resizePage(true);renderEditor();renderThumbs();
    scheduleSave();closeMenus();
    requestAnimationFrame(()=>{$('editorToolbar').scrollLeft=0;updateToolbarArrows();});
    toast(orientation==='landscape'?'Landscape page selected':'Portrait page selected');
  }
  function setTool(tool,{inkOnly=false,repaint=true}={}){
    cancelShapeSnaps();
    state.panMotion?.stop();
    state.followPageLinks=false;
    if(boundaryFillSession)cancelBoundaryFill();
    finishActiveStroke();composeInkNow();commitText();state.tool=tool;state.selected=-1;state.draft=null;
    globalThis.WindsPdfInk?.toolChanged();
    if(tool==='eraser')state.eraserInkOnly=inkOnly;
    if(CREATIVE.isShapeKind(tool))syncShapeTrigger(tool);
    document.querySelectorAll('[data-tool]').forEach(b=>{const active=b.dataset.tool===tool;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));});
    $('inkCanvas').classList.toggle('cursor-eraser',tool==='eraser');
    $('inkCanvas').classList.toggle('cursor-select',tool==='select');
    $('inkCanvas').classList.toggle('cursor-text',tool==='text');
    $('inkCanvas').classList.toggle('cursor-pan',tool==='pan');$('inkCanvas').classList.toggle('cursor-area',tool==='area');
    groupSelection=null;configureSize();globalThis.WindsToolbarUI?.syncActive();
    if(repaint)renderCanvas();if(tool==='eraser')prepareEraserPreview(true);else eraserPreview?.releaseCache();
  }
  /* All figures share one toolbar button (like Fill): the button draws the
   * current shape and its ⌄ opens the shape picker. The last choice is kept. */
  const SHAPE_PREFERENCE_KEY='winds-notes-shape-v1';
  function buildShapePicker(){
    const choices=groups=>groups.map(({label,shapes})=>`
      <div class="shape-category" role="group" aria-label="${safe(label)}">
        <div class="shape-category-title" aria-hidden="true">${safe(label)}</div>
        <div class="shape-grid">${Object.entries(shapes).map(([kind,name])=>`
          <button type="button" role="menuitemradio" aria-checked="false" data-shape="${kind}">
            <span class="shape-option-icon" aria-hidden="true">${icon(kind)}</span><span>${name}</span>
          </button>`).join('')}</div>
      </div>`).join('');
    $('shapeChoices').innerHTML=choices(CREATIVE.SHAPE_GROUPS);
    $('mathShapeChoices').innerHTML=choices(CREATIVE.MATH_SHAPE_GROUPS);
  }
  function syncShapeTrigger(kind){
    const trigger=$('shapeToolBtn');if(!trigger)return;
    if(trigger.dataset.tool!==kind||trigger.dataset.rendered!==kind){
      trigger.dataset.tool=kind;trigger.dataset.rendered=kind;
      trigger.innerHTML=`<span class="shape-current-icon" aria-hidden="true">${icon(kind)}</span><span class="shape-tool-label">Shapes</span>`;
    }
    const name=CREATIVE.SHAPE_NAMES[kind];
    trigger.setAttribute('aria-label',`Shapes · ${name}`);trigger.title=`Shapes · ${name} (R)`;
    document.querySelectorAll('.shape-menu [data-shape]').forEach(button=>button.setAttribute('aria-checked',String(button.dataset.shape===kind)));
  }
  function chooseShape(kind){
    if(!CREATIVE.isShapeKind(kind))return;
    try{localStorage.setItem(SHAPE_PREFERENCE_KEY,kind);}catch{}
    closeMenus();setTool(kind);
  }
  function restoreShapePreference(){
    let saved=null;try{saved=localStorage.getItem(SHAPE_PREFERENCE_KEY);}catch{}
    syncShapeTrigger(CREATIVE.isShapeKind(saved)?saved:'rectangle');
  }
  let boundaryFillSession=null;
  function cancelBoundaryFill(restore=false){
    const session=boundaryFillSession;boundaryFillSession=null;
    globalThis.WindsBoundaryFill?.setActive(false);globalThis.WindsBoundaryFill?.setSelected?.(false);
    $('activeFillColor')?.setAttribute('hidden','');
    $('fillClosedArea')?.replaceChildren(document.createTextNode('Use Fill tool'));
    $('shapeFillBtn').setAttribute('aria-pressed','false');
    syncColorControls();syncFillControls();
    $('inkCanvas').classList.remove('cursor-fill','cursor-color-picker');$('fillClosedArea')?.setAttribute('aria-pressed','false');
    for(const id of ['pickPageColor','pickFillColor'])$(id)?.setAttribute('aria-pressed','false');
    $('shapeFillBtn').classList.remove('boundary-fill-active');
    if(restore&&session&&state.tool==='pan')setTool(session.previousTool);
  }
  function armBoundaryFill(){
    if(boundaryFillSession){closeMenus();return;}
    if(!page()||!globalThis.WindsBoundaryFill)return;
    const previousTool=state.tool;setTool('pan');closeMenus();
    boundaryFillSession={previousTool,scope:clipboardContext(),version:saveVersion,color:state.shapeFillColor,opacity:state.shapeFillOpacity,pointers:new Set(),tap:null,pending:false};
    globalThis.WindsBoundaryFill.setSelected?.(true);globalThis.WindsBoundaryFill.setActive(false);
    document.querySelectorAll('[data-tool]').forEach(button=>{button.classList.remove('active');button.setAttribute('aria-pressed','false');});
    $('activeFillColor')?.removeAttribute('hidden');$('fillClosedArea').textContent='Continue filling';
    $('shapeFillBtn').setAttribute('aria-pressed','true');syncColorControls();syncFillControls();
    $('inkCanvas').classList.add('cursor-fill');$('fillClosedArea').setAttribute('aria-pressed','true');
    $('shapeFillBtn').classList.add('boundary-fill-active');
    toast('Fill selected · tap closed areas. Use toolbar colors to change color.');
  }
  function armColorPicker(fill=false){
    if(!page()||$('editorView').hidden)return;
    if(boundaryFillSession?.pending){toast('Let the current fill finish, then pick a color.');return;}
    const useFill=fill||Boolean(boundaryFillSession),tool=state.tool;
    armBoundaryFill();if(!boundaryFillSession)return;
    boundaryFillSession.pickColor={fill:useFill,tool};
    $('inkCanvas').classList.add('cursor-color-picker');
    for(const id of ['pickPageColor','pickFillColor'])$(id)?.setAttribute('aria-pressed','true');
    toast('Pick color · tap a color on the writing page. Escape cancels.');
  }
  function sampleCanvasColor(canvas,x,y){
    if(!canvas?.width||!canvas.height)throw Error('The page is not ready. Try again.');
    const px=Math.max(0,Math.min(canvas.width-1,Math.floor(x*canvas.width))),py=Math.max(0,Math.min(canvas.height-1,Math.floor(y*canvas.height)));
    const rgba=canvas.getContext('2d').getImageData(px,py,1,1).data,alpha=rgba[3]/255;
    return '#'+[0,1,2].map(i=>Math.round(rgba[i]*alpha+255*(1-alpha)).toString(16).padStart(2,'0')).join('');
  }
  async function applyBoundaryFill(session,point){
    let surface,output;
    const check=()=>{
      if(boundaryFillSession!==session||!clipboardMatches(session.scope)||saveVersion!==session.version||$('editorView').hidden)throw Error('The page changed. Choose Fill and try again.');
    };
    const fillBusy=()=>Boolean(state.drag||state.pinch||state.editingText||session.pointers?.size||state.pendingInteractions||imageCropSession);
    let yieldedAt=Date.now();
    const pause=async(force=false)=>{
      check();
      if(force||fillBusy()||Date.now()-yieldedAt>=6){
        await delay(0);check();
        while(fillBusy()){await delay(16);check();}
        yieldedAt=Date.now();
      }
    };
    try{
      await pause(true);
      const target=page(),dimensions=pageDimensions(target);
      if(!session.pickColor&&globalThis.WindsLayers?.canDraw(target)===false)throw Error('Choose an unlocked, visible layer before filling.');
      if(session.pickColor){
        const choice=session.pickColor;
        const [x,y]=globalThis.WindsPdfText.turnPoint(point.x/dimensions.width,point.y/dimensions.height,pageTurn);
        const color=sampleCanvasColor($('pageCanvas'),x,y);
        delete session.pickColor;session.queue=[];
        $('inkCanvas').classList.remove('cursor-color-picker');
        for(const id of ['pickPageColor','pickFillColor'])$(id)?.setAttribute('aria-pressed','false');
        if(choice.fill)setFillOptions({color,opacity:1});
        else{cancelBoundaryFill();setTool(choice.tool);setColor(color);}
        toast(`Picked ${color.toUpperCase()} · ${choice.fill?'continue filling':'ink color selected'}`);return;
      }
      surface=document.createElement('canvas');surface.width=surface.height=1;
      const ctx=surface.getContext('2d',{willReadFrequently:true});
      if(!ctx)throw Error('Not enough canvas memory. Close another notebook tab and try again.');
      // Editable paths retain their geometry and color after a fill.
      const candidates=globalThis.WindsLayers?.ordered(target)||target.items;
      for(let i=candidates.length-1;i>=0;i--){
        // Yield for elapsed work, rather than adding a timer for every 32
        // tiny circles. Large coloring grids should not pay dozens of delays.
        if(i%32===0&&Date.now()-yieldedAt>=6){await pause();yieldedAt=Date.now();}
        const item=candidates[i];if(item.tracingReference||globalThis.WindsLayers?.editable(target,item)===false)continue;
        if(item.type==='image'&&item.colorByNumber&&!item.crop&&!item.erasures?.length){
          const local=CREATIVE.objectPoint(item,point,true),numbers=globalThis.WindsColorNumber;
          const color=numbers?.paletteAt(item.colorByNumber,(local.x-item.x)*numbers.WIDTH/item.w,(local.y-item.y)*numbers.HEIGHT/item.h);
          if(color){setFillOptions({color,opacity:1});toast('Color selected · fill circles with this number');return;}
        }
        if(item.type==='sticker'&&item.artwork&&!CREATIVE.erasedAt(item,itemBounds(item),point)){
          const local=CREATIVE.objectPoint(item,point,true),scale=64/(item.size||78);
          const region=globalThis.WindsSvgStickers?.regionAt(ctx,item.artwork,(local.x-item.x)*scale,(local.y-item.y)*scale);
          if(region){
            const colors={...item.stickerColors};
            if((colors[region.index]||region.fill)!==session.color){
              if(region.fill===session.color)delete colors[region.index];else colors[region.index]=session.color;
              editFillProperties(item,{stickerColors:Object.keys(colors).length?colors:undefined});
              delete session.surfaceCache;
              scheduleSave();renderThumbs();paintFillRegion(rotationPaintBounds(item));
            }
            toast('Sticker region colored');return;
          }
        }
        if(item.type!=='shape'||!CREATIVE.isFillableShape(item.kind)||item.erasures?.length)continue;
        const local=CREATIVE.objectPoint(item,point,true);
        if(local.x<Math.min(item.x,item.x+item.w)||local.x>Math.max(item.x,item.x+item.w)||local.y<Math.min(item.y,item.y+item.h)||local.y>Math.max(item.y,item.y+item.h))continue;
        CREATIVE.shapePath(ctx,item);
        if(ctx.isPointInPath(local.x,local.y)){
          if(item.fillColor!==session.color||item.fillOpacity!==session.opacity){
            editFillProperties(item,{fillColor:session.color,fillOpacity:session.opacity});delete session.surfaceCache;
            scheduleSave();renderThumbs();paintFillRegion(rotationPaintBounds(item));
          }
          toast('Closed shape filled · Fill remains selected');return;
        }
      }
      // Notebook ruling and PDF backgrounds are not barriers. Color stays below ink.
      let cache=session.surfaceCache;
      if(!cache||cache.page!==target||cache.version!==saveVersion||cache.width!==dimensions.width||cache.height!==dimensions.height){
        surface.width=dimensions.width;surface.height=dimensions.height;
        for(let i=0;i<candidates.length;i++){
          await pause();
          const item=candidates[i];if(item.boundaryFill||item.tracingReference||globalThis.WindsLayers?.info(target,item).visible===false)continue;
          if(item.type==='image'){
            let image=imageCache.get(item.src);
            if(!image){image=new Image();image.src=item.src;imageCache.set(item.src,image);}
            if(!image.complete||!image.naturalWidth)await image.decode();
            await pause();
          }
          drawItem(ctx,item);
        }
        await pause();
        cache=session.surfaceCache={page:target,version:saveVersion,width:surface.width,height:surface.height,pixels:ctx.getImageData(0,0,surface.width,surface.height).data,regions:[]};
      }
      const px=Math.floor(point.x),py=Math.floor(point.y);
      if(px>=0&&py>=0&&px<cache.width&&py<cache.height&&cache.pixels[(py*cache.width+px)*4+3]>=12)throw Error('Tap inside the boundary, away from its line.');
      let region=cache.regions.find(record=>{const a=record.area,x=px-a.x,y=py-a.y;return x>=0&&y>=0&&x<a.w&&y<a.h&&a.mask[y*a.w+x]===1;});
      const area=region?.area||await globalThis.WindsBoundaryFill.region(cache.pixels,cache.width,cache.height,point.x,point.y,pause);
      if(!region){region={area};cache.regions.unshift(region);while(cache.regions.length>8||cache.regions.reduce((n,r)=>n+r.area.mask.length,0)>2000000)cache.regions.pop();}
      const rgba=await globalThis.WindsBoundaryFill.colorize(area,session.color,session.opacity,pause);
      output=document.createElement('canvas');output.width=area.w;output.height=area.h;
      const layer=output.getContext('2d',{willReadFrequently:true});
      if(!layer)throw Error('Not enough canvas memory to fill this area.');
      // Recolor a previous fill of this exact region rather than stacking colors.
      let previous=target.items.find(item=>item.id===region.itemId&&item.src===region.src&&!item.rotation&&!item.crop&&!item.erasures?.length&&item.x===area.x&&item.y===area.y&&item.w===area.w&&item.h===area.h);
      for(const item of previous?[]:target.items){
        if(!item.boundaryFill||globalThis.WindsLayers?.editable(target,item)===false||item.rotation||item.crop||item.erasures?.length||item.x!==area.x||item.y!==area.y||item.w!==area.w||item.h!==area.h)continue;
        const image=new Image();image.src=item.src;await image.decode();await pause();
        layer.clearRect(0,0,area.w,area.h);layer.drawImage(image,0,0);
        if(await globalThis.WindsBoundaryFill.sameMask(area,layer.getImageData(0,0,area.w,area.h).data,pause)){previous=item;break;}
      }
      const data=layer.createImageData(area.w,area.h);data.data.set(rgba);layer.putImageData(data,0,0);
      const src=output.toDataURL('image/png'),image=new Image();image.src=src;await image.decode();await pause();
      if(!previous||previous.src!==src){
        let changed;
        if(previous){changed={...previous,src};rememberFillObject(previous,changed,target.items.indexOf(previous));imageCache.delete(previous.src);previous.src=src;}
        else{
          const item={id:uid(),type:'image',boundaryFill:true,x:area.x,y:area.y,w:area.w,h:area.h,src};
          globalThis.WindsLayers?.assign(item,target);
          const index=target.items.findIndex(item=>!item.boundaryFill&&!item.tracingReference);
          const at=index<0?target.items.length:index;rememberFillObject(null,item,at);target.items.splice(at,0,item);changed=item;
        }
        imageCache.set(src,image);scheduleSave();renderThumbs();
        cache.version=saveVersion;region.itemId=changed.id;region.src=src;paintFillRegion(rotationPaintBounds(changed));
      }
      toast('Closed area filled · tap another section or change color');
    }catch(error){
      if(boundaryFillSession===session){
        if(saveVersion!==session.version)session.queue=[];
        if(!clipboardMatches(session.scope)||$('editorView').hidden)cancelBoundaryFill(true);
        toast(error.message||'This area could not be filled.');
      }
    }finally{
      if(boundaryFillSession===session){
        session.pending=false;session.version=saveVersion;
        const next=session.queue?.shift();
        if(next)queueBoundaryFill(session,next);else globalThis.WindsBoundaryFill.setActive(false);
      }
      if(surface)surface.width=surface.height=1;
      if(output)output.width=output.height=1;
    }
  }
  function bindBoundaryFill(){
    let button=$('fillClosedArea');
    if(!button){button=document.createElement('button');button.id='fillClosedArea';button.type='button';button.textContent='Use Fill tool';button.setAttribute('aria-pressed','false');$('fillMenu').append(button);}
    button.disabled=!globalThis.WindsBoundaryFill;button.onclick=armBoundaryFill;
    $('shapeFillBtn').removeAttribute('aria-expanded');
    if(!$('fillSettingsBtn')){
      const settings=document.createElement('button');settings.type='button';settings.id='fillSettingsBtn';settings.className='tool-button fill-settings-trigger';settings.textContent='⌄';settings.setAttribute('aria-label','Fill settings and coloring pages');settings.setAttribute('aria-expanded','false');$('shapeFillBtn').after(settings);
    }
    if(!$('activeFillColor')){
      const input=document.createElement('input');input.type='color';input.id='activeFillColor';input.className='active-fill-color';input.hidden=true;input.setAttribute('aria-label','Current fill color');$('fillSettingsBtn').after(input);
    }
    const canvas=$('inkCanvas');
    // Observe taps only. Existing Pencil, touch suppression and pinch handlers
    // retain their events; flood fill runs on a later task after input is idle.
    canvas.addEventListener('pointerdown',event=>{
      const session=boundaryFillSession;if(!session||event.pointerType==='mouse'&&event.button!==0)return;
      if(event.pointerType==='touch'&&session.tap?.pointerType==='pen')return;
      if(event.pointerType==='pen')session.pointers.clear();
      session.pointers.add(event.pointerId);
      if(session.pointers.size===1)session.tap={id:event.pointerId,pointerType:event.pointerType,x:event.clientX,y:event.clientY,valid:true};
      else if(session.tap)session.tap.valid=false;
    },{capture:true,passive:true});
    canvas.addEventListener('pointermove',event=>{
      const tap=boundaryFillSession?.tap;
      if(tap?.id===event.pointerId&&Math.hypot(event.clientX-tap.x,event.clientY-tap.y)>6)tap.valid=false;
    },{capture:true,passive:true});
    canvas.addEventListener('pointerup',event=>{
      const session=boundaryFillSession;if(!session)return;session.pointers.delete(event.pointerId);
      const tap=session.tap;
      if(!tap?.valid||tap.id!==event.pointerId||session.pointers.size||Math.hypot(event.clientX-tap.x,event.clientY-tap.y)>6)return;
      const location=point(event,canvas.getBoundingClientRect());
      session.tap=null;
      queueBoundaryFill(session,{point:location,scope:clipboardContext(),color:state.shapeFillColor,opacity:state.shapeFillOpacity});
    },{capture:true,passive:true});
    canvas.addEventListener('pointercancel',event=>{const session=boundaryFillSession;if(session){session.pointers.delete(event.pointerId);if(session.tap?.id===event.pointerId)session.tap.valid=false;}},{capture:true,passive:true});
    document.addEventListener('keydown',event=>{if(event.key==='Escape'&&boundaryFillSession)cancelBoundaryFill(true);});
  }
  function queueBoundaryFill(session,request){
    if(boundaryFillSession!==session)return;
    if(session.pending){
      session.queue=session.queue||[];
      if(session.queue.length<32)session.queue.push(request);
      return;
    }
    session.scope=request.scope;session.version=saveVersion;session.color=request.color;session.opacity=request.opacity;session.pending=true;
    globalThis.WindsBoundaryFill.setActive(true);
    setTimeout(()=>applyBoundaryFill(session,request.point),0);
  }
  function applyFillToSelected(){
    const item=page()?.items[state.selected];
    if(!item || item.type!=='shape'||globalThis.WindsLayers?.editable(page(),item)===false)return false;
    const fillable=CREATIVE.isFillableShape(item.kind);
    const fill=fillable&&state.shapeFillEnabled?state.shapeFillColor:null;
    const options={fillColor:fill,fillOpacity:state.shapeFillOpacity,
      color:state.shapeOutlineColor,size:state.shapeOutlineSize,strokeStyle:CREATIVE.shapeStrokeStyle(item.kind,state.shapeOutlineStyle)};
    if(Object.entries(options).every(([key,value])=>(item[key]??(key==='strokeStyle'?'solid':null))===value))return true;
    remember();Object.assign(item,options);
    renderCanvas();scheduleSave();renderThumbs();return true;
  }
  function syncFillControls(){
    $('shapeFillEnabled').checked=state.shapeFillEnabled;
    $('shapeFillColor').value=state.shapeFillColor;
    $('shapeFillOpacity').value=String(Math.round(state.shapeFillOpacity*100));
    $('shapeFillOpacityLabel').textContent=`${Math.round(state.shapeFillOpacity*100)}%`;
    $('shapeOutlineColor').value=state.shapeOutlineColor;
    $('shapeOutlineSize').value=String(state.shapeOutlineSize);
    $('shapeOutlineSizeLabel').textContent=String(state.shapeOutlineSize);
    if(CREATIVE.isShapeKind(state.tool))syncToolbarWidth();
    const shape=page()?.items[state.selected];
    $('shapeOutlineStyle').value=CREATIVE.shapeStrokeStyle(shape?.type==='shape'?shape.kind:state.tool,state.shapeOutlineStyle);
    $('shapeFillBtn').classList.toggle('has-fill',state.shapeFillEnabled||Boolean(boundaryFillSession));
    $('shapeFillBtn').style.setProperty('--active-fill',state.shapeFillEnabled||boundaryFillSession?state.shapeFillColor:'transparent');
    if($('activeFillColor'))$('activeFillColor').value=state.shapeFillColor;
    if(boundaryFillSession)syncColorControls();
    document.querySelectorAll('[data-fill-color]').forEach(b=>b.classList.toggle('selected',b.dataset.fillColor===state.shapeFillColor));
  }
  function setFillOptions({enabled=state.shapeFillEnabled,color=state.shapeFillColor,
    opacity=state.shapeFillOpacity,outlineColor=state.shapeOutlineColor,
    outlineSize=state.shapeOutlineSize,outlineStyle=state.shapeOutlineStyle}={}){
    if(boundaryFillSession?.pickColor){
      delete boundaryFillSession.pickColor;$('inkCanvas').classList.remove('cursor-color-picker');
      for(const id of ['pickPageColor','pickFillColor'])$(id)?.setAttribute('aria-pressed','false');
    }
    state.shapeFillEnabled=!!enabled;
    if(/^#[0-9a-f]{6}$/i.test(color))state.shapeFillColor=color;
    state.shapeFillOpacity=Math.max(.05,Math.min(1,Number(opacity)||1));
    if(/^#[0-9a-f]{6}$/i.test(outlineColor)){
      if(outlineColor!==state.shapeOutlineColor){state.color=outlineColor;CREATIVE.prepareArtistColor(outlineColor,state.artistGrade);}
      state.shapeOutlineColor=outlineColor;
    }
    state.shapeOutlineSize=Math.max(.5,Math.min(32,Number(outlineSize)||3));
    if(CREATIVE.STROKE_STYLES.has(outlineStyle))state.shapeOutlineStyle=outlineStyle;
    syncFillControls();syncColorControls();
  }
  function showFillMenu(e){
    e.stopPropagation();
    const item=page()?.items[state.selected];
    const kind=item?.type==='shape'?item.kind:state.tool;
    if(item?.type==='shape'){
      setFillOptions({enabled:!!item.fillColor,color:item.fillColor||state.shapeFillColor,
        opacity:item.fillOpacity??1,outlineColor:item.color||state.shapeOutlineColor,
        outlineSize:item.size||state.shapeOutlineSize,
        outlineStyle:item.strokeStyle||'solid'});
    }
    $('shapeOutlineStyle').querySelector('option[value="none"]').disabled=CREATIVE.isMathShape(kind);
    toggleMenu('fillSettingsBtn','fillMenu');
  }
  function setArtistGrade(grade){
    if(!Object.hasOwn(CREATIVE.PENCIL_GRADES,grade))return;
    state.artistGrade=grade;state.artistGroup=CREATIVE.ARTIST_MATERIALS[grade].group;
    $('artistGradeBadge').textContent=grade;
    $('artistBtn').title=`Artist Studio · ${grade}`;
    CREATIVE.prepareArtistColor(state.color,grade);setTool('artist');closeMenus();
    toast(`${grade} artist tool selected`);
  }
  function buildArtistLibrary(){
    const list=$('artistGradeList');
    const collections=$('artistCollections');
    for(const [group,label] of Object.entries(CREATIVE.ARTIST_COLLECTIONS)){
      const button=document.createElement('button');button.type='button';button.dataset.artistGroup=group;
      button.textContent=label;button.setAttribute('aria-pressed',String(group===state.artistGroup));collections.append(button);
    }
    for(const [grade,material] of Object.entries(CREATIVE.ARTIST_MATERIALS)){
      const button=document.createElement('button');button.type='button';button.dataset.grade=grade;
      const title=document.createElement('b');title.textContent=grade;
      const description=document.createElement('span');description.textContent=material.description;
      const canvas=document.createElement('canvas');canvas.className='graphite-sample';canvas.width=280;canvas.height=52;canvas.dataset.artistPreview=grade;canvas.setAttribute('aria-hidden','true');
      button.append(title,description,canvas);list.append(button);
    }
  }
  function renderArtistPreviews(){
    const material=CREATIVE.ARTIST_MATERIALS[state.artistGrade];
    $('artistMaterialName').textContent=state.artistGrade;$('artistMaterialDetail').textContent=material.detail;
    $('artistSize').value=state.size;$('artistSizeValue').textContent=String(state.size);
    $('artistFlow').value=Math.round(state.artistFlow*100);$('artistFlowValue').textContent=`${Math.round(state.artistFlow*100)}%`;
    const words=$('artistSearch').value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    $('artistCollections').querySelectorAll('button').forEach(button=>button.setAttribute('aria-pressed',String(!words.length&&button.dataset.artistGroup===state.artistGroup)));
    let shown=0;
    $('artistGradeList').querySelectorAll('button').forEach(button=>{
      const selected=button.dataset.grade===state.artistGrade;
      const {group,description,detail}=CREATIVE.ARTIST_MATERIALS[button.dataset.grade];
      const label=`${button.dataset.grade} ${group} ${description} ${detail}`.toLowerCase();
      button.hidden=words.length?!words.every(word=>label.includes(word)):group!==state.artistGroup;
      if(!button.hidden)shown++;
      button.classList.toggle('selected',selected);button.setAttribute('aria-pressed',String(selected));
    });
    $('artistNoResults').hidden=shown>0;
    function sample(canvas,grade,large){
      const ctx=canvas.getContext('2d'),w=canvas.width/2,h=canvas.height/2;
      ctx.setTransform(2,0,0,2,0,0);ctx.clearRect(0,0,w,h);
      const points=Array.from({length:49},(_,i)=>{
        const t=i/48;return [12+(w-24)*t,h/2+(large?6:3)*Math.sin(t*Math.PI*2),.04+.96*t];
      });
      const desiredSize=large?state.size:CREATIVE.PENCIL_GRADES[grade].texture?7:4.5;
      const size=Math.min(desiredSize,(h-(large?14:7))/CREATIVE.pencilWidth({grade,size:1},1));
      CREATIVE.drawArtistStroke(ctx,{tool:'artist',grade,color:state.color,size,flow:large?state.artistFlow:1,points});
    }
    $('artistGradeList').querySelectorAll('canvas').forEach(canvas=>{
      if(canvas.parentElement.hidden||canvas.dataset.previewColor===state.color)return;
      sample(canvas,canvas.dataset.artistPreview,false);canvas.dataset.previewColor=state.color;
    });
    sample($('artistActivePreview'),state.artistGrade,true);
  }
  let selectedColorEdit=null,selectedColorTimer=0;
  function colorPatch(item,color){
    if(!item||!['stroke','shape','text','vector','graph'].includes(item.type))return null;
    return item.type==='shape'&&item.strokeStyle==='none'&&item.fillColor?{fillColor:color}:{color};
  }
  function objectColor(item){return item?.type==='shape'&&item.strokeStyle==='none'&&item.fillColor?item.fillColor:item?.color;}
  function colorSelection(){return ['select','area'].includes(state.tool)?selectionItems().filter(item=>colorPatch(item,state.color)):[];}
  function queueSelectedColor(color,continuous=false){
    const items=colorSelection();if(!items.length)return;
    clearTimeout(selectedColorTimer);
    const edit={color,items,page:page(),scope:clipboardContext()};selectedColorEdit=edit;state.colorAdjustment=edit;
    const apply=()=>{
      if(selectedColorEdit!==edit)return;
      const current=colorSelection();
      if(!clipboardMatches(edit.scope)||page()!==edit.page||$('editorView').hidden||current.length!==items.length||items.some((item,index)=>current[index]!==item)){
        selectedColorEdit=null;state.colorAdjustment=null;syncColorControls();return;
      }
      if(inputBusy()||state.pendingInteractions||!clipboardEnabled()||globalThis.WindsPageStack?.isScrolling?.()){selectedColorTimer=setTimeout(apply,80);return;}
      selectedColorEdit=null;state.colorAdjustment=null;
      const changes=[];
      for(const item of items){
        const patch=colorPatch(item,color),before={},after={};
        for(const [key,value] of Object.entries(patch))if(item[key]!==value){if(Object.hasOwn(item,key))before[key]=item[key];after[key]=value;}
        if(Object.keys(after).length)changes.push({kind:'properties',id:item.id,before,after});
      }
      if(!changes.length){syncColorControls();return;}
      const action=changes.length===1?changes[0]:{kind:'properties',changes};recordHistory(action);applyFillHistory(action,true,edit.page);
      eraserPreview?.invalidate();scheduleSave();if(items.length>1)selectGroup(items);renderCanvas();renderThumbs();globalThis.WindsStudy?.refreshReference?.();
    };
    // Coalesce the native color picker's continuous input into one undoable edit.
    selectedColorTimer=setTimeout(apply,continuous?64:0);
  }
  function syncColorControls(){
    const filling=Boolean(boundaryFillSession),selection=filling?[]:colorSelection(),selected=selection[0];
    const pending=selectedColorEdit?.page===page()?selectedColorEdit:null;
    const c=filling?state.shapeFillColor:pending?.color||objectColor(selected)||state.color;
    document.querySelectorAll('[data-color],[data-more-color]').forEach(button=>{
      const color=button.dataset.color||button.dataset.moreColor;
      const chosen=color?.toLowerCase()===c.toLowerCase();
      button.classList.toggle('selected',chosen);button.setAttribute('aria-pressed',String(chosen));
      button.setAttribute('aria-label',`Use ${filling?'fill':selected?'selected object':'ink'} color ${color}`);
    });
    $('colorPalette').setAttribute('aria-label',filling?'Fill colors':selected?'Selected object colors':'Ink colors');
    $('drawingSizeControl').hidden=filling||state.tool==='eraser';
    if(!filling&&state.tool!=='select'&&!CREATIVE.isShapeKind(state.tool))$('sizePreview').style.background=c;
    $('customColorInput').value=c;
    $('customColorBtn').style.setProperty('--chosen-color',c);
    $('customColorBtn').setAttribute('aria-label',filling?'More fill colors':'More ink colors');
    $('customColorInput').setAttribute('aria-label',filling?'Choose any fill color':'Choose any ink color');
    syncNumberColors(filling,c);
  }
  function setColor(c,{continuous=false}={}){
    if(!/^#[0-9a-f]{6}$/i.test(c))return;
    if(boundaryFillSession?.pickColor?.fill===false){const tool=boundaryFillSession.pickColor.tool;cancelBoundaryFill();setTool(tool);}
    if(boundaryFillSession){setFillOptions({color:c});return;}
    state.color=c;state.shapeOutlineColor=c;CREATIVE.prepareArtistColor(c,state.artistGrade);
    queueSelectedColor(c,continuous);syncFillControls();syncColorControls();
  }
  function syncNumberColors(filling,color){
    const numbers=globalThis.WindsColorNumber;if(!numbers)return;
    const palette=$('colorPalette');if(!palette)return;
    const marker=filling?page()?.items.find(item=>item.type==='image'&&item.colorByNumber):null;
    const design=marker&&numbers.DESIGNS.find(design=>design.id===marker.colorByNumber);
    for(const button of palette.querySelectorAll('[data-color]'))button.hidden=Boolean(design);
    for(let i=0;i<8;i++){
      let button=$('numberColor'+(i+1));
      if(!button&&!design)continue;
      if(!button){button=document.createElement('button');button.type='button';button.id='numberColor'+(i+1);button.className='color-button number-color-button';button.append(document.createElement('span'));palette.append(button);}
      button.hidden=!design;if(!design)continue;
      const value=design.palette[i],span=button.firstElementChild;
      button.dataset.numberColor=value;button.title=`Number ${i+1} · ${value.toUpperCase()}`;
      button.setAttribute('aria-label',`Use color ${value} for number ${i+1}`);
      const selected=value.toLowerCase()===color.toLowerCase();button.classList.toggle('selected',selected);button.setAttribute('aria-pressed',String(selected));
      const rgb=[1,3,5].map(start=>parseInt(value.slice(start,start+2),16));
      span.textContent=String(i+1);span.style.background=value;span.style.color=(rgb[0]*.299+rgb[1]*.587+rgb[2]*.114)>150?'#173044':'#ffffff';
    }
    if(design)palette.setAttribute('aria-label','Numbered fill colors');
  }
  function ensureStickerCollections(){
    const menu=$('emojiMenu');
    let collections=$('stickerCollections');
    if(!collections){
      collections=document.createElement('div');collections.id='stickerCollections';
      menu.insertBefore(collections,$('emojiSearch'));
    }
    if(!collections.children.length){
      collections.className='sticker-collections';collections.setAttribute('role','group');
      collections.setAttribute('aria-label','Sticker collections');
      for(const [id,label] of STICKER_COLLECTIONS){
        const button=document.createElement('button');button.type='button';button.dataset.stickerCollection=id;
        button.classList.toggle('sticker-subject',STICKER_SUBJECTS.some(([subject])=>subject===id));
        button.textContent=label;collections.append(button);
      }
    }
    if(!$('stickerCount')){
      const count=document.createElement('p');count.id='stickerCount';count.className='sticker-count';
      count.setAttribute('role','status');menu.insertBefore(count,$('emojiGrid'));
    }
  }
  function renderEmojiGrid(query){
    ensureStickerCollections();
    const words=String(query||'').trim().toLowerCase().split(/\s+/).filter(Boolean);
    const source=STICKER_COLLECTIONS.find(([id])=>id===stickerCollection)[2];
    const chosen=source.filter(([emoji,name,keywords=''])=>{
      const text=`${name} ${keywords} ${emoji}`.toLowerCase();
      return words.every(word=>text.includes(word));
    });
    $('stickerCollections').querySelectorAll('button').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.stickerCollection===stickerCollection)));
    $('stickerCount').textContent=`${chosen.length} sticker${chosen.length===1?'':'s'}`;
    $('emojiGrid').innerHTML=chosen.map(([emoji,name,,artwork])=>{
      const label=safe(name);
      return `<button type="button" class="emoji-cell${artwork?' illustrated-sticker':''}" data-sticker="${safe(artwork||emoji)}" title="${label}" aria-label="Insert ${label}">${artwork?SVG_STICKERS.markup(artwork):safe(emoji)}</button>`;
    }).join('')||'<p class="emoji-empty">No stickers found. Try another search or collection.</p>';
    $('emojiGrid').scrollTop=0;
  }
  function addSticker(key){
    if(!page()||state.pendingInteractions)return;
    if(globalThis.WindsLayers?.canDraw(page())===false){toast('Choose an unlocked, visible layer first.');return;}
    const illustrated=SVG_STICKERS?.catalog.find(sticker=>sticker.id===key);
    const emoji=illustrated?.emoji||ALL_STICKERS.find(([emoji])=>emoji===key)?.[0];
    if(!emoji)return;
    finishActiveStroke();commitText();composeInkNow();
    const scroller=$('pageScroller'),rect=$('pageCanvas').getBoundingClientRect();
    const viewport=scroller.getBoundingClientRect();
    const anchor=point({clientX:viewport.left+viewport.width*.5,clientY:viewport.top+viewport.height*.35},rect);
    const x=Math.max(56,Math.min(W-120,anchor.x-44));
    const y=Math.max(58,Math.min(H-110,anchor.y-44));
    const item={id:uid(),type:'sticker',emoji,x,y,size:Number($('stickerSize').value)||78,
      ...(illustrated?{artwork:illustrated.id}:{})};
    rememberAppend(item);page().items.push(item);
    setTool('select');state.selected=page().items.length-1;
    closeMenus();renderCanvas();renderThumbs();scheduleSave();toast('Sticker added · drag to move');
  }
  function configureSize(){
    syncToolbarWidth();syncEraserControls();
  }
  function widthTarget(){
    if(state.tool!=='select')return null;
    const item=editableSelection();
    return ['shape','stroke','vector','graph'].includes(item?.type)?item:null;
  }
  function strokeWidth(item){
    return item.type==='graph'?window.WindsGraph.curveWidth(item):item.size||3;
  }
  function syncToolbarWidth(){
    const target=widthTarget(),eraser=state.tool==='eraser',input=$('penSize');
    if(state.widthAdjustment&&state.widthAdjustment.item!==target)finishWidthAdjustment(false);
    const shape=CREATIVE.isShapeKind(state.tool);
    const label=target?'Selected stroke thickness':shape?'Shape outline width':eraser?'Eraser toolbar size':'Drawing width';
    const value=target?(state.widthAdjustment?.size??strokeWidth(target)):shape?state.shapeOutlineSize:eraser?state.eraserSize:state.size;
    const min=eraser?'4':target||shape?'0.5':'1',max=eraser?'128':'32',step=eraser?'1':'0.5';
    if(input.min!==min)input.min=min;
    if(input.max!==max)input.max=max;
    if(input.step!==step)input.step=step;
    if(!state.widthAdjustment&&Number(input.value)!==value)input.value=value;
    input.disabled=state.tool==='select'&&!target;
    input.setAttribute('aria-label',label);
    $('drawingSizeControl').hidden=eraser||Boolean(boundaryFillSession);
    $('drawingSizeControl').title=label;
    paintSize(value,target?.color||(shape?state.shapeOutlineColor:state.color));
  }
  function paintSize(value,color=state.color){
    $('sizeLabel').textContent=String(+value.toFixed(2));
    const diameter=Math.max(4,Math.min(value,19)),preview=$('sizePreview');
    preview.style.transform=`scale(${diameter/19})`;preview.style.background=color;
  }
  function updateSize(){
    const value=Number($('penSize').value);
    if(state.tool==='eraser'){setEraserSize(value);return;}
    if(state.tool==='select'){previewSelectedWidth(value);return;}
    if(CREATIVE.isShapeKind(state.tool)){setFillOptions({outlineSize:value});return;}
    state.size=value;paintSize(value);if(!$('artistMenu').hidden)renderArtistPreviews();
  }
  function widthPreviewItem(item,size){
    const next={...item,size};
    if(item.type==='stroke'&&item.erasures?.length){
      next.erasures=CREATIVE.reframeErasureMasks(item.erasures,itemBounds(item),itemBounds(next));
    }
    if(item.type==='shape'&&item.strokeStyle==='none')next.strokeStyle='solid';
    return next;
  }
  function previewSelectedWidth(size){
    const item=widthTarget();
    if(!item||!Number.isFinite(size)||!clipboardEnabled())return;
    const session=state.widthAdjustment??={item,page:page(),scope:clipboardContext(),kind:'resize',frame:0};
    if(session.item!==item||!clipboardMatches(session.scope))return;
    session.size=Math.max(.5,Math.min(32,size));paintSize(session.size,item.color);
    queueWidthPreview();
  }
  function queueWidthPreview(){
    const session=state.widthAdjustment;
    if(!session||session.frame)return;
    session.frame=requestAnimationFrame(()=>{
      session.frame=0;
      if(state.widthAdjustment!==session||!clipboardMatches(session.scope)||widthTarget()!==session.item||!clipboardEnabled())return;
      if(!session.prepared){
        session.prepared=true;
        session.renderer=prepareSelectionRenderer(session.page,session.item);
      }
      session.preview=widthPreviewItem(session.item,session.size);
      const ctx=$('pageCanvas').getContext('2d');
      ctx.setTransform(RENDER_SCALE,0,0,RENDER_SCALE,0,0);
      if(!session.renderer?.paint(ctx,session.preview,0,0,true))paintSelectionFallback(ctx,session);
      session.painted=true;
    });
  }
  function finishWidthAdjustment(commit){
    const session=state.widthAdjustment;
    if(!session)return;
    state.widthAdjustment=null;
    if(session.frame)cancelAnimationFrame(session.frame);
    session.renderer?.release();
    if(!clipboardMatches(session.scope))return;
    const item=session.item;
    if(commit&&widthTarget()===item&&clipboardEnabled()&&
      (session.size!==strokeWidth(item)||item.strokeStyle==='none')){
      remember();session.page.items[state.selected]=widthPreviewItem(item,session.size);
      scheduleSave();renderThumbs();renderCanvas();
    }else{
      syncToolbarWidth();
      if(session.painted)requestAnimationFrame(()=>{
        if(clipboardMatches(session.scope)&&!state.drag&&!state.pinch)renderCanvas();
      });
    }
  }
  function setEraserSize(value){
    const size=Number(value);if(!Number.isFinite(size)||String(value).trim()==='')return;
    state.eraserSize=Math.max(4,Math.min(128,Math.round(size)));
    if(state.tool==='eraser'){$('penSize').value=state.eraserSize;paintSize(state.eraserSize);}
    syncEraserControls();persistEraserPreferences();
  }
  function persistEraserPreferences(){try{localStorage.setItem('winds-notes-eraser-preferences-v1',JSON.stringify({size:state.eraserSize,inkOnly:state.eraserInkOnly}));}catch{}}
  function restoreInputPreferences(){
    try{const value=JSON.parse(localStorage.getItem('winds-notes-input-preferences-v1'));if(typeof value?.stylusOnly==='boolean'){state.penOnly=value.stylusOnly;state.stylusPreferenceChanged=true;}}catch{}
    $('pencilOnly').checked=state.penOnly;
  }
  function persistInputPreferences(){try{localStorage.setItem('winds-notes-input-preferences-v1',JSON.stringify({stylusOnly:state.penOnly}));}catch{}}
  function restoreEraserPreferences(){try{const value=JSON.parse(localStorage.getItem('winds-notes-eraser-preferences-v1'));if(value&&typeof value.size==='number'&&Number.isFinite(value.size))state.eraserSize=Math.max(4,Math.min(128,Math.round(value.size)));if(typeof value?.inkOnly==='boolean')state.eraserInkOnly=value.inkOnly;}catch{}}
  function syncEraserControls(){
    for(const id of ['eraserSize','eraserSizeNumber'])$(id).value=String(state.eraserSize);
    $('eraserSizeLabel').textContent=String(state.eraserSize);$('eraserBtn').dataset.size=String(state.eraserSize);
    $('eraserMode').value=state.eraserInkOnly?'ink':'all';
    $('eraserHelp').textContent=state.eraserInkOnly?'Erases only the brushed area of handwriting. Tap Eraser or choose All objects to include pasted text and images.':'Erases only the brushed area, including pasted text and images. PDF backgrounds stay fixed.';
    document.querySelectorAll('[data-eraser-size]').forEach(button=>button.setAttribute('aria-pressed',String(Number(button.dataset.eraserSize)===state.eraserSize)));
  }
  function historyForPage(){const key=page()?.id;if(!key)return null;if(!history.has(key))history.set(key,{undo:[],redo:[]});return history.get(key);}
  function recordHistory(action){
    const h=historyForPage();if(!h)return;
    h.undo.push(action);if(h.undo.length>70)h.undo.shift();h.redo=[];updateHistoryButtons();
  }
  function remember(){recordHistory({kind:'snapshot',items:clone(page().items)});}
  function editFillProperties(item,patch){
    const before={},after={};
    for(const [key,value] of Object.entries(patch)){
      if(Object.prototype.hasOwnProperty.call(item,key)&&item[key]!==undefined)before[key]=item[key];
      if(value!==undefined)after[key]=value;
    }
    recordHistory({kind:'properties',id:item.id,before:clone(before),after:clone(after)});
    for(const key of Object.keys(patch)){if(patch[key]===undefined)delete item[key];else item[key]=patch[key];}
  }
  function rememberFillObject(before,after,index){recordHistory({kind:'object',id:after.id,index,before:before?clone(before):null,after:clone(after)});}
  function applyFillHistory(action,forward,p=page()){
    globalThis.WindsLayers?.invalidate(p);
    if(action.changes){
      const bounds=action.changes.map(change=>applyFillHistory(change,forward,p)).filter(Boolean);
      if(!bounds.length)return null;
      let x=Infinity,y=Infinity,right=-Infinity,bottom=-Infinity;
      for(const b of bounds){x=Math.min(x,b.x);y=Math.min(y,b.y);right=Math.max(right,b.x+b.w);bottom=Math.max(bottom,b.y+b.h);}
      return {x,y,w:right-x,h:bottom-y};
    }
    const index=p.items.findIndex(item=>item.id===action.id),current=p.items[index],value=forward?action.after:action.before;
    if(action.kind==='properties'){
      if(!current)return null;
      for(const key of new Set([...Object.keys(action.before),...Object.keys(action.after)])){
        if(Object.prototype.hasOwnProperty.call(value,key))current[key]=clone(value[key]);else delete current[key];
      }
      return rotationPaintBounds(current);
    }
    const bounds=current&&value&&current.type!==value.type
      ?interactions.union([rotationPaintBounds(current),rotationPaintBounds(value)])
      :rotationPaintBounds(current||action.after);
    if(!value){if(index>=0)p.items.splice(index,1);}
    else if(index>=0)p.items[index]=clone(value);
    else p.items.splice(Math.min(action.index,p.items.length),0,clone(value));
    return bounds;
  }
  function rememberAppend(item){globalThis.WindsLayers?.assign(item,page());recordHistory({kind:'append',item:clone(item)});window.WindsLive?.append(notebook()?.id,page()?.id,item);if(globalThis.WindsLayers?.hasAbove(page(),[item]))queueArtLayerRepaint();}
  function undo(){
    cancelShapeSnaps();
    if(state.pendingInteractions){setTimeout(undo,100);return;}
    if(window.WindsPdfInk?.historyAction('undo'))return;
    finishWidthAdjustment(false);
    if(imageCropSession||state.drag?.kind==='rotate')finishActiveStroke();
    commitText();const h=historyForPage();if(!h?.undo.length)return;
    if(h.undo.at(-1).kind==='transfer'){applyTransferHistory(h.undo.at(-1),'undo');return;}
    const action=h.undo.pop();
    let fillBounds=null;
    if(action.kind==='artLayers'){globalThis.WindsLayers.restore(page(),action,false);h.redo.push(action);groupSelection=null;}
    else if(action.kind==='properties'||action.kind==='object'){fillBounds=applyFillHistory(action,false);h.redo.push(action);}
    else if(action.kind==='append'){
      const index=page().items.findIndex(i=>i.id===action.item.id);
      if(index>=0)page().items.splice(index,1);
      h.redo.push(action);
    }else{h.redo.push({kind:'snapshot',items:clone(page().items)});page().items=action.items;}
    state.selected=-1;if(fillBounds){paintFillRegion(fillBounds);renderThumbs();updateHistoryButtons();}else renderEditor();scheduleSave();artLayersUI?.refresh();
  }
  function redo(){
    cancelShapeSnaps();
    if(state.pendingInteractions){setTimeout(redo,100);return;}
    if(window.WindsPdfInk?.historyAction('redo'))return;
    finishWidthAdjustment(false);
    if(imageCropSession||state.drag?.kind==='rotate')finishActiveStroke();
    commitText();const h=historyForPage();if(!h?.redo.length)return;
    if(h.redo.at(-1).kind==='transfer'){applyTransferHistory(h.redo.at(-1),'redo');return;}
    const action=h.redo.pop();
    let fillBounds=null;
    if(action.kind==='artLayers'){globalThis.WindsLayers.restore(page(),action,true);h.undo.push(action);groupSelection=null;}
    else if(action.kind==='properties'||action.kind==='object'){fillBounds=applyFillHistory(action,true);h.undo.push(action);}
    else if(action.kind==='append'){page().items.push(clone(action.item));h.undo.push(action);}
    else{h.undo.push({kind:'snapshot',items:clone(page().items)});page().items=action.items;}
    state.selected=-1;if(fillBounds){paintFillRegion(fillBounds);renderThumbs();updateHistoryButtons();}else renderEditor();scheduleSave();artLayersUI?.refresh();
  }
  function updateHistoryButtons(){const h=window.WindsPdfInk?.historyState()||historyForPage();$('undoBtn').disabled=!h?.undo.length;$('redoBtn').disabled=!h?.redo.length;}
  function drawTemplate(ctx,kind,dimensions){
    const {width:PW,height:PH}=dimensions;
    ctx.fillStyle='#fff';ctx.fillRect(0,0,PW,PH);
    ctx.lineWidth=1;
    if(kind==='ruled'){
      ctx.strokeStyle='#e1e7f3';ctx.beginPath();for(let y=122;y<PH-55;y+=36){ctx.moveTo(0,y+.5);ctx.lineTo(PW,y+.5);}ctx.stroke();
      ctx.strokeStyle='#f2d8dd';ctx.beginPath();ctx.moveTo(73,0);ctx.lineTo(73,PH);ctx.stroke();
    }else if(kind==='grid'){
      ctx.strokeStyle='#e7eaf4';ctx.beginPath();for(let y=0;y<PH;y+=32){ctx.moveTo(0,y+.5);ctx.lineTo(PW,y+.5);}for(let x=0;x<PW;x+=32){ctx.moveTo(x+.5,0);ctx.lineTo(x+.5,PH);}ctx.stroke();
    }else if(kind==='dots'){
      ctx.fillStyle='#d7def0';for(let y=33;y<PH;y+=30)for(let x=33;x<PW;x+=30){ctx.beginPath();ctx.arc(x,y,1.15,0,Math.PI*2);ctx.fill();}
    }
  }
  function wrapText(ctx,text,maxWidth){
    const lines=[];
    for(const para of String(text).split('\n')){
      if(!para){lines.push('');continue;}
      let line='';
      for(const word of para.split(/\s+/)){
        const test=line?`${line} ${word}`:word;
        if(ctx.measureText(test).width>maxWidth&&line){lines.push(line);line=word;}else line=test;
      }
      lines.push(line);
    }
    return lines;
  }
  let textMeasureContext=null;
  function textGeometry(item){
    textMeasureContext||=document.createElement('canvas').getContext('2d');
    return window.WindsText.layout(textMeasureContext,item);
  }
  // Rendering is shared by live ink, saved pages, thumbnails and exports.
  function midpoint(a,b){return [(a[0]+b[0])*.5,(a[1]+b[1])*.5];}
  function smoothPenPart(ctx,item,points,index){
    CREATIVE.drawPenPart(ctx,item,points,index);
  }
  function smoothPenEnd(ctx,item,points){
    CREATIVE.drawPenEnd(ctx,item,points);
  }
  function drawStroke(ctx,item){
    const ps=item.points;if(!ps?.length)return;
    ctx.save();ctx.strokeStyle=item.color;ctx.fillStyle=item.color;
    ctx.lineCap='round';ctx.lineJoin='round';
    if(item.tool==='highlighter'){
      ctx.globalAlpha=.27;ctx.lineWidth=Math.max(8,item.size*5.7);
      ctx.beginPath();ctx.moveTo(ps[0][0],ps[0][1]);
      if(ps.length===1){ctx.arc(ps[0][0],ps[0][1],ctx.lineWidth/2,0,Math.PI*2);ctx.fill();}
      else{
        for(let i=1;i<ps.length-1;i++){const m=midpoint(ps[i],ps[i+1]);ctx.quadraticCurveTo(ps[i][0],ps[i][1],m[0],m[1]);}
        const end=ps[ps.length-1];ctx.lineTo(end[0],end[1]);ctx.stroke();
      }
    }else if(item.tool==='artist'){
      CREATIVE.drawArtistStroke(ctx,item);
    }else{
      for(let i=0;i<ps.length;i++)smoothPenPart(ctx,item,ps,i);
      smoothPenEnd(ctx,item,ps);
    }
    ctx.restore();
  }
  let artPaintPage=null,artLayersUI=null,artLayerRepaint=0;
  function queueArtLayerRepaint(){
    clearTimeout(artLayerRepaint);const scope=clipboardContext(),target=page();
    const paint=()=>{if(!clipboardMatches(scope)||page()!==target)return;if(inputBusy()||state.pendingInteractions||state.draft){artLayerRepaint=setTimeout(paint,180);return;}renderCanvas();};
    artLayerRepaint=setTimeout(paint,200);
  }
  function drawItem(ctx,item){
    const style=globalThis.WindsLayers?.info(artPaintPage||page(),item);if(style?.visible===false)return;
    item=eraserPreview?.effective(item)||item;
    ctx.save();try{
      if(style)ctx.globalAlpha*=style.opacity;
      if(item.erasures?.length)CREATIVE.drawErasedItem(ctx,item,itemBounds(item),clipboardBounds(item),drawSourceItem);
      else drawSourceItem(ctx,item);
    }finally{ctx.restore();}
  }
  function drawSourceItem(ctx,item){
    ctx.save();
    CREATIVE.rotateContext(ctx,item);
    if(item.type==='stroke'){drawStroke(ctx,item);}
    else if(item.type==='text'){
      window.WindsText.draw(ctx,item);
    }else if(item.type==='shape'){
      CREATIVE.drawShape(ctx,item);
    }else if(item.type==='graph'){
      window.WindsGraph.draw(ctx,item);
    }else if(item.type==='vector'){
      window.WindsVector.draw(ctx,item);
    }else if(item.type==='sticker'){
      if(CREATIVE.drawSticker)CREATIVE.drawSticker(ctx,item);
      else{
        ctx.textBaseline='top';ctx.textAlign='left';
        ctx.font=`${item.size||78}px 'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif`;
        ctx.fillText(item.emoji,item.x,item.y);
      }
    }else if(item.type==='image'){
      if(!imageCache.has(item.src)){
        const img=new Image(),account=workspaceId;imageCache.set(item.src,img);img.onload=()=>{if(!document.hidden&&account===workspaceId)renderCloudChanges(account);};img.src=item.src;
      }
      const img=imageCache.get(item.src);if(img?.complete&&img.naturalWidth)CREATIVE.drawImage(ctx,item,img);
    }
    ctx.restore();
  }
  function pdfImage(src,thumbnail=false){
    if(pdfBackgroundCache.has(src))return pdfBackgroundCache.get(src);
    const img=new Image(),account=workspaceId,entry={img,thumbnail,ready:false,promise:null};
    entry.promise=new Promise((resolve,reject)=>{
      img.onload=()=>{
        entry.ready=true;resolve(img);
        if(account!==workspaceId)return;
        const current=page(),active=current?.background&&(current.background.src===src||current.background.thumbnail===src);
        if(active&&!current.items.length&&!state.drag&&!state.pinch&&!state.editingText&&!state.pendingInteractions&&!imageCropSession&&!globalThis.WindsText?.isOpen()&&!bufferedPenInk){
          requestAnimationFrame(()=>{
            if(account===workspaceId&&page()===current&&!current.items.length&&!state.drag&&!state.pinch&&!state.editingText&&!state.pendingInteractions&&!imageCropSession&&!globalThis.WindsText?.isOpen()&&!bufferedPenInk)renderCanvas();
            else if(account===workspaceId){clearTimeout(pdfRepaintTimer);pdfRepaintTimer=setTimeout(()=>renderCloudChanges(account),60);}
          });
        }else if(active||state.sidebarOpen){clearTimeout(pdfRepaintTimer);pdfRepaintTimer=setTimeout(()=>renderCloudChanges(account),60);}
      };
      img.onerror=()=>reject(Error('Could not decode a PDF page background.'));
    });
    entry.promise.catch(()=>{});pdfBackgroundCache.set(src,entry);img.src=src;
    const active=page()?.background?.src;
    const full=[...pdfBackgroundCache].filter(([key,value])=>!value.thumbnail&&key!==active&&key!==src);
    while(full.length>1)pdfBackgroundCache.delete(full.shift()[0]);
    return entry;
  }
  function prunePdfImages(book){
    const used=new Set(book.pages.flatMap(p=>p.background?[p.background.src,p.background.thumbnail]:[]));
    for(const key of pdfBackgroundCache.keys())if(!used.has(key))pdfBackgroundCache.delete(key);
  }
  function drawPdfBackground(ctx,p,full=false){
    const background=p.background;if(!background)return;
    const small=!full&&ctx.canvas.width<=300,entry=pdfImage(small?background.thumbnail:background.src,small);
    const fallback=small?null:pdfImage(background.thumbnail,true),image=entry.ready?entry.img:fallback?.ready?fallback.img:null;
    if(image){const b=CREATIVE.pageBackgroundRect(background,pageDimensions(p));ctx.save();ctx.globalAlpha=1;ctx.drawImage(image,b.x,b.y,b.w,b.h);ctx.restore();}
  }
  async function preparePageExport(p,account){
    const busy=()=>Boolean(state.drag||state.pinch||state.editingText||state.pendingInteractions||imageCropSession||globalThis.WindsText?.isOpen()||globalThis.WindsPDFImport?.isOpen()||Date.now()-lastInkAt<SAVE_IDLE_MS);
    while(true){
      if(account!==workspaceId)throw Error('The account changed during export.');
      if(busy()){await delay(100);continue;}
      if(p?.background)await pdfImage(p.background.src).promise;
      const items=p?.items;
      for(const item of items||[]){
        if(account!==workspaceId)throw Error('The account changed during export.');
        if(busy())break;
        if(item.type!=='image')continue;
        let image=imageCache.get(item.src);
        if(!image){image=new Image();imageCache.set(item.src,image);image.src=item.src;}
        if(!image.complete||!image.naturalWidth)await image.decode();
      }
      if(account!==workspaceId)throw Error('The account changed during export.');
      if(!busy()&&items===p?.items)return;
    }
  }
  function drawPage(ctx,p,withoutSelection=true,skipItem=null){
    if(!p)return;drawTemplate(ctx,p.background?'blank':p.template||'ruled',pageDimensions(p));drawPdfBackground(ctx,p);
    globalThis.WindsLayers?.invalidate(p);
    const previous=artPaintPage;artPaintPage=p;
    try{for(const item of globalThis.WindsLayers?.ordered(p)||p.items)if(item!==skipItem)drawItem(ctx,item);}finally{artPaintPage=previous;}
    if(!withoutSelection){
      if(state.draft)drawItem(ctx,state.draft);
      if(state.selected>=0 && p.items[state.selected]){
        const item=p.items[state.selected],b=selectionBounds(item);ctx.save();CREATIVE.rotateContext(ctx,item);ctx.strokeStyle='#6557ed';ctx.lineWidth=1.7;ctx.setLineDash([8,6]);ctx.strokeRect(b.x-8,b.y-8,b.w+16,b.h+16);ctx.restore();
      }
    }
  }
  // The committed page is redrawn only after a completed edit, never on every
  // Apple Pencil movement. The transparent ink layer renders new segments only.
  function inkContext(){const ctx=$('inkCanvas').getContext('2d');ctx.setTransform(RENDER_SCALE,0,0,RENDER_SCALE,0,0);return ctx;}
  function scheduleInkComposition(){
    // New letters stay on the transparent live-ink canvas until writing pauses.
    // The idle merge is incremental: never repaint all earlier strokes.
    bufferedPenInk=true;
    clearTimeout(inkComposeTimer);
    inkComposeTimer=setTimeout(()=>{
      inkComposeTimer=0;
      if(state.drag?.kind==='draw'||state.draft){scheduleInkComposition();return;}
      composeInkNow();
    },INK_COMPOSE_IDLE_MS);
  }
  function composeInkNow(){
    clearTimeout(inkComposeTimer);inkComposeTimer=0;
    if(!bufferedPenInk)return;
    if(globalThis.WindsLayers?.hasAbove(page(),bufferedPenItems)&&!inputBusy()&&!state.pendingInteractions){renderCanvas();return;}
    const ctx=$('pageCanvas').getContext('2d',{alpha:false});
    ctx.setTransform(RENDER_SCALE,0,0,RENDER_SCALE,0,0);
    for(const item of bufferedPenItems)drawItem(ctx,item);
    bufferedPenItems=[];bufferedPenInk=false;
    clearInk();
    drawSelection(inkContext());
  }
  function hideShapeSnapPopup(){
    if(shapeSuggestion){shapeSuggestion=null;$('shapeSnapPopup').hidden=true;}
  }
  function cancelShapeSnaps(){
    if(shapeSnapTimer){clearTimeout(shapeSnapTimer);shapeSnapTimer=0;}
    shapeSnapQueue.length=0;
    hideShapeSnapPopup();
  }
  function replaceSnappedItem(target,index,item){
    const previous=target.items[index];
    composeInkNow();
    rememberFillObject(previous,item,index);
    target.items[index]=item;
    scheduleSave();renderThumbs();
    paintFillRegion(interactions.union([rotationPaintBounds(previous),rotationPaintBounds(item)]));
  }
  function queueShapeRecognition(original,rect){
    if(original.points.length<2)return;
    shapeSnapQueue.push({original,target:page(),scope:clipboardContext(),index:page().items.length-1,
      scale:displayedPageScale(rect),turn:pageTurn,width:W,height:H});
    if(shapeSnapQueue.length>10)shapeSnapQueue.shift();
    clearTimeout(shapeSnapTimer);
    shapeSnapTimer=setTimeout(processShapeSnaps,195);
  }
  function processShapeSnaps(){
    shapeSnapTimer=0;
    if(!shapeSnapQueue.length)return;
    if(inputBusy()||window.WindsPageStack?.isScrolling()){
      shapeSnapTimer=setTimeout(processShapeSnaps,80);return;
    }
    if(!clipboardEnabled()||state.tool!=='pen'){cancelShapeSnaps();return;}
    const {original,target,scope,index,scale,turn,width,height}=shapeSnapQueue.shift();
    if(shapeSnapQueue.length)shapeSnapTimer=setTimeout(processShapeSnaps,0);
    if(!clipboardMatches(scope)||page()!==target||pageTurn!==turn||target.items[index]!==original||globalThis.WindsLayers?.editable(target,original)===false)return;
    const turnedWidth=turn%180?height:width,turnedHeight=turn%180?width:height;
    const points=turn?original.points.map(([x,y])=>{
      const [u,v]=window.WindsPdfText.turnPoint(x/width,y/height,turn);
      return [u*turnedWidth,v*turnedHeight];
    }):original.points;
    const geometry=CREATIVE.recognizeShape(points,Math.max(42,29/scale),Math.max(124,100/scale));
    if(!geometry)return;
    if(turn){
      const {x,y,w,h}=geometry,undoTurn=360-turn;
      if(CREATIVE.isFillableShape(geometry.kind)){
        const [u,v]=window.WindsPdfText.turnPoint((x+w/2)/turnedWidth,(y+h/2)/turnedHeight,undoTurn);
        Object.assign(geometry,{x:u*width-w/2,y:v*height-h/2,rotation:undoTurn});
      }else{
        const [u,v]=window.WindsPdfText.turnPoint(x/turnedWidth,y/turnedHeight,undoTurn);
        const [endX,endY]=window.WindsPdfText.turnPoint((x+w)/turnedWidth,(y+h)/turnedHeight,undoTurn);
        Object.assign(geometry,{x:u*width,y:v*height,w:(endX-u)*width,h:(endY-v)*height});
      }
    }
    const item={id:original.id,type:'shape',...geometry,color:original.color,size:original.size,
      strokeStyle:'solid',fillColor:null,fillOpacity:1,...(original.layerId?{layerId:original.layerId}:{})};
    replaceSnappedItem(target,index,item);
    shapeSuggestion={scope,target,index,item,original,version:saveVersion};
    $('shapeSnapColor').value=state.shapeFillColor;
    $('shapeSnapTitle').textContent=CREATIVE.SHAPE_NAMES[item.kind]+' snapped';
    $('shapeSnapFillControls').hidden=!CREATIVE.isFillableShape(item.kind);
    $('shapeSnapPopup').hidden=false;
    paintShapeSnapPreview(item);
    positionShapeSnapPopup();
  }
  function paintShapeSnapPreview(item){
    const canvas=$('shapeSnapPreview'),ctx=canvas.getContext('2d');
    if(!ctx)return;
    ctx.clearRect(0,0,canvas.width,canvas.height);
    const scale=35/Math.max(Math.abs(item.w),Math.abs(item.h)),w=item.w*scale,h=item.h*scale;
    const preview={...item,rotation:0,x:(canvas.width-w)/2,y:(canvas.height-h)/2,w,h,size:3};
    if(!CREATIVE.isFillableShape(item.kind))Object.assign(preview,{x:10,y:36,w:28,h:-24,size:1.4});
    CREATIVE.drawShape(ctx,preview);
  }
  function positionShapeSnapPopup(){
    const suggestion=shapeSuggestion;
    if(!suggestion)return;
    if(!clipboardMatches(suggestion.scope)||page()!==suggestion.target||suggestion.target.items[suggestion.index]!==suggestion.item){
      hideShapeSnapPopup();return;
    }
    const popup=$('shapeSnapPopup'),rect=$('inkCanvas').getBoundingClientRect();
    const scroller=$('pageScroller').getBoundingClientRect(),viewport=window.visualViewport;
    const vx=viewport?.offsetLeft||0,vy=viewport?.offsetTop||0;
    const left=Math.max(scroller.left,vx)+8,right=Math.min(scroller.right,vx+(viewport?.width||innerWidth))-8;
    const top=Math.max(scroller.top,vy)+8,bottom=Math.min(scroller.bottom,vy+(viewport?.height||innerHeight))-8;
    const box=rotationPaintBounds(suggestion.item);
    const [u,v]=window.WindsPdfText.turnPoint(box.x/W,box.y/H,pageTurn);
    const [endX,endY]=window.WindsPdfText.turnPoint((box.x+box.w)/W,(box.y+box.h)/H,pageTurn);
    const x1=rect.left+Math.min(u,endX)*rect.width,x2=rect.left+Math.max(u,endX)*rect.width;
    const y1=rect.top+Math.min(v,endY)*rect.height,y2=rect.top+Math.max(v,endY)*rect.height;
    const visible=x1<right&&x2>left&&y1<bottom&&y2>top&&right-left>120;
    popup.style.visibility=visible?'visible':'hidden';
    if(!visible)return;
    popup.style.maxWidth=right-left+'px';
    const w=popup.offsetWidth,h=popup.offsetHeight;
    const center=Math.max(left,Math.min(right,(x1+x2)/2));
    const x=Math.max(left,Math.min(right-w,center-w/2));
    const below=bottom-y2,above=y1-top,aboveShape=below<h+10&&above>below;
    const anchor=aboveShape?y1-h-10:y2+10;
    const y=Math.max(top,Math.min(bottom-h,anchor));
    popup.dataset.side=y===anchor?(aboveShape?'above':'below'):'overlap';
    popup.style.setProperty('--shape-caret',Math.max(14,Math.min(w-14,center-x))+'px');
    popup.style.left=x+'px';popup.style.top=y+'px';
  }
  function queueShapePopupPosition(){
    if(!shapeSuggestion||shapePopupFrame)return;
    shapePopupFrame=requestAnimationFrame(()=>{shapePopupFrame=0;positionShapeSnapPopup();});
  }
  function applyShapeSnapAction(restore){
    const suggestion=shapeSuggestion;
    if(!suggestion)return;
    const {scope,target,index,item,original,version}=suggestion;
    if(!clipboardMatches(scope)||page()!==target||target.items[index]!==item||version!==saveVersion||globalThis.WindsLayers?.editable(target,item)===false){
      hideShapeSnapPopup();return;
    }
    if(!clipboardEnabled()||inputBusy())return;
    const fillColor=$('shapeSnapColor').value;
    if(!restore&&(!CREATIVE.isFillableShape(item.kind)||item.fillColor===fillColor))return;
    const next=restore?original:{...item,fillColor};
    replaceSnappedItem(target,index,next);
    if(restore)hideShapeSnapPopup();
    else{suggestion.item=next;suggestion.version=saveVersion;paintShapeSnapPreview(next);}
  }
  function clearInk(){
    state.eraseCursorBounds=null;
    if(inkRAF){cancelAnimationFrame(inkRAF);inkRAF=0;}
    const ctx=inkContext();ctx.clearRect(0,0,W,H);drawnIndex=0;
  }
  function drawSelection(ctx){
    if(drawInteractionOverlay(ctx))return;
    const transform=state.selectionTransform;
    const it=state.drag?.kind==='rotate'?state.drag.preview:selectedDisplayItem();
    if(!it||imageCropSession||globalThis.WindsLayers?.editable(page(),it)===false)return;
    const b=selectionBounds(it);ctx.save();
    if(transform?.kind==='select'&&it===transform.original&&it.type==='stroke')ctx.translate(transform.dx,transform.dy);
    CREATIVE.rotateContext(ctx,it);ctx.strokeStyle='#6557ed';ctx.lineWidth=Math.max(1,handleSize()*.18);
    const pad=resizable(it)?0:handleSize()*.65;
    if(pad)ctx.setLineDash([Math.max(4,pad),Math.max(3,pad*.75)]);
    ctx.strokeRect(b.x-pad,b.y-pad,b.w+pad*2,b.h+pad*2);ctx.setLineDash([]);
    if(resizable(it)){
      const r=handleSize();ctx.fillStyle='#ffffff';ctx.strokeStyle='#6155d9';ctx.lineWidth=Math.max(.8,r*.2);
      for(const [corner,[x,y]] of Object.entries(cornerPositions(b))){
        ctx.fillStyle=state.drag?.kind==='resize'&&state.drag.corner===corner?'#54da8d':'#fff';
        ctx.beginPath();ctx.roundRect(x-r,y-r,2*r,2*r,r*.28);ctx.fill();ctx.stroke();
      }
      if(isTextBox(it)&&textGeometry(it).overflow){
        ctx.fillStyle='#6557ed';
        for(const offset of [-1,0,1]){
          ctx.beginPath();ctx.arc(b.x+b.w/2+offset*r*.65,b.y+b.h+r*.75,r*.2,0,Math.PI*2);ctx.fill();
        }
      }
    }
    ctx.restore();
  }
  function paintPendingInk(finalize=false){
    inkRAF=0;
    const ctx=inkContext(),item=state.draft;
    if(item)eraserPreview?.stopPainting();
    if(!item){drawSelection(ctx);return;}
    if(item.type!=='stroke'||item.tool==='highlighter'){
      ctx.clearRect(0,0,W,H);drawItem(ctx,item);drawSelection(ctx);return;
    }
    const pts=item.points;
    ctx.save();ctx.strokeStyle=item.color;ctx.fillStyle=item.color;
    ctx.lineCap='round';ctx.lineJoin='round';
    if(item.tool==='artist'){
      for(let i=drawnIndex;i<pts.length;i++)CREATIVE.drawArtistPart(ctx,item,pts,i);
      if(finalize)CREATIVE.drawArtistEnd(ctx,item,pts);
    }else{
      for(let i=drawnIndex;i<pts.length;i++)smoothPenPart(ctx,item,pts,i);
      if(finalize)smoothPenEnd(ctx,item,pts);
    }
    drawnIndex=pts.length;
    ctx.restore();
  }
  function queueInk(){if(!inkRAF)inkRAF=requestAnimationFrame(()=>paintPendingInk());}
  let renderedCanvasPage=null,fillPaintSurface=null;
  function renderCanvas(){
    eraserPreview?.beforeRender(state.drag?.kind==='erase'?state.drag:null);
    const p=page();if(!p)return;
    syncPageGeometry();
    clearTimeout(inkComposeTimer);inkComposeTimer=0;bufferedPenInk=false;bufferedPenItems=[];
    const canvas=$('pageCanvas'),ctx=canvas.getContext('2d',{alpha:false});
    ctx.setTransform(RENDER_SCALE,0,0,RENDER_SCALE,0,0);
    drawPage(ctx,p,true,imageCropSession?.item);renderedCanvasPage=p;clearInk();
    if(state.draft)queueInk();else drawSelection(inkContext());
    updateSelectionActions();
    globalThis.WindsStudy?.updatePresentation();
    if(state.widthAdjustment){state.widthAdjustment.renderer?.release();state.widthAdjustment.renderer=null;state.widthAdjustment.prepared=false;queueWidthPreview();}
    paintLiveLayer();window.WindsLive?.render();queueEraserPreparation();
  }
  function paintFillRegion(bounds){
    if(!bounds||pageTurn||bufferedPenInk||state.draft||state.drag||state.pinch||state.selected>=0||groupSelection||imageCropSession){renderCanvas();return;}
    const p=page();if(!p)return;
    eraserPreview?.beforeRender(null);
    const ctx=$('pageCanvas').getContext('2d',{alpha:false});
    // Align the clip with backing pixels so successive fills cannot blend a
    // partially cleared edge with neighboring outlines or number labels.
    const right=Math.ceil((bounds.x+bounds.w)*RENDER_SCALE)/RENDER_SCALE,bottom=Math.ceil((bounds.y+bounds.h)*RENDER_SCALE)/RENDER_SCALE;
    const x=Math.floor(bounds.x*RENDER_SCALE)/RENDER_SCALE,y=Math.floor(bounds.y*RENDER_SCALE)/RENDER_SCALE;
    const items=(globalThis.WindsLayers?.ordered(p)||p.items).filter(item=>globalThis.WindsLayers?.info(p,item).visible!==false).map(item=>({item,box:rotationPaintBounds(item)})).filter(({box})=>box.x<=right&&box.x+box.w>=x&&box.y<=bottom&&box.y+box.h>=y);
    // Draw nearby complete paths into a small scratch raster, then copy just
    // the changed pixels. Cutting through a neighboring circle's outline with
    // a canvas clip can change its antialiasing in software canvas renderers.
    let left=x,top=y,edge=right,foot=bottom;
    for(const {item,box} of items){
      if(item.type==='image'||item.type==='shape'&&['rectangle','square'].includes(item.kind)&&item.strokeStyle==='none')continue;
      left=Math.min(left,box.x);top=Math.min(top,box.y);edge=Math.max(edge,box.x+box.w);foot=Math.max(foot,box.y+box.h);
    }
    left=Math.max(0,Math.floor(left*RENDER_SCALE));top=Math.max(0,Math.floor(top*RENDER_SCALE));
    edge=Math.min(W*RENDER_SCALE,Math.ceil(edge*RENDER_SCALE));foot=Math.min(H*RENDER_SCALE,Math.ceil(foot*RENDER_SCALE));
    const surface=fillPaintSurface||(fillPaintSurface=document.createElement('canvas'));
    surface.width=Math.max(1,edge-left);surface.height=Math.max(1,foot-top);
    const paint=surface.getContext('2d',{alpha:false,willReadFrequently:ctx.getContextAttributes?.().willReadFrequently===true});
    if(!paint){renderCanvas();return;}
    paint.setTransform(RENDER_SCALE,0,0,RENDER_SCALE,-left,-top);
    try{
      drawTemplate(paint,p.background?'blank':p.template||'ruled',pageDimensions(p));drawPdfBackground(paint,p,true);
      for(const {item} of items)drawItem(paint,item);
      const bx=Math.max(0,x*RENDER_SCALE),by=Math.max(0,y*RENDER_SCALE),w=Math.min(W*RENDER_SCALE,right*RENDER_SCALE)-bx,h=Math.min(H*RENDER_SCALE,bottom*RENDER_SCALE)-by;
      if(w>0&&h>0){ctx.save();try{ctx.resetTransform();ctx.drawImage(surface,bx-left,by-top,w,h,bx,by,w,h);}finally{ctx.restore();}}
    }finally{surface.width=surface.height=1;}
    clearInk();updateSelectionActions();globalThis.WindsStudy?.updatePresentation();paintLiveLayer();window.WindsLive?.render();queueEraserPreparation();
  }
  function commitInkToPage(item){
    const ctx=$('pageCanvas').getContext('2d');
    ctx.setTransform(RENDER_SCALE,0,0,RENDER_SCALE,0,0);drawItem(ctx,item);clearInk();
    drawSelection(inkContext());
  }
  function renderExportCanvas(p){
    const canvas=document.createElement('canvas');const dims=viewDimensions(p);canvas.width=dims.width*EXPORT_SCALE;canvas.height=dims.height*EXPORT_SCALE;
    drawPage(viewContext(canvas,p),p,true);return canvas;
  }
  function itemBounds(item){
    if(item.type==='stroke'){
      const pts=item.points||[];if(!pts.length)return{x:0,y:0,w:0,h:0};
      // Incremental bounds avoid argument-list overflow for long pencil strokes.
      let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
      for(const point of pts){minX=Math.min(minX,point[0]);minY=Math.min(minY,point[1]);maxX=Math.max(maxX,point[0]);maxY=Math.max(maxY,point[1]);}
      const pad=Math.max(7,item.tool==='artist'?CREATIVE.artistBoundsPadding(item):item.size*(item.tool==='highlighter'?3:1));
      return {x:minX-pad,y:minY-pad,w:maxX-minX+2*pad,h:maxY-minY+2*pad};
    }
    if(item.type==='text'){const geometry=textGeometry(item);return{x:item.x,y:item.y,w:geometry.w||item.w||480,h:geometry.h};}
    if(item.type==='sticker')return{x:item.x,y:item.y,w:item.size||78,h:item.size||78};
    const x=Math.min(item.x,item.x+item.w),y=Math.min(item.y,item.y+item.h);return{x,y,w:Math.abs(item.w),h:Math.abs(item.h)};
  }
  function isTextBox(item){return item?.type==='text'&&!item.stickyNote;}
  function resizable(item){return Boolean(isTextBox(item)||item&&['image','sticker','shape','graph','vector'].includes(item.type));}
  function selectionBounds(item){
    return (item.type==='sticker'&&CREATIVE.stickerSelectionBounds?.(item))||itemBounds(item);
  }
  function handleSize(){
    const scale=displayedPageScale($('inkCanvas').getBoundingClientRect())||1;
    return Math.max(1.7,Math.min(14,8/scale));
  }
  function cornerPositions(bounds){
    return {nw:[bounds.x,bounds.y],ne:[bounds.x+bounds.w,bounds.y],
      sw:[bounds.x,bounds.y+bounds.h],se:[bounds.x+bounds.w,bounds.y+bounds.h]};
  }
  function resizeHit(item,p){
    if(!resizable(item)||globalThis.WindsLayers?.editable(page(),item)===false)return null;
    p=CREATIVE.objectPoint(item,p,true);
    const positions=cornerPositions(selectionBounds(item));
    let distance=handleSize()*2.6,nearest=null;
    for(const [corner,[x,y]] of Object.entries(positions)){
      const current=Math.hypot(p.x-x,p.y-y);
      if(current<distance){distance=current;nearest=corner;}
    }
    return nearest;
  }
  function selectedDisplayItem(){
    const item=page()?.items[state.selected],gesture=state.selectionTransform;
    return item&&gesture?.original===item?gesture.preview:item;
  }
  function updateSelectionActions(){
    syncToolbarWidth();
    const item=selectedDisplayItem(),group=activeGroup();
    const colorItem=page()?.items[state.selected],colorValue=`${colorItem?.color||''}/${colorItem?.fillColor||''}`;
    if(state.colorSelectionItem!==colorItem||state.colorSelectionGroup!==group||state.colorSelectionTool!==state.tool||state.colorSelectionValue!==colorValue){
      state.colorSelectionItem=colorItem;state.colorSelectionGroup=group;state.colorSelectionTool=state.tool;state.colorSelectionValue=colorValue;syncColorControls();
    }
    const show=Boolean(!imageCropSession&&item&&globalThis.WindsLayers?.editable(page(),item)!==false&&['select','area'].includes(state.tool));
    const precision=show&&!group&&resizable(item);
    const math=precision&&item.type==='shape'&&CREATIVE.isMathShape(item.kind);
    const textBox=precision&&isTextBox(item);
    const copied=globalThis.WindsClipboard?.hasCopy?.(workspaceId);
    $('selectionActions').hidden=!show&&(!copied||imageCropSession||$('editorView').hidden);
    for(const id of ['copySelected','cutSelected','selectionMore'])$(id).hidden=!show;
    $('pasteSelection').hidden=!show&&!copied;
    $('pasteSelection').title=copied?'Paste copied selection on this page':'Paste from clipboard';
    const note=show&&!group&&Boolean(item.stickyNote);
    $('editSelectedNote').hidden=$('foldSelectedNote').hidden=!note;
    $('foldSelectedNote').textContent=note&&item.stickyNote.collapsed?'Unfold':'Fold';
    if(note)$('foldSelectedNote').setAttribute('aria-label',item.stickyNote.collapsed?'Unfold sticky note':'Fold sticky note');
    $('clearAreaSelection').hidden=!show||!group;
    $('removeSelected').hidden=!show;
    $('selectionPrecision').hidden=!precision;
    $('selectionHeightRow').hidden=!(math||textBox);
    if(!textBox)$('autoTextBoxHeight').hidden=$('textBoxOverflow').hidden=true;
    $('rotationControls').hidden=!precision||!CREATIVE.rotatable(item);
    const selected=show&&!group&&state.tool==='select'?item:null;
    globalThis.WindsGraph?.syncSelection(selected);
    globalThis.WindsVector?.syncSelection(selected);
    globalThis.WindsStudy?.syncSelection(selected);
    positionRotationHandle(selected);
    if(!precision)return;
    $('selectionSizeSummary').textContent=textBox?'Text box size':'Size and angle';
    if(textBox){updateTextBoxSizeControls(item);return;}
    const bounds=itemBounds(item);
    $('selectedWidth').value=String(Math.round(bounds.w));
    if(math){$('selectedHeight').placeholder='';$('selectedHeight').value=String(Math.round(bounds.h));}
    $('selectedRotation').value=String(Math.round(CREATIVE.objectRotation(item)*10)/10);
  }
  function updateTextBoxSizeControls(item){
    const {w,overflow}=textGeometry(item);
    $('selectedWidth').value=String(Math.round(w));
    const height=$('selectedHeight');
    height.placeholder='Auto';
    height.value=item.h==null?'':String(Math.round(item.h));
    $('autoTextBoxHeight').hidden=item.h==null;
    $('textBoxOverflow').hidden=!overflow;
  }
  function positionObjectOverlay(element,bounds,angle){
    Object.assign(element.style,{left:`${bounds.x/W*100}%`,top:`${bounds.y/H*100}%`,
      width:`${bounds.w/W*100}%`,height:`${bounds.h/H*100}%`,transform:`rotate(${angle}deg)`});
  }
  function positionRotationHandle(item){
    const frame=$('objectRotationFrame');
    if(!frame)return;
    frame.hidden=!CREATIVE.rotatable(item);
    if(frame.hidden)return;
    const angle=CREATIVE.objectRotation(item);
    const bounds=selectionBounds(item);
    const center=CREATIVE.objectPoint(item,{x:bounds.x+bounds.w/2,y:bounds.y+bounds.h/2});
    positionObjectOverlay(frame,{...bounds,x:center.x-bounds.w/2,y:center.y-bounds.h/2},angle);
    frame.style.setProperty('--object-action-angle',`${-angle}deg`);
    const cropHandle=$('objectCropHandle');
    if(cropHandle)cropHandle.hidden=item.type!=='image'||!$('imageCropOverlay');
  }
  function rotateSelectedTo(angle){
    const item=page()?.items[state.selected];
    if(!CREATIVE.rotatable(item)||globalThis.WindsLayers?.editable(page(),item)===false||state.drag||imageCropSession)return;
    if(!Number.isFinite(angle)){updateSelectionActions();return;}
    const rotation=CREATIVE.objectRotation({type:item.type,rotation:angle});
    if(Math.abs(rotation-CREATIVE.objectRotation(item))<1e-8){updateSelectionActions();return;}
    remember();if(rotation)item.rotation=rotation;else delete item.rotation;
    renderCanvas();renderThumbs();scheduleSave();
  }
  function beginObjectRotation(ev){
    const item=page()?.items[state.selected];
    if(ev.button!==0||state.tool!=='select'||!CREATIVE.rotatable(item)||globalThis.WindsLayers?.editable(page(),item)===false||state.drag||state.pinch||state.pendingInteractions||imageCropSession)return;
    const handle=ev.currentTarget,rect=$('inkCanvas').getBoundingClientRect();
    try{handle.setPointerCapture(ev.pointerId);}catch{return;}
    ev.preventDefault();
    state.drag={kind:'rotate',pointerId:ev.pointerId,pointerType:ev.pointerType,rect,handle,item,
      preview:item,start:point(ev,rect),angle:CREATIVE.objectRotation(item),page:page(),frame:0};
  }
  function moveObjectRotation(ev){
    const drag=state.drag;
    if(drag?.kind!=='rotate'||drag.pointerId!==ev.pointerId||drag.finished)return;
    ev.preventDefault();
    drag.angle=CREATIVE.rotationFromDrag(drag.item,drag.start,point(ev,drag.rect),ev.shiftKey);
    queueObjectRotation(drag);
  }
  function endObjectRotation(ev){
    const drag=state.drag;
    if(drag?.kind!=='rotate'||drag.pointerId!==ev.pointerId||drag.finished)return;
    if(ev.type==='pointerup')moveObjectRotation(ev);
    drag.finished=ev.type==='pointerup'?'apply':'cancel';
    queueObjectRotation(drag);
  }
  function queueObjectRotation(drag){
    if(drag.frame)return;
    drag.frame=requestAnimationFrame(()=>{
      drag.frame=0;
      if(state.drag!==drag)return;
      if(drag.finished){finishObjectRotation(drag.finished==='apply');return;}
      if(CREATIVE.objectRotation(drag.preview)!==drag.angle)paintObjectRotation(drag);
    });
  }
  function finishObjectRotation(apply=false){
    const drag=state.drag;
    if(drag?.kind!=='rotate')return;
    state.drag=null;
    if(drag.frame)cancelAnimationFrame(drag.frame);
    if(drag.handle.hasPointerCapture(drag.pointerId))drag.handle.releasePointerCapture(drag.pointerId);
    if(page()!==drag.page)return;
    if(apply&&page().items[state.selected]===drag.item&&Math.abs(drag.angle-CREATIVE.objectRotation(drag.item))>1e-8){
      rotateSelectedTo(drag.angle);
    }else if(drag.preview!==drag.item)renderCanvas();
  }
  function rotationPaintBounds(item){
    const bounds=clipboardBounds(item);
    const pad=['shape','vector'].includes(item.type)?Math.max(4,(item.size||1)/2+2)+(item.kind==='arrow'?25:0):4;
    return {x:bounds.x-pad,y:bounds.y-pad,w:bounds.w+2*pad,h:bounds.h+2*pad};
  }
  function paintObjectRotation(drag){
    const preview={...drag.item,rotation:drag.angle};
    const region=interactions.union([rotationPaintBounds(drag.preview),rotationPaintBounds(preview)]);
    if(!drag.layers)drag.layers=(globalThis.WindsLayers?.ordered(drag.page)||drag.page.items).map(item=>({item,bounds:rotationPaintBounds(item)}));
    const ctx=$('pageCanvas').getContext('2d');
    ctx.setTransform(RENDER_SCALE,0,0,RENDER_SCALE,0,0);
    // Redraw only the swept rectangle. Paint neighbors in page order so a
    // rotating object keeps the same stacking and eraser masks as on release.
    ctx.save();
    try{
      ctx.beginPath();ctx.rect(region.x,region.y,region.w,region.h);ctx.clip();
      drawTemplate(ctx,drag.page.background?'blank':drag.page.template||'ruled',pageDimensions(drag.page));
      drawPdfBackground(ctx,drag.page);
      for(const layer of drag.layers){
        if(layer.item===drag.item)drawItem(ctx,preview);
        else if(interactions.intersects(region,layer.bounds))drawItem(ctx,layer.item);
      }
    }finally{ctx.restore();}
    drag.preview=preview;
    clearInk();drawSelection(inkContext());positionRotationHandle(preview);
    $('selectedRotation').value=String(Math.round(drag.angle*10)/10);
  }
  function updateImageCropPreview(){
    if(!imageCropSession)return;
    const crop=imageCropSession.crop;
    const bounds={left:`${crop.x*100}%`,top:`${crop.y*100}%`,width:`${crop.w*100}%`,height:`${crop.h*100}%`};
    for(const id of ['imageCropBox','imageCropShadeBox'])Object.assign($(id).style,bounds);
    for(const [id,key] of [['cropLeft','x'],['cropTop','y'],['cropWidth','w'],['cropHeight','h']]){
      $(id).value=String(Math.round(crop[key]*1000)/10);
    }
  }
  function paintImageCropSource(full){
    const canvas=$('imageCropSource');
    const scale=Math.min(2,2048/Math.max(full.w,full.h));
    canvas.width=Math.max(1,Math.round(full.w*scale));
    canvas.height=Math.max(1,Math.round(full.h*scale));
    const ctx=canvas.getContext('2d');
    if(!ctx)throw Error('The crop preview could not be drawn.');
    ctx.setTransform(canvas.width/full.w,0,0,canvas.height/full.h,0,0);
    drawItem(ctx,{...full,x:0,y:0,rotation:0});
  }
  async function openImageCrop(){
    const item=page()?.items[state.selected];
    if(item?.type!=='image'||globalThis.WindsLayers?.editable(page(),item)===false||state.drag||state.pinch||state.pendingInteractions||imageCropSession)return;
    commitText();composeInkNow();closeMenus();
    const scope=clipboardContext();
    try{
      let img=imageCache.get(item.src);
      if(!img){img=new Image();img.src=item.src;imageCache.set(item.src,img);}
      if(!img.complete||!img.naturalWidth)await img.decode();
      if(!clipboardMatches(scope)||page()?.items[state.selected]!==item||state.drag||state.pinch||imageCropSession)return;
      const full=CREATIVE.cropImage(item,CREATIVE.imageCrop(),Infinity);
      paintImageCropSource(full);
      imageCropSession={scope,item,full,crop:CREATIVE.imageCrop(item.crop),drag:null,frame:0};
      positionObjectOverlay($('imageCropPreview'),full,CREATIVE.objectRotation(full));
      $('imageCropOverlay').hidden=$('imageCropControls').hidden=false;
      updateImageCropPreview();renderCanvas();
      $('applyImageCrop').focus({preventScroll:true});
    }catch(err){
      if(imageCropSession?.item===item)closeImageCrop();
      console.error(err);toast('Could not open this image for cropping');
    }
  }
  function closeImageCrop(){
    const session=imageCropSession;
    if(!session)return;
    imageCropSession=null;
    if(session.frame)cancelAnimationFrame(session.frame);
    const preview=$('imageCropPreview'),pointerId=session.drag?.pointerId;
    if(pointerId!==undefined&&preview.hasPointerCapture(pointerId))preview.releasePointerCapture(pointerId);
    $('imageCropOverlay').hidden=$('imageCropControls').hidden=true;
    const canvas=$('imageCropSource');canvas.width=canvas.height=1;
    renderCanvas();
    if(!$('objectRotationFrame').hidden&&!$('objectCropHandle').hidden)$('objectCropHandle').focus({preventScroll:true});
  }
  function applyImageCrop(){
    const session=imageCropSession;
    if(!session||session.drag)return;
    const item=session.item;
    if(!clipboardMatches(session.scope)||!page().items.includes(item)){closeImageCrop();return;}
    const old=CREATIVE.imageCrop(item.crop),next=CREATIVE.imageCrop(session.crop);
    const changed=['x','y','w','h'].some(key=>Math.abs(old[key]-next[key])>1e-8);
    if(changed){
      remember();Object.assign(item,CREATIVE.cropImage(item,next));
      if(next.x===0&&next.y===0&&next.w===1&&next.h===1)delete item.crop;
    }
    closeImageCrop();
    if(changed){renderThumbs();scheduleSave();toast('Image cropped · Undo to restore');}
  }
  function imageCropPoint(ev,full,rect){
    const local=CREATIVE.objectPoint(full,point(ev,rect),true);
    return {x:(local.x-full.x)/full.w,y:(local.y-full.y)/full.h};
  }
  function beginImageCropDrag(ev){
    const session=imageCropSession;
    if(!session||session.drag||ev.button!==0)return;
    const corner=ev.target.closest('[data-crop-corner]')?.dataset.cropCorner;
    if(!corner&&!ev.target.closest('#imageCropBox'))return;
    const rect=$('inkCanvas').getBoundingClientRect();
    try{ev.currentTarget.setPointerCapture(ev.pointerId);}catch{return;}
    ev.preventDefault();
    session.drag={pointerId:ev.pointerId,rect,start:imageCropPoint(ev,session.full,rect),corner:corner||'move',crop:session.crop};
  }
  function queueImageCropPreview(session){
    if(session.frame)return;
    session.frame=requestAnimationFrame(()=>{session.frame=0;if(imageCropSession===session)updateImageCropPreview();});
  }
  function moveImageCropDrag(ev){
    const session=imageCropSession,drag=session?.drag;
    if(!drag||ev.pointerId!==drag.pointerId)return;
    ev.preventDefault();
    const p=imageCropPoint(ev,session.full,drag.rect);
    session.crop=CREATIVE.dragImageCrop(drag.crop,drag.corner,p.x-drag.start.x,p.y-drag.start.y);
    queueImageCropPreview(session);
  }
  function endImageCropDrag(ev){
    const session=imageCropSession,drag=session?.drag;
    if(!drag||drag.pointerId!==ev.pointerId)return;
    if(ev.type==='pointerup')moveImageCropDrag(ev);
    else{session.crop=drag.crop;queueImageCropPreview(session);}
    session.drag=null;
  }
  function mountObjectTransformHandles(){
    const shell=$('pageShell'),scroller=$('pageScroller');
    if(!shell||!scroller)return;
    // Mount from the editor script so cached pages can use the same handles.
    if(!$('objectRotationFrame'))shell.insertAdjacentHTML('beforeend',`
      <div class="object-rotation-frame" id="objectRotationFrame" hidden>
        <button type="button" id="objectRotationHandle" aria-label="Rotate selected object" title="Drag to rotate. Hold Shift to snap to 15°.">
          <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true"><path d="M20 11a8 8 0 1 0-1.5 5.7M20 5v6h-6" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>
      </div>
    `);
    if(!$('objectCropHandle'))$('objectRotationFrame').insertAdjacentHTML('beforeend',`
      <button type="button" id="objectCropHandle" aria-label="Crop image on the page" title="Crop image" hidden>
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 3v14a1 1 0 0 0 1 1h14M3 6h14a1 1 0 0 1 1 1v14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
      </button>`);
    if($('imageCropOverlay'))return;
    // The previous modal used the same input IDs as the crop controls.
    $('imageCropBackdrop')?.remove();
    scroller.insertAdjacentHTML('beforebegin',`
      <section class="image-crop-controls" id="imageCropControls" aria-label="Crop image" hidden>
        <div class="crop-command-row"><div><strong>Crop image</strong><p>Drag an edge or corner on the page.</p></div><button type="button" id="resetImageCrop">Reset</button><button type="button" id="cancelImageCrop">Cancel</button><button type="button" id="applyImageCrop">Apply crop</button></div>
        <details><summary>Exact crop</summary><div class="image-crop-fields">
          <label>Left <input id="cropLeft" aria-label="Crop left percentage" type="number" min="0" max="99" step="0.1"/> %</label>
          <label>Top <input id="cropTop" aria-label="Crop top percentage" type="number" min="0" max="99" step="0.1"/> %</label>
          <label>Width <input id="cropWidth" aria-label="Crop width percentage" type="number" min="1" max="100" step="0.1"/> %</label>
          <label>Height <input id="cropHeight" aria-label="Crop height percentage" type="number" min="1" max="100" step="0.1"/> %</label>
        </div></details>
      </section>
    `);
    shell.insertAdjacentHTML('beforeend',`
      <div class="image-crop-overlay" id="imageCropOverlay" hidden>
        <div class="image-crop-preview" id="imageCropPreview">
          <canvas id="imageCropSource" width="1" height="1" aria-hidden="true"></canvas>
          <div class="image-crop-shade" aria-hidden="true"><div id="imageCropShadeBox"></div></div>
          <div class="image-crop-box" id="imageCropBox" aria-hidden="true">
            <span data-crop-corner="nw"></span><span data-crop-corner="ne"></span><span data-crop-corner="sw"></span><span data-crop-corner="se"></span>
            <span data-crop-corner="n"></span><span data-crop-corner="s"></span><span data-crop-corner="w"></span><span data-crop-corner="e"></span>
          </div>
        </div>
      </div>
    `);
  }
  function bindObjectTransformHandles(){
    const rotationHandle=$('objectRotationHandle');
    if(rotationHandle){
      rotationHandle.addEventListener('pointerdown',beginObjectRotation);
      rotationHandle.addEventListener('pointermove',moveObjectRotation);
      for(const event of ['pointerup','pointercancel','lostpointercapture']){
        rotationHandle.addEventListener(event,endObjectRotation);
      }
      rotationHandle.onclick=event=>{
        if(event.detail===0){
          const angle=CREATIVE.objectRotation(page()?.items[state.selected]);
          rotateSelectedTo(angle+(event.shiftKey?-15:15));
        }
      };
    }
    if(!$('imageCropOverlay'))return;

    const cropHandle=$('objectCropHandle');
    if(cropHandle)cropHandle.onclick=openImageCrop;
    $('cancelImageCrop').onclick=closeImageCrop;
    $('applyImageCrop').onclick=applyImageCrop;
    $('resetImageCrop').onclick=()=>{
      if(!imageCropSession)return;
      imageCropSession.crop=CREATIVE.imageCrop();
      updateImageCropPreview();
    };
    for(const [id,key] of [['cropLeft','x'],['cropTop','y'],['cropWidth','w'],['cropHeight','h']]){
      $(id).onchange=event=>{
        if(!imageCropSession)return;
        const value=event.target.valueAsNumber;
        if(Number.isFinite(value))imageCropSession.crop=CREATIVE.imageCrop({...imageCropSession.crop,[key]:value/100});
        updateImageCropPreview();
      };
    }
    const cropPreview=$('imageCropPreview');
    cropPreview.addEventListener('pointerdown',beginImageCropDrag);
    cropPreview.addEventListener('pointermove',moveImageCropDrag);
    for(const event of ['pointerup','pointercancel','lostpointercapture']){
      cropPreview.addEventListener(event,endImageCropDrag);
    }
  }
  function resizeObject(item,newWidth,newHeight,corner='se',bounds=itemBounds(item)){
    if(isTextBox(item)){
      if(newWidth!==bounds.w)item.w=Math.max(16,Math.min(2200,newWidth));
      if(newHeight===null)delete item.h;
      else if(newHeight!==item.h)item.h=Math.max(16,Math.min(2200,newHeight));
      if(corner.includes('w'))item.x=bounds.x+bounds.w-(item.w||480);
      if(corner.includes('n'))item.y=bounds.y+bounds.h-textGeometry(item).h;
      return;
    }
    if(item.type==='sticker'&&CREATIVE.resizeSticker){
      Object.assign(item,CREATIVE.resizeSticker(item,newWidth,corner));
      return;
    }
    const original={type:item.type,x:item.x,y:item.y,w:item.w,h:item.h,size:item.size,rotation:item.rotation};
    // Preserve aspect ratio for imported photos and emoji stickers.
    const ratio=Math.max(.01,bounds.w/Math.max(1,bounds.h));
    let width=Math.max(16,Math.min(2200,newWidth));
    let height=Math.max(16,Math.min(2200,newHeight));
    if(item.type==='image'){height=Math.max(16,Math.min(2200,width/ratio));}
    if(item.type==='sticker'){width=height=Math.min(1600,width);}
    if(item.type==='shape'){
      width=Math.max(4,width);height=Math.max(4,height);
    }
    const x=corner.includes('w')?bounds.x+bounds.w-width:bounds.x;
    const y=corner.includes('n')?bounds.y+bounds.h-height:bounds.y;
    item.x=x;item.y=y;
    if(item.type==='sticker')item.size=width;
    else{item.w=width;item.h=height;}
    const positioned=CREATIVE.positionObjectRect(original,item);item.x=positioned.x;item.y=positioned.y;
  }
  function resizeSelectedToWidth(width){
    const item=page()?.items[state.selected];if(!resizable(item)||globalThis.WindsLayers?.editable(page(),item)===false)return;
    const bounds=itemBounds(item);
    const height=isTextBox(item)?item.h??null:item.type==='shape'&&CREATIVE.isMathShape(item.kind)?bounds.h:bounds.h*width/Math.max(1,bounds.w);
    resizeSelectedDimensions(item,width,height,bounds);
  }
  function resizeSelectedDimensions(item,width,height,bounds){
    if(!Number.isFinite(width)||!(Number.isFinite(height)||height===null&&isTextBox(item))||state.drag||state.pendingInteractions){updateSelectionActions();return;}
    const next={...item};resizeObject(next,width,height,'se',bounds);
    if(['x','y','w','h','size'].every(key=>item[key]===next[key])){updateSelectionActions();return;}
    remember();
    if(isTextBox(item))page().items[state.selected]=next;else Object.assign(item,next);
    renderCanvas();renderThumbs();scheduleSave();
  }
  function resizeDragPreview(drag,p){
    const original=drag.original;if(!resizable(original))return;
    if(original.type==='text'){
      const b=drag.bounds,corner=drag.corner,dx=p.x-drag.startX,dy=p.y-drag.startY;
      const next={...original};
      const width=b.w+(corner.includes('w')?-dx:dx);
      const fixedHeight=original.h!=null||Math.abs(dy)*displayedPageScale(drag.rect)>=3;
      const height=fixedHeight?b.h+(corner.includes('n')?-dy:dy):null;
      resizeObject(next,width,height,corner,b);
      return next;
    }
    p=CREATIVE.objectPoint(original,p,true);
    const b=drag.bounds,corner=drag.corner;
    const anchorX=corner.includes('w')?b.x+b.w:b.x;
    const anchorY=corner.includes('n')?b.y+b.h:b.y;
    const minSide=original.type==='sticker'?16*b.w/(original.size||78):16;
    let width=Math.max(minSide,Math.abs(p.x-anchorX));
    let height=Math.max(minSide,Math.abs(p.y-anchorY));
    if(original.type==='image'||original.type==='sticker'){
      const ratio=original.type==='sticker'?1:b.w/Math.max(1,b.h);
      if(width/ratio>height)height=width/ratio;else width=height*ratio;
    }
    const item={...original};
    // Opposite corner remains fixed, even while dragging outward.
    const newWidth=original.type==='sticker'?width*(original.size||78)/b.w:width;
    resizeObject(item,newWidth,height,corner,b);
    return item;
  }
  const distToSegment=(px,py,ax,ay,bx,by)=>{const dx=bx-ax,dy=by-ay;const t=dx*dx+dy*dy?Math.max(0,Math.min(1,((px-ax)*dx+(py-ay)*dy)/(dx*dx+dy*dy))):0;return Math.hypot(px-ax-dx*t,py-ay-dy*t);};
  function nearItem(item,x,y,forEraser=false,tolerance=forEraser?14:9){
    if(globalThis.WindsLayers?.editable(page(),item)===false)return false;
    if(!forEraser&&CREATIVE.erasedAt(item,itemBounds(item),{x,y}))return false;
    const local=CREATIVE.objectPoint(item,{x,y},true);x=local.x;y=local.y;
    const b=selectionBounds(item),padding=['shape','vector'].includes(item.type)?(item.kind==='arrow'?25:Math.max(0,(item.size||3)/2)):0;
    if(x<b.x-tolerance-padding||x>b.x+b.w+tolerance+padding||y<b.y-tolerance-padding||y>b.y+b.h+tolerance+padding)return false;
    if(!forEraser&&item.type==='shape')return CREATIVE.shapeHit(item,{x,y},tolerance);
    if(!forEraser&&item.type==='vector')return window.WindsVector.hit(item,x,y,tolerance);
    if(item.type!=='stroke')return true;
    const pts=item.points||[];const reach=item.tool==='artist'?CREATIVE.artistBoundsPadding(item):item.size*(item.tool==='highlighter'?2.5:.7);
    if(pts.length===1)return Math.hypot(x-pts[0][0],y-pts[0][1])<tolerance+(item.tool==='artist'?reach:item.size);
    for(let i=1;i<pts.length;i++)if(distToSegment(x,y,...pts[i-1].slice(0,2),...pts[i].slice(0,2))<tolerance+reach)return true;
    return false;
  }
  function hitTest(x,y,eraser=false){const p=page(),items=p?(globalThis.WindsLayers?.ordered(p)||p.items):[],scale=displayedPageScale($('inkCanvas').getBoundingClientRect())||1,tolerance=eraser?14:8/scale;for(let i=items.length-1;i>=0;i--)if(nearItem(items[i],x,y,eraser,tolerance))return p.items.indexOf(items[i]);return -1;}
  function point(ev,rect=state.drag?.rect){
    rect=rect||$('inkCanvas').getBoundingClientRect();
    const x=(ev.clientX-rect.left)/rect.width,y=(ev.clientY-rect.top)/rect.height;
    const p=ev.pointerType==='pen'&&ev.pressure>0?ev.pressure:.68;
    switch(pageTurn){
      case 90:return {x:y*W,y:(1-x)*H,p};
      case 180:return {x:(1-x)*W,y:(1-y)*H,p};
      case 270:return {x:(1-y)*W,y:x*H,p};
      default:return {x:x*W,y:y*H,p};
    }
  }
  function clampPoint(p){return{x:Math.max(0,Math.min(W,p.x)),y:Math.max(0,Math.min(H,p.y)),p:p.p};}
  function appendPoint(stroke,p){const arr=stroke.points,prev=arr[arr.length-1];if(!prev){arr.push([p.x,p.y,p.p]);return;}const d=Math.hypot(prev[0]-p.x,prev[1]-p.y);if(d>=.55){const pressure=Math.max(.12,Math.min(1,prev[2]*.58+p.p*.42));arr.push([p.x,p.y,pressure]);}else if(d>.03){prev[2]=prev[2]*.72+p.p*.28;}}
  let pinchRAF=0;
  function startNotebookPan(event){
    if(!globalThis.WindsScrollMotion)return;
    state.panMotion=state.panMotion||globalThis.WindsScrollMotion.create({
      element:()=>$('pageScroller'),scope:()=>({account:workspaceId,book:state.activeId}),
      matches:scope=>scope?.account===workspaceId&&scope?.book===state.activeId&&!document.hidden&&!$('editorView').hidden&&!state.pinch&&state.drag?.kind!=='draw'
    });
    state.panMotion.begin(event);
  }
  function queuePinchFrame(){
    if(pinchRAF)return;
    pinchRAF=requestAnimationFrame(()=>{
      pinchRAF=0;const pinch=state.pinch;
      if(!pinch?.next||!page())return;
      const {zoom,center}=pinch.next;
      state.zoom=zoom;
      // Transform only the CSS page width. The high-resolution ink canvas
      // is not re-rendered every time a finger moves.
      resizePage(true);
      const rect=$('pageShell').getBoundingClientRect();
      const scroller=$('pageScroller');
      scroller.scrollLeft+=rect.left+rect.width*pinch.anchorX-center.x;
      scroller.scrollTop+=rect.top+rect.height*pinch.anchorY-center.y;
    });
  }
  let pinchResolutionTimer=0;
  function endPinch(){
    if(pinchRAF){cancelAnimationFrame(pinchRAF);pinchRAF=0;}
    state.pinch=null;state.drag=null;
    // Keep backing-canvas work out of release and the one-finger handoff.
    clearTimeout(pinchResolutionTimer);const scope=clipboardContext();
    const finish=()=>{if(!clipboardMatches(scope))return;if(inputBusy()||state.panMotion?.active()||state.pendingInteractions){pinchResolutionTimer=setTimeout(finish,120);return;}if(adjustInkResolution())renderCanvas();};
    pinchResolutionTimer=setTimeout(finish,180);
  }
  function adjustInkResolution(){
    const next=state.zoom>=1.6?2.75:2;
    if(Math.abs(RENDER_SCALE-next)<.1)return false;
    RENDER_SCALE=next;return true;
  }
  function beginSelectionTransform(ev,rect,p,kind,corner=null){
    const original=page().items[state.selected];if(!original||globalThis.WindsLayers?.editable(page(),original)===false)return;
    const gesture={kind,corner,original,page:page(),scope:clipboardContext(),rect,pointerId:ev.pointerId,pointerType:ev.pointerType,
      startX:p.x,startY:p.y,point:p,dx:0,dy:0,changed:false,frame:0,bounds:selectionBounds(original),preview:original,epoch:state.selectionEpoch};
    state.drag=state.selectionTransform=gesture;queueSelectionTransform(gesture);
  }
  function updateSelectionTransform(gesture,p){
    gesture.point=p;gesture.dx=p.x-gesture.startX;gesture.dy=p.y-gesture.startY;
    if(!gesture.changed&&Math.hypot(gesture.dx,gesture.dy)*displayedPageScale(gesture.rect)<3)return;
    gesture.changed=true;queueSelectionTransform(gesture);
  }
  function prepareSelectionRenderer(p,item,resizing=false){
    const engine=window.WindsSelectionPreview?.create({makeCanvas:()=>document.createElement('canvas'),
      background:(ctx,p)=>{drawTemplate(ctx,p.background?'blank':p.template||'ruled',pageDimensions(p));drawPdfBackground(ctx,p);},
      draw:drawItem,bounds:rotationPaintBounds,rotate:CREATIVE.rotateContext,rect:CREATIVE.objectRect});
    return engine?.prepare(globalThis.WindsLayers?{...p,items:globalThis.WindsLayers.ordered(p)}:p,item,W,H,resizing)?engine:null;
  }
  function queueSelectionTransform(gesture){
    if(gesture.frame)return;
    gesture.frame=requestAnimationFrame(()=>{
      gesture.frame=0;
      if(state.selectionTransform!==gesture||!clipboardMatches(gesture.scope)||page()!==gesture.page)return;
      const original=gesture.original;
      gesture.preview=!gesture.changed?original:gesture.kind==='resize'?resizeDragPreview(gesture,gesture.point):original.type==='stroke'?original:{...original,x:original.x+gesture.dx,y:original.y+gesture.dy};
      if(gesture.changed){
        if(!gesture.prepared){
          gesture.prepared=true;
          gesture.renderer=prepareSelectionRenderer(gesture.page,original,gesture.kind==='resize');
        }
        const ctx=$('pageCanvas').getContext('2d');ctx.setTransform(RENDER_SCALE,0,0,RENDER_SCALE,0,0);
        if(!gesture.renderer?.paint(ctx,gesture.preview,gesture.dx,gesture.dy,gesture.kind==='resize'))paintSelectionFallback(ctx,gesture);
        gesture.painted=true;
      }
      clearInk();drawSelection(inkContext());
      if(gesture.kind==='resize'&&original.type==='text')updateTextBoxSizeControls(gesture.preview);
      else updateSelectionActions();
    });
  }
  function paintSelectionFallback(ctx,gesture){
    const original=gesture.original,preview=gesture.preview;
    const next=gesture.kind==='resize'?rotationPaintBounds(preview):{...rotationPaintBounds(original),x:rotationPaintBounds(original).x+gesture.dx,y:rotationPaintBounds(original).y+gesture.dy};
    const region=interactions.union([gesture.previousBounds||rotationPaintBounds(original),next]);
    if(!gesture.layers)gesture.layers=(globalThis.WindsLayers?.ordered(gesture.page)||gesture.page.items).map(item=>({item,bounds:rotationPaintBounds(item)}));
    ctx.save();
    try{
      ctx.beginPath();ctx.rect(region.x,region.y,region.w,region.h);ctx.clip();
      drawTemplate(ctx,gesture.page.background?'blank':gesture.page.template||'ruled',pageDimensions(gesture.page));drawPdfBackground(ctx,gesture.page);
      for(const layer of gesture.layers){
        if(layer.item===original){ctx.save();if(gesture.kind==='select'&&original.type==='stroke')ctx.translate(gesture.dx,gesture.dy);drawItem(ctx,preview);ctx.restore();}
        else if(interactions.intersects(region,layer.bounds))drawItem(ctx,layer.item);
      }
    }finally{ctx.restore();}
    gesture.previousBounds=next;
  }
  function endSelectionTransform(gesture,repaint=true){
    if(gesture.frame)cancelAnimationFrame(gesture.frame);gesture.frame=0;
    if(gesture.renderer)requestAnimationFrame(()=>gesture.renderer.release());
    if(state.selectionTransform!==gesture)return;
    state.selectionTransform=null;
    const restore=()=>{
      if(!clipboardMatches(gesture.scope))return;
      if(state.drag||state.pinch||state.draft||bufferedPenInk){setTimeout(restore,40);return;}
      if(repaint&&gesture.painted)renderCanvas();else{clearInk();drawSelection(inkContext());updateSelectionActions();}
    };
    requestAnimationFrame(restore);
  }
  function pointerDown(ev){
    if(!page()||state.editingText||state.drag?.kind==='rotate')return;
    if(ev.pointerType==='mouse' && ev.button!==0)return;
    if(!state.drag&&!state.pinch||ev.pointerType==='pen')state.panMotion?.stop();
    if(ev.pointerType==='mouse'&&state.drag?.kind==='pan'&&state.drag.pointerType==='mouse'){state.panMotion?.stop();state.drag=null;}
    if(ev.pointerType==='pen'){
      state.lastPenAt=Date.now();
      // A new Apple Pencil contact is definitive evidence that the preceding
      // contact ended. Some WebKit builds omit pointerup/lostpointercapture,
      // leaving state.drag set and causing every subsequent letter to be lost.
      // Do not throw away the previous stroke: finish it before accepting this.
      if(['draw','erase','select','area','areaMove'].includes(state.drag?.kind)){
        finishPointer({pointerId:state.drag.pointerId},true);
      }
      if(!state.stylusSeen){
        state.stylusSeen=true;
        // Do not silently change the user's input mode. Safari may report
        // mixed pointer types during rapid Pencil contacts; auto-switching
        // to stylus-only can mistakenly reject valid contacts. Users may
        // keep their explicit input choice even though Stylus only is the default.
      }
      // A resting finger/palm must NEVER lock out the next Apple Pencil stroke.
      if(state.drag?.pointerId!==undefined && state.drag.pointerId!==ev.pointerId && state.drag.pointerType==='touch'){
        const previous=state.drag.pointerId;
        finishPointer({pointerId:previous},true);
      }
      if(state.drag?.kind==='pan' || state.pinch){state.drag=null;state.pinch=null;}
      state.pointers.clear();
    }
    const sincePencil=Date.now()-state.lastPenAt;
    if(ev.pointerType==='touch'){
      // Track two contacts even when finger drawing is enabled. The former
      // implementation restricted zoom to the Stylus-only toggle.
      state.pointers.set(ev.pointerId,{x:ev.clientX,y:ev.clientY});
      if(state.pointers.size===2 && state.drag?.pointerType!=='pen'){
        const contacts=[...state.pointers.values()];
        const center={x:(contacts[0].x+contacts[1].x)/2,y:(contacts[0].y+contacts[1].y)/2};
        const rect=$('pageShell').getBoundingClientRect();
        const distance=Math.max(12,Math.hypot(contacts[0].x-contacts[1].x,contacts[0].y-contacts[1].y));
        // Remove accidental finger ink as the second finger establishes zoom.
        if(state.drag?.pointerType==='touch'){
          const rollback=state.drag.kind!=='pan';state.panMotion?.stop();
          if(state.drag.kind==='erase')eraserPreview?.complete(state.drag);
          state.drag=null;state.draft=null;
          $('pageShell').classList.remove('is-handdrawing');
          if(rollback)renderCanvas();
        }
        state.pinch={distance,zoom:state.zoom,anchorX:(center.x-rect.left)/rect.width,anchorY:(center.y-rect.top)/rect.height};
        for(const id of state.pointers.keys())try{ev.currentTarget.setPointerCapture(id);}catch{}
        if(ev.cancelable)ev.preventDefault();return;
      }
      if(state.pinch){if(ev.cancelable)ev.preventDefault();return;}
      if(state.drag || state.pointers.size!==1)return;
      // A single palm contact after Pencil input must never begin a stroke.
      if(sincePencil<PALM_GUARD_MS&&state.tool!=='pan'){if(ev.cancelable)ev.preventDefault();return;}
      if(state.penOnly){
        state.drag={kind:'pan',pointerId:ev.pointerId,pointerType:'touch',lastX:ev.clientX,lastY:ev.clientY};
        if(globalThis.WindsScrollMotion)startNotebookPan(ev);
        try{ev.currentTarget.setPointerCapture(ev.pointerId);}catch{}
        if(ev.cancelable)ev.preventDefault();return;
      }
    }
    const rect=$('inkCanvas').getBoundingClientRect();
    const p=clampPoint(point(ev,rect));
    if(state.drag || state.pinch || (state.penOnly && ev.pointerType==='touch'))return;
    if(ev.cancelable)ev.preventDefault();
    if(globalThis.WindsLayers?.canDraw(page())===false&&(state.tool==='text'||['pen','highlighter','artist'].includes(state.tool)||CREATIVE.isShapeKind(state.tool))){toast('This layer is hidden or locked. Choose another layer in Layers & tracing.');return;}
    if(state.tool==='text'){
      const at=hitTest(p.x,p.y);
      if(at!==-1&&page().items[at].type==='text')beginText(p.x,p.y,at);else beginText(p.x,p.y);
      return;
    }
    try{ev.currentTarget.setPointerCapture(ev.pointerId);}catch(err){}
    if(state.tool==='eraser'){
      state.drag={kind:'erase',pointerId:ev.pointerId,pointerType:ev.pointerType,rect,scope:clipboardContext(),originals:page().items.slice(),points:[],radius:state.eraserSize/2,inkOnly:state.eraserInkOnly};eraseAt(p.x,p.y);return;
    }
    if(state.tool==='pan'){state.drag={kind:'pan',pointerId:ev.pointerId,pointerType:ev.pointerType,lastX:ev.clientX,lastY:ev.clientY};if(globalThis.WindsScrollMotion)startNotebookPan(ev);return;}
    const group=activeGroup();
    const insideGroup=group&&window.WindsInteractions.contains(group.bounds,{x:p.x,y:p.y,w:0,h:0},8);
    if(state.tool==='area'||(state.tool==='select'&&insideGroup)){
      state.selectionEpoch=(state.selectionEpoch||0)+1;
      state.drag={kind:insideGroup?'areaMove':'area',pointerId:ev.pointerId,pointerType:ev.pointerType,rect,scope:clipboardContext(),start:p,end:p,dx:0,dy:0,group:insideGroup?group:null,epoch:state.selectionEpoch};if(!insideGroup){state.selected=-1;groupSelection=null;}queueInteractionOverlay();return;
    }
    if(state.tool==='select'){
      state.selectionEpoch=(state.selectionEpoch||0)+1;groupSelection=null;
      composeInkNow();
      const existing=page().items[state.selected];
      const corner=resizeHit(existing,p);
      if(corner){
        beginSelectionTransform(ev,rect,p,'resize',corner);return;
      }
      const idx=hitTest(p.x,p.y);state.selected=idx;
      if(idx<0){queueInteractionOverlay();return;}
      beginSelectionTransform(ev,rect,p,'select');return;
    }
    if(['pen','highlighter','artist'].includes(state.tool))state.draft={id:uid(),type:'stroke',tool:state.tool,color:state.color,grade:state.tool==='artist'?state.artistGrade:undefined,...(state.tool==='artist'?{flow:state.artistFlow}:{}),size:state.size,points:[[p.x,p.y,p.p]]};
    else if(CREATIVE.isShapeKind(state.tool))state.draft={id:uid(),type:'shape',kind:state.tool,x:p.x,y:p.y,w:0,h:0,color:state.shapeOutlineColor,size:state.shapeOutlineSize,strokeStyle:state.shapeOutlineStyle,fillColor:state.shapeFillEnabled&&CREATIVE.isFillableShape(state.tool)?state.shapeFillColor:null,fillOpacity:state.shapeFillOpacity};
    else return;
    // Only the pen's incremental strokes remain in the live layer across letters.
    // Highlighter/shape previews retain their full-repaint behavior.
    if(!['pen','artist'].includes(state.tool))composeInkNow();
    clearTimeout(inkComposeTimer);inkComposeTimer=0;
    state.drag={kind:'draw',pointerId:ev.pointerId,pointerType:ev.pointerType,rect,startX:p.x,startY:p.y};
    $('pageShell').classList.add('is-handdrawing');
    if(['pen','artist'].includes(state.tool))drawnIndex=0;
    else clearInk();
    queueInk();
  }
  function updateShapeDraft(item,dx,dy){
    if(item.kind==='square' || item.kind==='circle'){
      const side=Math.max(Math.abs(dx),Math.abs(dy));
      item.w=side*(dx<0?-1:1);item.h=side*(dy<0?-1:1);
    }else if(CREATIVE.isMathShape(item.kind)&&Math.abs(dx)+Math.abs(dy)>3){
      item.w=CREATIVE.mathDragSize(dx);item.h=CREATIVE.mathDragSize(dy);
    }else{item.w=dx;item.h=dy;}
  }
  function pointerMove(ev){
    if(ev.pointerType==='pen'){
      state.lastPenAt=Date.now();
      // Recover when a pressed stylus MOVE arrives without its DOWN event.
      // A new Pencil eraser ID can also reveal a lost previous UP. Hover never
      // starts a stroke or an erase; keep the existing pressed-contact guards.
      const lostEraseStart=state.tool==='eraser'&&state.drag?.kind==='erase'&&state.drag.pointerType==='pen'&&state.drag.pointerId!==ev.pointerId;
      if((!state.drag || lostEraseStart) && !state.pinch && ev.pressure>0.01 &&
         (ev.buttons&1) && ['pen','highlighter','artist','eraser'].includes(state.tool) &&
         !state.editingText && page())pointerDown(ev);
    }
    if(ev.pointerType==='touch'&&state.pointers.has(ev.pointerId))state.pointers.set(ev.pointerId,{x:ev.clientX,y:ev.clientY});
    if(state.pinch){
      if(state.pointers.size>=2){
        const contacts=[...state.pointers.values()];
        const distance=Math.max(12,Math.hypot(contacts[0].x-contacts[1].x,contacts[0].y-contacts[1].y));
        const center={x:(contacts[0].x+contacts[1].x)/2,y:(contacts[0].y+contacts[1].y)/2};
        state.pinch.next={zoom:Math.max(.35,Math.min(8,state.pinch.zoom*distance/state.pinch.distance)),center};
        queuePinchFrame();
      }
      if(ev.cancelable)ev.preventDefault();return;
    }
    if(!state.drag||state.drag.pointerId!==ev.pointerId)return;
    if(ev.cancelable)ev.preventDefault();
    if(state.drag.kind==='pan'){
      if(state.panMotion){state.panMotion.move(ev);return;}
      const scroller=$('pageScroller');scroller.scrollLeft-=ev.clientX-state.drag.lastX;
      scroller.scrollTop-=ev.clientY-state.drag.lastY;state.drag.lastX=ev.clientX;state.drag.lastY=ev.clientY;return;
    }
    const p=clampPoint(point(ev));
    if(['area','areaMove'].includes(state.drag.kind)){state.drag.end=p;state.drag.dx=p.x-state.drag.start.x;state.drag.dy=p.y-state.drag.start.y;queueInteractionOverlay();return;}
    if(state.drag.kind==='erase'){
      const events=ev.getCoalescedEvents?ev.getCoalescedEvents():[];
      for(const sample of events){const q=clampPoint(point(sample));eraseAt(q.x,q.y);}
      eraseAt(p.x,p.y);return;
    }
    if(['select','resize'].includes(state.drag.kind)){updateSelectionTransform(state.drag,p);return;}
    if(state.drag.kind==='draw'&&state.draft){
      if(state.draft.type==='stroke'){
        const events=ev.getCoalescedEvents?ev.getCoalescedEvents():[ev];
        for(const co of events)appendPoint(state.draft,clampPoint(point(co)));
        appendPoint(state.draft,p);
      }else updateShapeDraft(state.draft,p.x-state.drag.startX,p.y-state.drag.startY);
      queueInk();
    }
  }
  function finishPointer(ev,cancelled=false){
    state.pointers.delete(ev.pointerId);
    if(state.pinch){if(state.pointers.size<2){
      endPinch();
      const remaining=state.pointers.entries().next().value;
      if(remaining){const [id,contact]=remaining;state.drag={kind:'pan',pointerId:id,pointerType:'touch',lastX:contact.x,lastY:contact.y};if(globalThis.WindsScrollMotion)startNotebookPan({pointerId:id,pointerType:'touch',clientX:contact.x,clientY:contact.y});}
      else state.pointers.clear();
    }return;}
    if(!state.drag||state.drag.pointerId!==ev.pointerId)return;
    if(state.drag.kind==='pan'){state.panMotion?.end(ev,cancelled);state.drag=null;return;}
    if(['select','resize'].includes(state.drag.kind)&&state.drag.scope){
      const gesture=state.drag;
      if(!cancelled&&Number.isFinite(ev.clientX)&&Number.isFinite(ev.clientY))updateSelectionTransform(gesture,clampPoint(point(ev)));
      state.drag=null;gesture.finished=true;
      if(gesture.changed&&(!cancelled||gesture.pointerType!=='touch'))deferInteraction(gesture);
      else endSelectionTransform(gesture);
      return;
    }
    if(['erase','area','areaMove'].includes(state.drag.kind)){
      const gesture=state.drag;
      if(gesture.kind==='erase'&&!cancelled&&Number.isFinite(ev.clientX)&&Number.isFinite(ev.clientY)){
        const p=clampPoint(point(ev));eraseAt(p.x,p.y);
      }
      state.drag=null;
      // Like handwriting, keep sampled Pencil contacts when WebKit omits an
      // end event or drops capture. Finger cancellation still rolls back so a
      // second finger can establish pinch without leaving an accidental edit.
      if(!cancelled||(gesture.kind==='erase'&&gesture.pointerType==='pen'))deferInteraction(gesture);
      else if(gesture.kind==='erase'&&eraserPreview?.has(gesture)){gesture.cancelledPreview=true;deferInteraction(gesture);}
      else queueInteractionOverlay();return;
    }
    if(state.drag.kind==='draw'&&state.draft){
      if(!cancelled && Number.isFinite(ev.clientX) && Number.isFinite(ev.clientY)){
        const p=clampPoint(point(ev));
        if(state.draft.type==='stroke')appendPoint(state.draft,p);
        else updateShapeDraft(state.draft,p.x-state.drag.startX,p.y-state.drag.startY);
      }
      const item=state.draft;
      if(item.type==='stroke' || Math.abs(item.w)+Math.abs(item.h)>3){
        // Commit the data immediately for undo / export; do not compose an entire
        // page or write IndexedDB at the pen-up boundary.
        rememberAppend(item);page().items.push(item);
        if(item.type==='stroke'&&['pen','artist'].includes(item.tool)){
          if(inkRAF){cancelAnimationFrame(inkRAF);inkRAF=0;}
          paintPendingInk(true);
          state.draft=null;
          bufferedPenItems.push(item);scheduleInkComposition();
        }else{
          state.draft=null;renderCanvas();
        }
        scheduleSave();renderThumbs();
        if((!cancelled||state.drag.pointerType==='pen')&&item.type==='stroke'&&item.tool==='pen')queueShapeRecognition(item,state.drag.rect);
      }else{state.draft=null;renderCanvas();}
    }else if(state.drag.kind==='erase'&&state.drag.changed){scheduleSave();renderThumbs();renderCanvas();}
    else if(['select','resize'].includes(state.drag.kind)&&state.drag.changed){scheduleSave();renderThumbs();renderCanvas();}
    state.drag=null;$('pageShell').classList.remove('is-handdrawing');
  }
  function pointerUp(ev){finishPointer(ev,false);}
  function pointerCancel(ev){finishPointer(ev,true);}
  function pointerLostCapture(ev){
    if(state.drag?.pointerId!==ev.pointerId)return;
    if(state.drag.kind==='rotate')return; // The floating rotation handle owns this contact.
    if(['select','resize'].includes(state.drag.kind)){
      // A delayed loss from a previous contact can arrive after a new DOWN.
      // Keep the newer capture, or recover it while its button is still down.
      const target=ev.currentTarget;
      try{
        if(target?.hasPointerCapture?.(ev.pointerId))return;
        target?.setPointerCapture?.(ev.pointerId);
        if(target?.hasPointerCapture?.(ev.pointerId))return;
      }catch{}
    }
    finishPointer(ev,true);
  }
  function finishActiveStroke(){
    state.panMotion?.stop();
    if(imageCropSession)closeImageCrop();
    if(state.drag?.kind==='rotate')finishObjectRotation(state.drag.finished==='apply');
    else if(state.drag)finishPointer({pointerId:state.drag.pointerId},state.drag.kind==='draw');
  }
  function eraseAt(x,y){const d=state.drag;if(!d||d.kind!=='erase')return;if(!d.previewStarted){d.previewStarted=true;eraserPreview?.begin(d,eraserPreviewKey());}const last=d.points.at(-1);if(!last||Math.hypot(x-last.x,y-last.y)>1){if(d.points.length>=2048)d.points=d.points.filter((_,i)=>i%2===0);d.points.push({x,y});eraserPreview?.add(d,{x,y});}queueInteractionOverlay();}
  function beginText(x,y,idx=-1){
    if(page()?.items[idx]?.stickyNote){
      const scope=clipboardContext(),item=page().items[idx];
      setTimeout(()=>{if(clipboardMatches(scope)&&page().items.includes(item)&&!state.drag&&!state.pinch){setTool('select');state.selected=page().items.indexOf(item);editSelectedText();}},0);return;
    }
    const existing=idx>=0?page().items[idx]:null;
    const item=existing?clone(existing):{id:uid(),type:'text',x,y,w:Math.min(500,W-x-28),...textDefaults(),color:state.color,text:''};
    const editor=$('inlineTextEditor'),rect=$('pageCanvas').getBoundingClientRect(),scale=displayedPageScale(rect);
    editor.hidden=false;editor.style.left=`${item.x*scale}px`;editor.style.top=`${item.y*scale}px`;
    editor.style.width=`${Math.max(100,item.w*scale)}px`;editor.style.height=`${Math.max(65,Math.min(340,((item.text||'').split('\n').length+2)*item.size*window.WindsText.style(item).lineHeight*scale))}px`;
    const format=window.WindsText.style(item);editor.style.fontSize=`${format.size*scale}px`;editor.style.color=item.color;editor.style.fontFamily=window.WindsText.stack(format);editor.style.fontWeight=format.bold?'700':'400';editor.style.fontStyle=format.italic?'italic':'normal';editor.style.textDecoration=format.underline?'underline':'none';editor.style.textAlign=format.align;editor.style.lineHeight=String(format.lineHeight);
    editor.value=item.text;state.editingText={item,idx};editor.focus();editor.setSelectionRange(editor.value.length,editor.value.length);
  }
  function commitText(){
    if(!state.editingText)return;
    const editor=$('inlineTextEditor'),text=editor.value.trimEnd(),{item,idx}=state.editingText;
    state.editingText=null;editor.hidden=true;
    if(!page())return;
    if(text.trim()){
      item.text=text;
      if(idx<0){globalThis.WindsLayers?.assign(item,page());remember();page().items.push(item);}
      else if(text!==page().items[idx]?.text){remember();page().items[idx]=item;}
      else{state.selected=idx;return;}
      state.selected=idx<0?page().items.length-1:idx;
      scheduleSave();renderThumbs();renderCanvas();
    }else if(idx>=0){remember();page().items.splice(idx,1);scheduleSave();renderThumbs();renderCanvas();}
  }
  async function importImage(file){
    if(!file||!file.type.startsWith('image/')){toast('Please select an image file');return;}
    if(file.size>25*1024*1024){toast('Image too large. Use a file smaller than 25 MB.');return;}
    const account=workspaceId,target=page(),scope=clipboardContext();
    if(!target)return;
    try{
      const src=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);});
      const img=new Image();img.src=src;await img.decode();
      await clipboardWait(scope);
      if(account!==workspaceId||target!==page())throw new Error('The destination changed. Insert the image again on the intended page.');
      if(!img.width||!img.height||img.width*img.height>100000000)throw new Error('This image is too large to insert. Use an image under 100 megapixels.');
      const scale=Math.min(1,1500/Math.max(img.width,img.height));const c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.width*scale));c.height=Math.max(1,Math.round(img.height*scale));
      c.getContext('2d').drawImage(img,0,0,c.width,c.height);
      const output=c.toDataURL(file.type==='image/jpeg'?'image/jpeg':'image/png',.9);
      c.width=c.height=1;
      const w=Math.min(650,img.width/img.height*650,650),h=w*img.height/img.width;
      const maxH=900,ratio=Math.min(1,maxH/h);
      const item={id:uid(),type:'image',x:(W-w*ratio)/2,y:120,w:w*ratio,h:h*ratio,src:output};
      if(globalThis.WindsLayers?.canDraw(page())===false)throw Error('Choose an unlocked, visible layer before inserting an image.');
      globalThis.WindsLayers?.assign(item,page());remember();page().items.push(item);state.selected=page().items.length-1;setTool('select');state.selected=page().items.length-1;
      const cached=new Image();cached.src=output;imageCache.set(output,cached);cached.onload=()=>renderCloudChanges(account);
      renderCanvas();renderThumbs();scheduleSave();toast('Image inserted. Use Select to move it.');
    }catch(err){console.error(err);toast(err?.message||'Could not open image');}
  }
  function clearPreparedExport(){
    clearTimeout(preparedExportTimer);if(preparedExport)URL.revokeObjectURL(preparedExport);preparedExport=null;
    const link=$('preparedExportLink');link.hidden=true;link.removeAttribute('href');
  }
  function downloadBlob(blob,name){
    clearPreparedExport();const url=URL.createObjectURL(blob);preparedExport=url;
    const link=$('preparedExportLink');link.href=url;link.download=name;link.textContent=`Download ${name}`;link.hidden=false;
    const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();
    preparedExportTimer=setTimeout(clearPreparedExport,300000);
  }
  async function backup(){
    const account=workspaceId;
    finishActiveStroke();commitText();
    while(state.pendingInteractions)await delay(80);
    if(account!==workspaceId)return;
    await saveNow();
    while(inputBusy()||state.pendingInteractions)await delay(80);
    if(account!==workspaceId)return;
    const json=JSON.stringify({format:'winds-notes-backup',version:1,exportedAt:now(),notebooks:state.notebooks},null,2);
    downloadBlob(new Blob([json],{type:'application/json'}),'WiNDS-Notes-backup.json');
    toast('Backup downloaded');
  }
  async function saveNativeNotebook(){
    const account=workspaceId;finishActiveStroke();while(state.pendingInteractions)await delay(80);if(account!==workspaceId)return;
    const n=notebook();if(!n)return;
    finishActiveStroke();commitText();
    // The native file contains the complete editable notebook: pen sample points,
    // typed text, shapes, imported images, paper styles, and all pages.
    try{
      const json=window.WindsFile.serialize(n);
      downloadBlob(new Blob([json],{type:'application/octet-stream'}),`${filename(n.title)}.winds-notes`);
      toast('Editable WiNDS Notes file saved · choose Save to Files on iPad');
    }catch(err){console.error(err);toast('Could not save this notebook');}
  }
  async function createMandalaPage(designId,scope,valid){
    const check=()=>{
      if(!valid()||scope.workspace!==workspaceId||scope.bookId!==state.activeId)throw Error('The notebook changed. Reopen the coloring studio.');
    };
    check();while(inputBusy()||state.pendingInteractions){await delay(80);check();}
    const target=notebook(),design=CREATIVE.MANDALA_DESIGNS.find(item=>item.id===designId);
    if(!target||!design)throw Error('Choose an available mandala design.');
    if(target.pages.length>=750)throw Error('This notebook has 750 pages. Create a new notebook for coloring.');
    const index=target.pages.findIndex(item=>item.id===scope.pageId);
    if(index<0)throw Error('The original page is no longer available.');
    const prepared=await CREATIVE.prepareMandala(designId);check();
    const numbers=globalThis.WindsColorNumber;
    const canvas=document.createElement('canvas');canvas.width=1400;canvas.height=design.numbered?numbers.HEIGHT*2:1400;
    try{
      const ctx=canvas.getContext('2d');if(!ctx)throw Error('Not enough canvas memory. Close another notebook tab and try again.');
      if(design.numbered){ctx.scale(2,2);numbers.labels(ctx,designId);}
      else CREATIVE.drawMandala(ctx,designId,1400,prepared);
      const src=canvas.toDataURL('image/png'),image=new Image();image.src=src;await image.decode();check();
      const added=makePage('blank','portrait');
      added.items=[
        {id:uid(),type:'text',x:70,y:78,w:700,size:30,color:'#30344c',text:design.name},
        {id:uid(),type:'text',x:70,y:128,w:700,size:15,color:'#74788f',text:design.numbered?'Choose Fill. Tap a color key below the picture, then color matching numbers.':'Choose Fill, then tap a closed section. Undo to try another color.'},
        ...(design.numbered?numbers.items(designId,uid,src):[{id:uid(),type:'image',x:70,y:230,w:700,h:700,src}])
      ];
      // Normal editable page objects keep native files and Drive data compatible.
      const clean=window.WindsFile.validateShared({id:target.id,title:target.title,pages:[added]}).pages[0];
      const proposed={...target,pages:[...target.pages.slice(0,index+1),clean,...target.pages.slice(index+1)]};
      if(window.WindsFile.serialize(proposed).length>window.WindsFile.MAX_FILE_BYTES)throw Error('This notebook would exceed 100 MB. Add coloring pages to a new notebook instead.');
      check();imageCache.set(src,image);target.pages.splice(index+1,0,clean);state.pageIndex=index+1;state.selected=-1;
      syncPageGeometry();resizePage(true);renderEditor();scheduleSave(true);rememberReadingPosition();window.WindsPageStack.focus(clean.id);
      return clean.id;
    }finally{canvas.width=canvas.height=1;}
  }
  async function commitPdfPages(result,context){
    if(context.workspace!==workspaceId)throw Error('The account changed. Reopen the PDF in the intended account.');
    const target=result.append?state.notebooks.find(n=>n.id===context.bookId):null;
    if(result.append&&!target)throw Error('The destination notebook is no longer available.');
    const pages=result.pages.map(p=>({...p,id:uid()})),stamp=now();
    const proposed=target?{...target,pages:[...target.pages,...pages],updatedAt:stamp}:{id:uid(),title:result.title.slice(0,70),cover:'blue',createdAt:stamp,updatedAt:stamp,pages};
    if(proposed.pages.length>750)throw Error('This notebook would exceed 750 pages. Create a new notebook instead.');
    const imported=window.WindsFile.validateShared({...proposed,pages});
    const validated=target?{...target,pages:[...target.pages,...imported.pages],updatedAt:stamp}:imported;
    if(window.WindsFile.serialize(validated).length>window.WindsFile.MAX_FILE_BYTES)throw Error('This notebook would exceed 100 MB. Import fewer pages into a new notebook.');
    await pdfImage(pages[0].background.src).promise;
    if(context.workspace!==workspaceId)throw Error('The account changed. Reopen the PDF in the intended account.');
    if(target){const index=state.notebooks.indexOf(target);if(index<0)throw Error('The destination notebook changed.');state.notebooks[index]={...validated,...(target._sharing?{_sharing:target._sharing}:{})};}
    else state.notebooks.push(validated);
    dirtyAll=true;saveVersion++;await saveNow(true);const saved=!dirtyAll;
    if(context.workspace!==workspaceId)throw Error('The account changed after saving. Open the original account to find these PDF pages.');
    if(!result.reference){$('searchNotebooks').value='';openNotebook(validated.id);if(target)switchPage(target.pages.length);}
    return {saved,id:validated.id};
  }
  async function openEditableFile(file){
    if(!file)return;
    if(file.type==='application/pdf'||/\.pdf$/i.test(file.name)){window.WindsPDFImport.open(file);return;}
    if(file.size>window.WindsFile.MAX_FILE_BYTES){toast('File is too large (100 MB maximum)');return;}
    const account=workspaceId;
    try{
      const source=await file.text();
      while(inputBusy()||state.pendingInteractions)await delay(80);
      if(account!==workspaceId)throw new Error('The account changed. Reopen the file in the intended account.');
      // Parsing validates each object before any current notebook is modified.
      const data=window.WindsFile.parse(source);
      finishActiveStroke();commitText();
      // Re-key imported notebook/page/object IDs, preserving all other data.
      // This is non-destructive: importing never overwrites any existing notebook.
      state.notebooks.push(...data.notebooks);
      dirtyAll=true;saveVersion++;
      await saveNow(true);
      if(account!==workspaceId)return;
      if(dirtyAll){toast('Notebook opened, but device storage could not save it. Export another copy.');}
      $('searchNotebooks').value='';
      if(data.single){openNotebook(data.notebooks[0].id);if(!dirtyAll)toast('Notebook opened · all pages remain editable');}
      else{state.activeId=null;view('library');renderLibrary();if(!dirtyAll)toast(`${data.notebooks.length} notebook${data.notebooks.length===1?'':'s'} imported without replacing existing notes`);}
    }catch(err){
      console.error('WiNDS Notes import:',err);
      toast(err?.message?.slice(0,110)||'Unable to open this notebook file');
    }
  }
  async function exportCurrent(format){
    const n=notebook();if(!n)return;
    commitText();closeMenus();
    if(format==='svg'){
      const item=editableSelection();
      if(item?.type!=='vector')return;
      try{downloadBlob(new Blob([window.WindsVector.svg(item)],{type:'image/svg+xml'}),`${filename(n.title)}-path.svg`);}
      catch(error){toast(error.message);}
      return;
    }
    if(format==='native'){saveNativeNotebook();return;}
    if(format==='json'){await backup();return;}
    const account=workspaceId,title=n.title;finishActiveStroke();
    const button=$('exportBtn');button.disabled=true;button.querySelector('span:last-child').textContent='Working…';
    try{
      if(format==='pdf'){
        const pages=n.pages.slice();
        await exportPdfPages(pages,title,account);
        toast(`Exported ${pages.length} page${pages.length===1?'':'s'} as PDF`);
      }else{
        const exportPage=page(),pageNumber=state.pageIndex+1;await preparePageExport(exportPage,account);
        const c=renderExportCanvas(exportPage);const mime=format==='png'?'image/png':'image/jpeg';
        let blob;
        try{blob=await new Promise(resolve=>c.toBlob(resolve,mime,format==='png'?undefined:.93));}
        finally{c.width=c.height=1;}
        if(!blob)throw Error('Image export not supported');
        if(account!==workspaceId)throw Error('The account changed during export.');
        downloadBlob(blob,`${filename(title)}-page-${pageNumber}.${format==='png'?'png':'jpg'}`);
        toast(`Page ${pageNumber} exported as ${format.toUpperCase()}`);
      }
    }catch(err){console.error(err);toast('Export failed. Try exporting fewer pages.');}
    finally{button.disabled=false;button.querySelector('span:last-child').textContent='Export';}
  }
  async function exportPdfPages(pages,title,account){
    const images=[];
    for(const p of pages){
      await preparePageExport(p,account);
      const canvas=renderExportCanvas(p);
      try{
        const bytes=window.WindsPDF.dataUrlToBytes(canvas.toDataURL('image/jpeg',.9));
        images.push({width:canvas.width,height:canvas.height,bytes});
      }finally{canvas.width=canvas.height=1;}
      await delay(0);
    }
    await preparePageExport(null,account);
    downloadBlob(window.WindsPDF.writePdf(images),`${filename(title)}.pdf`);
  }
  async function organizePages(session,mode){
    const book=notebook(),{scope,original,order,checked}=session;
    if(!clipboardMatches(scope)||!clipboardEnabled()||
      book.pages.length!==original.length||book.pages.some((p,i)=>p.id!==original[i].id||(p.background?.turn||0)!==original[i].turn))
      throw Error('Page order or rotation changed. Reopen the organizer to see the latest pages.');
    const byId=new Map(book.pages.map(p=>[p.id,p]));
    const pages=order.map(({id,turn})=>{
      const p=byId.get(id);
      if((p.background?.turn||0)===turn)return p;
      const background={...p.background};
      if(turn)background.turn=turn;else delete background.turn;
      return {...p,background:Object.freeze(background)};
    });
    if(mode==='apply'){
      composeInkNow();book.pages=pages;
      state.pageIndex=pages.findIndex(p=>p.id===scope.page);
      state.selected=-1;groupSelection=null;
      for(const p of pages)window.WindsPageStack.dirty(p.id);
      syncPageGeometry();resizePage(true);renderEditor();rememberReadingPosition();
      globalThis.WindsStudy?.refreshReference();
      window.WindsPageStack.focus(scope.page);
      scheduleSave(true);
      if(await saveNow(true))toast('Page order and rotation saved');
      return;
    }
    const selected=pages.filter(p=>mode==='exportAnnotated'?p.items.length:checked.has(p.id));
    if(!selected.length)throw Error('Choose at least one page.');
    if(mode==='extract'){
      const copied=selected.map(p=>({...p,items:p.items.map(item=>{
        const link=item.pageLink;
        return link&&!link.book&&!checked.has(link.page)?{...item,pageLink:{...link,book:book.id}}:item;
      })}));
      const title=`${book.title.slice(0,52)} · Extracted pages`;
      const copy=window.WindsFile.parse(window.WindsFile.serialize({...book,title,pages:copied,createdAt:now()})).notebooks[0];
      state.notebooks.push(copy);dirtyAll=true;saveVersion++;
      const saved=await saveNow(true);
      return saved===false?'Extracted pages are open in the library for this session. Device storage could not save them.':
        `Created “${copy.title}” in My notebooks.`;
    }
    const suffix=mode==='exportAnnotated'?'annotated':'selected';
    await exportPdfPages(selected.map(p=>({...p,items:p.items.slice()})),`${book.title}-${suffix}`,scope.account);
    return `Exported ${selected.length} ${selected.length===1?'page':'pages'} as PDF.`;
  }
  function showModal(){
    $('modalBackdrop').hidden=false;$('newNotebookTitle').value='Untitled notebook';$('newPaperStyle').value='ruled';$('newPageOrientation').value='portrait';
    document.querySelectorAll('[data-cover]').forEach((b,i)=>b.classList.toggle('active',i===0));
    setTimeout(()=>$('newNotebookTitle').select(),20);
  }
  function hideModal(){$('modalBackdrop').hidden=true;}
  function createNotebook(){
    const title=$('newNotebookTitle').value.trim()||'Untitled notebook';const cover=document.querySelector('.cover-choice.active')?.dataset.cover||'purple';
    const n=makeNotebook(title,cover,$('newPaperStyle').value,$('newPageOrientation').value);const organization=globalThis.WindsLibraryUI?.newOrganization();if(organization)n.organization=organization;state.notebooks.push(n);scheduleSave(true);hideModal();openNotebook(n.id);toast('Your notebook is ready');
  }
  function deleteNotebook(id){const n=state.notebooks.find(n=>n.id===id);if(!n)return;if(!confirm(n._sharing?`Remove "${n.title}" from this account's library? Other collaborators retain their shared notebook.`:`Permanently delete "${n.title}" and all ${n.pages.length} pages? Export a backup first if needed.`))return;tombstones[id]=globalThis.WindsWorkspaceModel.deletion(n,now(),workspaceActor);state.notebooks=state.notebooks.filter(n=>n.id!==id);if(state.activeId===id){state.activeId=null;view('library');}scheduleSave(true);saveNow(true);renderLibrary();toast(n._sharing?'Shared notebook removed from your library':'Notebook deleted');}
  function showShortcuts(){
    const dialog=$('shortcutsDialog');if(!dialog||dialog.open)return;
    closeMenus();finishActiveStroke();
    if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');
    $('shortcutsClose').focus();
  }
  let openPopup=null;
  function closeMenus(restoreFocus=true){
    if(!openPopup)return;
    const {trigger,menu}=openPopup;
    const focus=restoreFocus&&menu.contains(document.activeElement);
    openPopup=null;
    menu.hidden=true;
    trigger.setAttribute('aria-expanded','false');
    if(trigger.id==='moreOptionsBtn')trigger.setAttribute('aria-controls','moreMenu');
    if(focus)trigger.focus({preventScroll:true});
  }
  function toggleMenu(buttonId,menuId){return togglePopup($(buttonId),$(menuId));}
  function togglePopup(trigger,menu){
    const same=openPopup?.menu===menu&&openPopup.trigger===trigger;
    closeMenus(same);
    if(same)return false;
    openPopup={trigger,menu};
    trigger.setAttribute('aria-controls',menu.id);
    trigger.setAttribute('aria-expanded','true');
    menu.hidden=false;
    menu.scrollTop=0;
    positionMenu(trigger,menu);
    const first=menu.querySelector('[aria-checked="true"]')||menu.querySelector('button:not(:disabled):not([hidden]), a[href]:not([hidden])');
    first?.focus({preventScroll:!menu.classList.contains('shape-menu')});
    return true;
  }
  function positionMenu(trigger,menu){
    const rect=trigger.getBoundingClientRect(),viewport=window.visualViewport;
    const left=(viewport?.offsetLeft||0)+8,top=(viewport?.offsetTop||0)+8;
    const right=left+(viewport?.width||innerWidth)-16,bottom=top+(viewport?.height||innerHeight)-16;
    menu.style.maxWidth=`${right-left}px`;
    const rail=trigger.closest('.toolbar-rail');
    if(rail){
      const bounds=rail.getBoundingClientRect();
      menu.style.maxHeight=`${bottom-top}px`;
      const x=rail.dataset.toolbarSide==='left'?bounds.right+8:bounds.left-8-menu.offsetWidth;
      menu.style.left=`${Math.max(left,Math.min(right-menu.offsetWidth,x))}px`;
      menu.style.right='auto';
      menu.style.top=`${Math.max(top,Math.min(bottom-menu.offsetHeight,rect.top))}px`;
      return;
    }
    const belowY=Math.max(top,Math.min(bottom,rect.bottom+8));
    const aboveY=Math.max(top,Math.min(bottom,rect.top-8));
    const below=bottom-belowY,above=aboveY-top;
    const opensAbove=below<menu.scrollHeight+2&&above>below;
    menu.style.maxHeight=`${Math.max(0,opensAbove?above:below)}px`;
    menu.style.left=`${Math.max(left,Math.min(right-menu.offsetWidth,rect.right-menu.offsetWidth))}px`;
    menu.style.right='auto';
    menu.style.top=`${opensAbove?aboveY-menu.offsetHeight:belowY}px`;
  }
  function repositionPopup(){
    if(!openPopup)return;
    const {trigger,menu}=openPopup;
    if(!trigger.getClientRects().length){closeMenus(false);return;}
    const strip=trigger.closest('#editorToolbar,.toolbar-rail'),rect=trigger.getBoundingClientRect();
    const bounds=strip?.getBoundingClientRect();
    if(bounds&&(rect.right<=bounds.left||rect.left>=bounds.right||rect.bottom<=bounds.top||rect.top>=bounds.bottom)){closeMenus(false);return;}
    positionMenu(trigger,menu);
  }
  function navigatePopup(event){
    const menu=openPopup?.menu;
    if(!menu?.contains(event.target))return;
    const commands=menu.id==='moreMenu';
    if(!commands&&menu.getAttribute('role')!=='menu')return;
    const search=commands&&event.target===$('notebookActionSearch');
    const current=event.target.closest(commands?'button[data-command], a[data-command]':'[role^="menuitem"]');
    if(!search&&!current)return;
    const key=event.key;
    if(!['ArrowDown','ArrowUp','Home','End'].includes(key)&&!(search&&key==='Enter'))return;
    if(search&&['Home','End'].includes(key))return;
    const items=[...menu.querySelectorAll(commands?'button[data-command], a[data-command]':'[role^="menuitem"]')]
      .filter(item=>!item.disabled&&item.getClientRects().length);
    if(!items.length)return;
    if(search&&key==='Enter'){event.preventDefault();items[0].click();return;}
    const index=items.indexOf(current);
    let next=key==='End'||search&&key==='ArrowUp'?items.length-1:0;
    if(index>=0&&key.startsWith('Arrow'))next=(index+(key==='ArrowDown'?1:-1)+items.length)%items.length;
    event.preventDefault();items[next].focus();
  }
  function filterNotebookActions(){
    const words=$('notebookActionSearch').value.toLowerCase().trim().split(/\s+/).filter(Boolean);
    $('menuPageIndicator').parentElement.hidden=words.length>0;
    let count=0;
    for(const group of $('moreMenu').querySelectorAll('[data-command-group]')){
      const heading=group.querySelector('h3').textContent;
      let matched=false;
      for(const item of group.querySelectorAll('[data-command]')){
        const label=`${heading} ${item.textContent} ${item.dataset.keywords||''}`.toLowerCase();
        const visible=!item.hidden&&words.every(word=>label.includes(word));
        item.classList.toggle('command-filtered',!visible);
        if(visible){matched=true;count++;}
      }
      group.hidden=!matched;
    }
    $('notebookActionEmpty').hidden=count>0;
    $('moreMenu').scrollTop=0;
  }
  function openNotebookOptions(event){
    const menu=$('moreMenu'),n=notebook();if(!n)return;
    const selected=['select','area'].includes(state.tool)&&!imageCropSession&&page()?.items[state.selected];
    for(const action of ['editText','copy','copyImage','cut','makeCard','moveSelection','copySelectionTo']){
      menu.querySelector(`[data-action="${action}"]`).hidden=!selected||(action==='editText'&&(selected.type!=='text'||selected.stickyNote||activeGroup()));
    }
    for(const action of ['editNote','foldNote'])menu.querySelector(`[data-action="${action}"]`).hidden=!selected?.stickyNote||Boolean(activeGroup());
    menu.querySelector('[data-action="foldNote"]').textContent=selected?.stickyNote?.collapsed?'Unfold sticky note':'Fold sticky note';
    menu.querySelector('[data-action="pasteInternal"]').disabled=!window.WindsClipboard.hasCopy(workspaceId);
    const linkable=editableSelection();
    menu.querySelector('[data-action="pageLink"]').hidden=!linkable;
    menu.querySelector('[data-action="followLink"]').hidden=!linkable?.pageLink;
    menu.querySelector('[data-action="pdfText"]').hidden=page()?.background?.type!=='pdf';
    menu.querySelector('[data-action="previousPage"]').disabled=state.pageIndex===0;
    menu.querySelector('[data-action="nextPage"]').disabled=state.pageIndex===n.pages.length-1;
    menu.querySelector('[data-action="undo"]').disabled=$('undoBtn').disabled;
    menu.querySelector('[data-action="redo"]').disabled=$('redoBtn').disabled;
    $('menuPageIndicator').textContent=`Page ${state.pageIndex+1} of ${n.pages.length}`;
    $('notebookActionSearch').value='';
    filterNotebookActions();
    if(toggleMenu('moreOptionsBtn','moreMenu')&&event.detail===0)$('notebookActionSearch').focus({preventScroll:true});
  }
  let renameTarget=null;
  function showRename(id){
    const n=state.notebooks.find(book=>book.id===id);
    if(!n)return;
    renameTarget={id,account:workspaceId};
    const input=$('renameNotebookTitle');
    input.value=n.title;
    $('renameDialog').showModal();
    input.focus();input.select();
  }
  function setNotebookTitle(n,value){
    const title=value.trim().slice(0,70)||'Untitled notebook';
    if(n.title!==title){
      n.title=title;scheduleSave(false,false,n);
      if(!$('libraryView').hidden)renderLibrary();
    }
    if(n===notebook())$('notebookTitle').value=n.title;
  }
  function openStickers(trigger='emojiBtn'){
    if(!toggleMenu(trigger,'emojiMenu'))return;
    $('emojiSearch').value='';
    renderEmojiGrid('');
  }
  function selectPdfText(pageId=page()?.id){
    const book=notebook(),index=book?.pages.findIndex(entry=>entry.id===pageId&&entry.background?.type==='pdf');
    if(!(index>=0))return;
    if(!clipboardEnabled()){toast('Finish the current edit, then select PDF text.');return;}
    if(index!==state.pageIndex)switchPage(index);
    if(window.WindsStudy.showReference(book.id,pageId))window.WindsPdfStudy.selectText();
  }
  function runNotebookAction(action){
    closeMenus();
    switch(action){
      case 'undo': undo();break;
      case 'artLayers': void artLayersUI?.open().catch(error=>toast(error.message));break;
      case 'redo': redo();break;
      case 'previousPage': switchPage(state.pageIndex-1);break;
      case 'nextPage': switchPage(state.pageIndex+1);break;
      case 'addPage': addPage();break;
      case 'pages': $('togglePages').click();break;
      case 'fit': setZoom(1);break;
      case 'scroll': setTool('pan');toast('Drag to scroll between notebook pages. Tap Pen to write.');break;
      case 'editText': editSelectedText();break;
      case 'stickyNote': void addStickyNote();break;
      case 'organizeNotebook': globalThis.WindsLibraryUI?.edit(state.activeId);break;
      case 'customizeToolbar': globalThis.WindsToolbarUI?.open();break;
      case 'editNote': editSelectedText();break;
      case 'foldNote': void toggleStickyNote();break;
      case 'copy': window.WindsClipboard.copy();break;
      case 'copyImage': window.WindsClipboard.copyImage();break;
      case 'cut': window.WindsClipboard.copy(true);break;
      case 'paste': window.WindsClipboard.paste();break;
      case 'insertFile': window.WindsClipboard.chooseFile();break;
      case 'pasteInternal': window.WindsClipboard.paste(true);break;
      case 'makeCard': composeStudyCard();break;
      case 'studyCards': window.WindsCards.open();break;
      case 'rename': showRename(state.activeId);break;
      case 'duplicate': duplicatePage();break;
      case 'deletePage': deletePage(page()?.id);break;
      case 'organize': window.WindsPdfStudy.organize();break;
      case 'image': $('imageFileInput').click();break;
      case 'graph': window.WindsGraph.open();break;
      case 'vector': window.WindsVector.open();break;
      case 'stickers': openStickers('moreOptionsBtn');break;
      case 'artist': $('artistBtn').click();break;
      case 'mandalas': window.WindsMandala.open();break;
      case 'colorNumber': window.WindsMandala.openNumbers();break;
      case 'eyedropper': armColorPicker();break;
      case 'fill': armBoundaryFill();break;
      case 'pdf': $('pdfFileInput').click();break;
      case 'pageLink': window.WindsStudy.openLink();break;
      case 'followLink': window.WindsStudy.follow();break;
      case 'browseLinks': setTool('pan');state.followPageLinks=true;toast('Tap a linked object to open its page. Choose Pen to write.');break;
      case 'templates': window.WindsStudy.openTemplates();break;
      case 'reference': window.WindsStudy.openSource();break;
      case 'moveSelection': openSelectionTransfer(true);break;
      case 'copySelectionTo': openSelectionTransfer(false);break;
      case 'pdfText': selectPdfText();break;
      case 'present': window.WindsStudy.startPresentation();break;
      case 'open': $('openNotebookInput').click();break;
      case 'drive': window.WindsDrive?.open();break;
      case 'backup': backup();break;
      case 'restore': $('restoreFileInput').click();break;
      case 'appearance': toggleMenu('moreOptionsBtn','themeMenu');break;
      case 'shortcuts': showShortcuts();break;
      case 'pencilTest': togglePencilDiagnostics(true);break;
      case 'deleteNotebook': deleteNotebook(state.activeId);break;
    }
  }
  function updateToolbarArrows(){
    const strip=$('editorToolbar'),prev=$('toolbarPrev'),next=$('toolbarNext');
    if(!strip)return;
    const overflow=strip.scrollWidth-strip.clientWidth>3;
    prev.hidden=!overflow||strip.scrollLeft<=3;
    next.hidden=!overflow||strip.scrollLeft+strip.clientWidth>=strip.scrollWidth-3;
  }
  let queueToolbarPosition=()=>{};
  function prepareToolbarActions(){
    const left=$('toolbarLeft'),right=$('toolbarRight');
    for(const rail of [left,right]){
      for(const node of [...rail.childNodes]){
        if(node.nodeType===3&&/^(?:null|undefined|\s)+$/.test(node.textContent))node.remove();
      }
    }
    function group(id,className,label,parent){
      const element=$(id)||parent.querySelector('.'+className)||document.createElement('div');
      element.id=id;element.className=className;
      element.setAttribute('role','group');element.setAttribute('aria-label',label);
      parent.append(element);
      return element;
    }
    function actions(parent,entries){
      for(const [action,label,fallback,description,id] of entries){
        const source=$('moreMenu').querySelector(`[data-action="${action}"]`);
        const button=document.querySelector(`[data-rail-action="${action}"]`)||document.createElement('button');
        button.type='button';button.className='toolbar-quick-action';
        button.dataset.railAction=action;button.dataset.railIcon=source?.dataset.icon||fallback;
        button.title=description;button.setAttribute('aria-label',description);
        if(id)button.id=id;
        const caption=document.createElement('span');caption.textContent=label;
        button.replaceChildren(caption);parent.append(button);
      }
    }
    const pages=group('railPageActions','toolbar-page-actions','Notebook pages',left);
    if(!pages.querySelector('.toolbar-page-navigation')){
      const navigation=document.createElement('div');
      navigation.className='toolbar-page-navigation';navigation.setAttribute('role','group');navigation.setAttribute('aria-label','Navigate pages');
      navigation.innerHTML='<button type="button" id="railPreviousPage" class="small-icon-button" data-rail-action="previousPage" data-rail-icon="chevronLeft" aria-label="Previous page" title="Previous page" disabled></button><span id="railPageNumber" aria-label="Current page">1 / 1</span><button type="button" id="railNextPage" class="small-icon-button" data-rail-action="nextPage" data-rail-icon="chevronRight" aria-label="Next page" title="Next page" disabled></button>';
      pages.prepend(navigation);
    }
    actions(pages,[
      ['addPage','Add page','plus','Add a page'],
      ['pages','Pages','pages','Open page thumbnails','railPages'],
      ['duplicate','Duplicate','copy','Duplicate current page'],
      ['organize','Organize','orientation','Organize notebook pages']
    ]);
    $('railPages').setAttribute('aria-pressed',String(state.sidebarOpen));
    const pdf=group('railPdfActions','toolbar-pdf-actions','PDF reading',right);
    const study=group('railStudyActions','toolbar-study-actions','Study tools',right);
    actions(pdf,[
      ['reference','Read beside','pages','Open a notebook or PDF beside your writing page'],
      ['pdf','Import PDF','upload','Import PDF pages']
    ]);
    actions(study,[
      ['studyCards','Cards','paper','Review study cards'],
      ['graph','Graph','graph','Insert an interactive graph'],
      ['templates','Templates','paper','Page templates'],
      ['present','Present','orientation','Present notebook'],
      ['drive','Drive','cloud','Google Drive sync']
    ]);
  }
  function bindToolbarLayout(){
    const key='winds-notes-toolbar-layout-v1',minWidth=540;
    const editor=$('editorView'),stage=$('canvasStage'),handle=$('toolbarLayoutBtn');
    const top=$('editorToolbar'),topWrap=$('toolbarTop'),header=topWrap.parentElement;
    const dock=$('toolbarPageDock'),scroller=$('pageScroller'),paper=$('pageShell');
    const left=$('toolbarLeft'),right=$('toolbarRight'),history=$('toolbarHistory');
    const drawing=$('toolsGroup'),firstDivider=drawing.nextElementSibling,controls=[...top.children];
    const settings=controls.filter(control=>control!==drawing&&control!==firstDivider);
    const undo=$('undoBtn'),redo=$('redoBtn'),historyHome=undo.parentElement,historyAnchor=redo.nextElementSibling;
    let preferSides=false,split=false,drag=null,suppressClick=false,layoutTimer=0,positionFrame=0;
    try{preferSides=localStorage.getItem(key)==='sides';}catch{}
    const busy=()=>inputBusy()||state.pendingInteractions||state.widthAdjustment;

    function align(){
      if(editor.hidden||stage.clientWidth<minWidth)return;
      const area=stage.getBoundingClientRect(),viewport=scroller.getBoundingClientRect(),sheet=paper.getBoundingClientRect();
      // Use the visible sheet edges. At high zoom or while panning, the
      // rails stop at the viewport gutters instead of covering the canvas.
      const visibleLeft=Math.max(viewport.left,sheet.left),visibleRight=Math.min(viewport.right,sheet.right);
      const visible=visibleLeft<visibleRight;
      const offsetTop=viewport.top-area.top+Math.max(8,Math.min(64,sheet.top-viewport.top));
      for(const [name,value] of [
        ['--toolbar-page-left',(visible?visibleLeft:viewport.left)-area.left],
        ['--toolbar-page-right',area.right-(visible?visibleRight:viewport.right)],
        ['--toolbar-page-top',offsetTop]
      ]){
        const px=`${Math.round(value)}px`;
        if(stage.style.getPropertyValue(name)!==px)stage.style.setProperty(name,px);
      }
      repositionPopup();
    }
    function position(){
      if(!positionFrame)positionFrame=requestAnimationFrame(()=>{positionFrame=0;align();});
    }
    queueToolbarPosition=position;
    function refresh(){
      clearTimeout(layoutTimer);
      if(!stage.clientWidth)return;
      const fits=stage.clientWidth>=minWidth,wanted=fits&&preferSides;
      if(split!==wanted||stage.hasAttribute('data-toolbar-available')!==fits){
        if(drag||busy()){layoutTimer=setTimeout(refresh,100);return;}
        closeMenus(false);
        const focus=document.activeElement;
        const keepFocus=focus===handle||top.contains(focus)||left.contains(focus)||right.contains(focus)||focus===undo||focus===redo;
        preserveStudyPosition(()=>{
          if(wanted&&!split){
            left.prepend(handle,drawing);history.append(undo,redo);
            right.append($('railPdfActions'),...settings,$('railStudyActions'));
          }else if(split&&!wanted){
            dock.append(handle);top.append(...controls);
            historyHome.insertBefore(undo,historyAnchor);historyHome.insertBefore(redo,historyAnchor);
          }
          split=wanted;
          stage.toggleAttribute('data-toolbar-available',fits);
          stage.dataset.toolbarLayout=split?'sides':'top';
          topWrap.hidden=split;left.hidden=right.hidden=!split;
          dock.hidden=split||!fits;
          historyAnchor.hidden=split;
          resizePage(true);
        });
        if(keepFocus)focus.focus({preventScroll:true});
        align();
        updateToolbarArrows();
      }else position();
      handle.setAttribute('aria-pressed',String(split));
      handle.title=split?
        'Drag to the top bar, or click to return tools to the top':
        'Drag toward either page edge, or click to show side toolbars';
    }
    function select(next){
      preferSides=next;
      try{localStorage.setItem(key,next?'sides':'top');}catch{}
      refresh();
    }
    function target(x,y){
      if(split){
        const bar=drag.bar;
        return x>=bar.left&&x<=bar.right&&y>=bar.top&&y<=bar.bottom?'top':'';
      }
      const bounds=drag.bounds;
      if(y<bounds.top||y>bounds.bottom||x<bounds.left||x>bounds.right)return '';
      return x<=bounds.left+drag.edge||x>=bounds.right-drag.edge?'sides':'';
    }
    function move(event){
      if(drag?.id!==event.pointerId)return;
      if(!drag.moved){
        if(Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<9)return;
        drag.moved=true;
        closeMenus(false);
      }
      editor.dataset.toolbarDrag=split?'top':'sides';
      editor.dataset.toolbarDrop=target(event.clientX,event.clientY);
    }
    function end(complete=false){
      const {id,moved,tracking}=drag;
      drag=null;suppressClick=moved||!complete;
      tracking.abort();
      const drop=complete&&editor.dataset.toolbarDrop;
      delete editor.dataset.toolbarDrag;delete editor.dataset.toolbarDrop;
      if(handle.hasPointerCapture(id))handle.releasePointerCapture(id);
      if(drop)select(drop==='sides');else refresh();
    }
    handle.onpointerdown=event=>{
      if(event.button!==0||drag||busy()||stage.clientWidth<minWidth)return;
      try{handle.setPointerCapture(event.pointerId);}catch{}
      const bounds=stage.getBoundingClientRect(),sheet=paper.getBoundingClientRect();
      const edge=Math.min(bounds.width*.4,Math.max(bounds.width*.18,(bounds.width-sheet.width)/2+40));
      stage.style.setProperty('--toolbar-drop-width',`${edge}px`);
      suppressClick=false;
      const tracking=new AbortController(),options={capture:true,signal:tracking.signal};
      drag={id:event.pointerId,x:event.clientX,y:event.clientY,bounds,edge,bar:header.getBoundingClientRect(),moved:false,tracking};
      // Keep a drag started on the handle out of the writing surface, even if
      // the browser drops pointer capture while crossing onto the paper.
      document.addEventListener('pointermove',moveEvent=>{
        if(drag?.id!==moveEvent.pointerId)return;
        moveEvent.stopPropagation();
        if(moveEvent.pointerType!=='touch'&&!moveEvent.buttons)end();else move(moveEvent);
      },options);
      document.addEventListener('pointerup',upEvent=>{
        if(drag?.id!==upEvent.pointerId)return;
        upEvent.stopPropagation();move(upEvent);end(true);
      },options);
      document.addEventListener('pointercancel',cancelEvent=>{if(drag?.id===cancelEvent.pointerId)end();},options);
      window.addEventListener('blur',()=>{if(drag)end();},{signal:tracking.signal});
      handle.focus({preventScroll:true});
      event.preventDefault();
    };
    handle.onkeydown=event=>{
      if(event.key==='Escape'&&drag){event.preventDefault();end();}
      if(event.key==='Enter'||event.key===' '){
        event.preventDefault();
        if(!event.repeat&&!drag)handle.click();
      }
    };
    handle.onclick=event=>{
      if(suppressClick&&event.detail){suppressClick=false;return;}
      if(!busy()&&stage.clientWidth>=minWidth)select(!split);
    };
    for(const rail of [left,right])rail.addEventListener('scroll',repositionPopup,{passive:true});
    scroller.addEventListener('scroll',position,{passive:true});
    if(window.ResizeObserver){
      new ResizeObserver(refresh).observe(stage);
      const paperResize=new ResizeObserver(position);
      paperResize.observe(paper);paperResize.observe(scroller);
    }else window.addEventListener('resize',refresh,{passive:true});
  }
  function initWorkspaceTools(){
    const ready=()=>!state.drag&&!state.pinch&&!state.pendingInteractions&&!state.editingText&&!state.widthAdjustment&&!state.colorAdjustment&&!imageCropSession&&!globalThis.WindsText?.isOpen()&&!globalThis.WindsPDFImport?.isOpen()&&!globalThis.WindsGraph?.isEditing()&&!globalThis.WindsVector?.isEditing()&&Date.now()-state.lastPenAt>=180;
    globalThis.WindsLibraryUI=globalThis.WindsLibrary.create({account:()=>workspaceId,books:()=>state.notebooks,ready,closeMenus,toast,render:renderLibrary,
      change(book,organization){book.organization=organization;scheduleSave(false,false,book);}});
    globalThis.WindsToolbarUI=globalThis.WindsToolbar.create({account:()=>workspaceId,current:()=>state.tool,run:runNotebookAction,icon,toast,closeMenus,toggleMenu,
      busy:()=>!ready(),changed:()=>{updateToolbarArrows();queueToolbarPosition();}});
  }
  function compactSelectionActions(){
    // Reuse the controls from the HTML so an older cached shell gets the same bar.
    const precision=document.createElement('details');
    precision.id='selectionPrecision';
    precision.hidden=true;
    const summary=document.createElement('summary');
    summary.id='selectionSizeSummary';
    summary.textContent='Size and angle';
    const widthRow=document.createElement('div');
    widthRow.className='selection-width-row';
    widthRow.append($('selectedShrink'),$('selectedWidth').closest('label'),$('selectedGrow'));
    const heightRow=document.createElement('div');
    heightRow.id='selectionHeightRow';
    heightRow.className='selection-width-row';
    heightRow.hidden=true;
    heightRow.innerHTML='<label>Height <input id="selectedHeight" type="number" min="16" max="2200" step="1" aria-label="Selected object height" aria-describedby="textBoxOverflow"> <span>px</span></label><button id="autoTextBoxHeight" type="button" hidden>Auto height</button><span id="textBoxOverflow" role="status" hidden>Text extends beyond the box</span>';
    precision.append(summary,widthRow,heightRow,$('rotationControls'));

    const clear=$('clearAreaSelection'),remove=$('removeSelected');
    clear.textContent='Clear selection';
    remove.textContent='Delete selection';
    remove.hidden=true;
    for(const element of [precision,clear,remove])element.setAttribute('data-command','');
    $('selectionMenuGroup').append(precision,clear,remove);
    const follow=document.createElement('button');follow.id='followPageLink';follow.type='button';follow.hidden=true;
    follow.innerHTML=icon('arrow');follow.title='Open linked page';follow.setAttribute('aria-label','Open linked page');
    for(const [id,name,key] of [['copySelected','Copy','copy'],['cutSelected','Cut','cut']])$(id).innerHTML=icon(key)+`<span>${name}</span>`;
    const paste=document.createElement('button'),more=document.createElement('button');
    paste.id='pasteSelection';paste.type=more.type='button';paste.innerHTML=icon('clipboard')+'<span>Paste</span>';paste.setAttribute('aria-label','Paste on this page');
    paste.onclick=()=>window.WindsClipboard.paste(window.WindsClipboard.hasCopy(workspaceId));
    more.id='selectionMore';more.textContent='⋯';more.title='More selection actions';more.setAttribute('aria-label','More selection actions');more.setAttribute('aria-haspopup','dialog');
    more.onclick=()=>openNotebookOptions({detail:0});
    const editNote=document.createElement('button'),foldNote=document.createElement('button');
    editNote.id='editSelectedNote';editNote.type=foldNote.type='button';editNote.textContent='Open note';editNote.hidden=true;editNote.onclick=editSelectedText;
    foldNote.id='foldSelectedNote';foldNote.hidden=true;foldNote.onclick=()=>void toggleStickyNote();
    $('selectionActions').replaceChildren($('graphControls'),$('vectorControls'),follow,editNote,foldNote,$('copySelected'),$('cutSelected'),paste,more);
  }
  function bind(){
    prepareToolbarActions();
    initWorkspaceTools();
    compactSelectionActions();
    const shapeSnapPopup=$('shapeSnapPopup');
    shapeSnapPopup.onsubmit=event=>{event.preventDefault();applyShapeSnapAction(false);};
    $('restoreFreehandShape').onclick=()=>applyShapeSnapAction(true);
    document.addEventListener('pointerdown',event=>{
      if(!(shapeSnapTimer||shapeSuggestion)||shapeSnapPopup.contains(event.target))return;
      if(event.target===$('inkCanvas'))hideShapeSnapPopup();
      else cancelShapeSnaps();
    },true);
    $('pageScroller').addEventListener('scroll',queueShapePopupPosition,{passive:true});
    window.addEventListener('resize',queueShapePopupPosition);
    window.visualViewport?.addEventListener('resize',queueShapePopupPosition);
    window.visualViewport?.addEventListener('scroll',queueShapePopupPosition);
    if(window.ResizeObserver){
      const observer=new ResizeObserver(queueShapePopupPosition);
      observer.observe($('pageScroller'));observer.observe($('inkCanvas'));
    }
    $('transferSelectionBook').onchange=selectionTransferPages;
    $('transferSelectionForm').onsubmit=event=>{event.preventDefault();commitSelectionTransfer();};
    $('transferSelectionDialog').onclose=()=>{selectionTransfer=null;};
    initStudyTools();
    initArtLayers();
    initGraphs();
    initVectors();
    document.querySelectorAll('[data-rail-action]').forEach(button=>{
      button.insertAdjacentHTML('afterbegin',icon(button.dataset.railIcon,16));
      button.onclick=()=>runNotebookAction(button.dataset.railAction);
    });
    $('notebookActionSearchIcon').innerHTML=icon('search',18);
    document.querySelectorAll('#moreMenu [data-icon]').forEach(button=>button.insertAdjacentHTML('afterbegin',icon(button.dataset.icon,17)));
    $('moreMenu').querySelector('[data-action="previousPage"]').innerHTML=icon('chevronLeft',18);
    $('moreMenu').querySelector('[data-action="nextPage"]').innerHTML=icon('chevronRight',18);
    $('closeNotebookOptions').onclick=()=>closeMenus();
    $('notebookActionSearch').oninput=filterNotebookActions;
    $('editorTutorial').onclick=()=>closeMenus();
    $('moreMenu').onclick=e=>{
      const button=e.target.closest('button[data-action]');
      if(button&&!button.disabled){e.stopPropagation();runNotebookAction(button.dataset.action);}
    };
    $('renameNotebookForm').onsubmit=e=>{
      e.preventDefault();
      const n=renameTarget?.account===workspaceId&&state.notebooks.find(book=>book.id===renameTarget.id);
      $('renameDialog').close();
      if(!n)return;
      setNotebookTitle(n,$('renameNotebookTitle').value);
      if(!$('libraryView').hidden)$('notebookGrid').querySelector(`[data-notebook-menu="${CSS.escape(n.id)}"]`)?.focus({preventScroll:true});
    };
    $('renameDialog').addEventListener('close',()=>{renameTarget=null;});
    $('cancelRename').onclick=()=>$('renameDialog').close();
    $('heroCreate').onclick=$('newNotebook').onclick=showModal;
    $('importPdfHome').onclick=()=>$('pdfFileInput').click();
    $('pdfFileInput').onchange=e=>{const file=e.target.files[0];e.target.value='';if(file)window.WindsPDFImport.open(file);};
    $('studyPdfInput').onchange=e=>{const file=e.target.files[0];e.target.value='';if(file)window.WindsPDFImport.open(file,{reference:true});};
    $('closeModal').onclick=$('cancelModal').onclick=hideModal;
    $('modalBackdrop').addEventListener('click',e=>{if(e.target===$('modalBackdrop'))hideModal();});
    $('newNotebookTitle').addEventListener('keydown',e=>{if(e.key==='Enter')createNotebook();});
    $('createNotebookConfirm').onclick=createNotebook;
    $('coverChoices').onclick=e=>{const button=e.target.closest('[data-cover]');if(!button)return;document.querySelectorAll('[data-cover]').forEach(x=>x.classList.toggle('active',x===button));};
    $('notebookGrid').addEventListener('click',e=>{const favorite=e.target.closest('[data-favorite]');if(favorite){globalThis.WindsLibraryUI?.toggleFavorite(favorite.dataset.favorite);return;}const tag=e.target.closest('[data-tag-filter]');if(tag){globalThis.WindsLibraryUI?.tag(tag.dataset.tagFilter);return;}const menu=e.target.closest('[data-notebook-menu]');if(menu){openNotebookMenu(menu);return;}closeMenus(false);const card=e.target.closest('[data-open]');if(card)openNotebook(card.dataset.open);});
    $('cardScrollNotebook').onclick=()=>{closeMenus(false);openNotebook(menuNotebookId);setTool('pan');};
    $('cardShareNotebook').onclick=()=>{closeMenus();window.WindsSharing?.open(menuNotebookId);};
    $('cardRenameNotebook').onclick=()=>{closeMenus();showRename(menuNotebookId);};
    $('cardOrganizeNotebook').onclick=()=>{closeMenus();globalThis.WindsLibraryUI?.edit(menuNotebookId);};
    $('cardDeleteNotebook').onclick=()=>{closeMenus();deleteNotebook(menuNotebookId);};
    $('notebookGrid').addEventListener('keydown',e=>{
      if((e.key==='Enter'||e.key===' ')&&e.target.matches('[data-open]')){
        e.preventDefault();openNotebook(e.target.dataset.open);
      }
    });
    let librarySearchFrame=0;
    $('searchNotebooks').oninput=()=>{if(!librarySearchFrame)librarySearchFrame=requestAnimationFrame(()=>{librarySearchFrame=0;if(!$('libraryView').hidden)renderLibrary();});};
    $('sortNotebooks').onchange=e=>{try{localStorage.setItem(SORT_KEY,e.target.value);}catch{}renderLibrary();};
    $('heroContinue').onclick=e=>{const {notebook,page}=e.currentTarget.dataset;openNotebook(notebook,page);};
    $('themeBtn').onclick=()=>toggleMenu('themeBtn','themeMenu');
    const syncThemeMenu=()=>document.querySelectorAll('#themeMenu [data-theme-mode]').forEach(b=>b.setAttribute('aria-checked',String(b.dataset.themeMode===window.WindsTheme?.mode)));
    document.querySelectorAll('#themeMenu [data-theme-mode]').forEach(b=>{b.onclick=()=>{window.WindsTheme?.set(b.dataset.themeMode);syncThemeMenu();closeMenus();};});
    syncThemeMenu();
    $('shortcutsClose').onclick=()=>$('shortcutsDialog').close();
    $('shortcutsDialog').addEventListener('click',e=>{if(e.target===$('shortcutsDialog'))$('shortcutsDialog').close();});
    $('goLibrary').onclick=goLibrary;
    $('notebookTitle').addEventListener('change',e=>{const n=notebook();if(n)setNotebookTitle(n,e.target.value);});
    $('undoBtn').onclick=undo;$('redoBtn').onclick=redo;
    $('pasteToolbar').onclick=()=>{closeMenus();void window.WindsClipboard.paste();};
    $('pasteOptionsBtn').onclick=()=>{updatePasteControls();toggleMenu('pasteOptionsBtn','pasteMenu');};
    $('pasteMenu').onclick=event=>{const button=event.target.closest('[data-paste]');if(!button)return;closeMenus();if(button.dataset.paste==='file')window.WindsClipboard.chooseFile();else void window.WindsClipboard.paste(button.dataset.paste==='internal');};
    $('stickyNoteBtn').onclick=()=>void addStickyNote();
    $('exportBtn').onclick=e=>{e.stopPropagation();toggleMenu('exportBtn','exportMenu');};
    $('moreOptionsBtn').onclick=openNotebookOptions;
    $('paperStyleBtn').onclick=e=>{e.stopPropagation();toggleMenu('paperStyleBtn','paperMenu');};
    $('pageOrientationBtn').onclick=e=>{e.stopPropagation();toggleMenu('pageOrientationBtn','orientationMenu');};
    $('emojiBtn').onclick=()=>openStickers();
    $('customColorBtn').onclick=e=>{e.stopPropagation();toggleMenu('customColorBtn','colorMenu');};
    bindBoundaryFill();
    $('shapeFillBtn').onclick=event=>{event.stopPropagation();armBoundaryFill();};
    $('fillSettingsBtn').onclick=showFillMenu;
    $('pickPageColor')?.addEventListener('click',()=>armColorPicker());
    $('pickFillColor')?.addEventListener('click',()=>armColorPicker(true));
    $('shapeMenuBtn').onclick=()=>toggleMenu('shapeMenuBtn','shapeMenu');
    const pickShape=e=>{const option=e.target.closest('[data-shape]');if(option)chooseShape(option.dataset.shape);};
    $('shapeChoices').onclick=$('mathShapeChoices').onclick=pickShape;
    $('openMathShapes').onclick=e=>{e.stopPropagation();toggleMenu('shapeMenuBtn','mathShapeMenu');};
    $('backToShapes').onclick=e=>{e.stopPropagation();toggleMenu('shapeMenuBtn','shapeMenu');};
    $('openVectorFromShapes').onclick=()=>window.WindsVector.open();
    $('activeFillColor').oninput=event=>setFillOptions({color:event.target.value});
    $('shapeFillEnabled').onchange=e=>{setFillOptions({enabled:e.target.checked});applyFillToSelected();};
    $('shapeFillColor').oninput=e=>setFillOptions({color:e.target.value,enabled:true});
    $('shapeFillColor').onchange=()=>applyFillToSelected();
    $('shapeFillOpacity').oninput=e=>setFillOptions({opacity:Number(e.target.value)/100});
    $('shapeFillOpacity').onchange=()=>applyFillToSelected();
    $('shapeOutlineColor').oninput=e=>setFillOptions({outlineColor:e.target.value});
    $('shapeOutlineColor').onchange=()=>applyFillToSelected();
    $('shapeOutlineSize').oninput=e=>setFillOptions({outlineSize:Number(e.target.value)});
    $('shapeOutlineSize').onchange=()=>applyFillToSelected();
    $('shapeOutlineStyle').onchange=e=>{setFillOptions({outlineStyle:e.target.value});applyFillToSelected();};
    $('shapeFillSwatches').onclick=e=>{const b=e.target.closest('[data-fill-color]');if(!b)return;setFillOptions({enabled:true,color:b.dataset.fillColor});applyFillToSelected();};
    $('applyShapeFill').onclick=()=>{if(applyFillToSelected())toast('Selected shape fill updated');else toast('Select a shape first');};
    buildArtistLibrary();
    $('artistSize').oninput=()=>{$('penSize').value=$('artistSize').value;updateSize();};
    $('artistFlow').oninput=()=>{state.artistFlow=Number($('artistFlow').value)/100;renderArtistPreviews();};
    $('artistBtn').onclick=e=>{
      e.stopPropagation();if(state.tool!=='artist')setTool('artist');
      if(toggleMenu('artistBtn','artistMenu')){$('artistSearch').value='';renderArtistPreviews();}
    };
    $('artistSearch').oninput=renderArtistPreviews;
    $('artistMenu').onclick=e=>{const group=e.target.closest('[data-artist-group]');if(group){state.artistGroup=group.dataset.artistGroup;$('artistSearch').value='';renderArtistPreviews();return;}const b=e.target.closest('[data-grade]');if(b)setArtistGrade(b.dataset.grade);};
    $('emojiSearch').oninput=e=>renderEmojiGrid(e.target.value);
    $('stickerCollections').onclick=e=>{
      const button=e.target.closest('[data-sticker-collection]');
      if(!button||!STICKER_COLLECTIONS.some(([id])=>id===button.dataset.stickerCollection))return;
      stickerCollection=button.dataset.stickerCollection;renderEmojiGrid($('emojiSearch').value);
    };
    $('stickerSize').oninput=e=>{$('stickerSizeValue').textContent=e.target.value;};
    $('emojiGrid').onclick=e=>{const btn=e.target.closest('[data-sticker]');if(btn)addSticker(btn.dataset.sticker);};
    $('extendedColors').onclick=e=>{const btn=e.target.closest('[data-more-color]');if(btn){setColor(btn.dataset.moreColor);closeMenus();}};
    $('customColorInput').oninput=e=>setColor(e.target.value,{continuous:true});
    $('customColorInput').onchange=e=>setColor(e.target.value);
    $('customColorInput').onchange=()=>closeMenus();
    document.querySelectorAll('[data-export]').forEach(el=>el.onclick=()=>exportCurrent(el.dataset.export));
    document.querySelectorAll('[data-paper]').forEach(el=>el.onclick=()=>{if(!page()||page().background)return;page().template=el.dataset.paper;closeMenus();renderEditor();scheduleSave();toast('Paper template changed');});
    document.querySelectorAll('[data-orientation]').forEach(el=>el.onclick=()=>setOrientation(el.dataset.orientation));
    function dismissOutsidePopup(e){
      if(!openPopup)return;
      const path=e.composedPath();
      if(!path.includes(openPopup.menu)&&!path.includes(openPopup.trigger))closeMenus(false);
    }
    document.addEventListener('click',dismissOutsidePopup);
    document.addEventListener('focusin',dismissOutsidePopup);
    document.querySelectorAll('[data-tool]').forEach(btn=>{if(!['artist','eraser'].includes(btn.dataset.tool))btn.onclick=()=>setTool(btn.dataset.tool);});
    $('pageScroller').addEventListener('wheel',()=>state.panMotion?.stop(),{passive:true});
    document.addEventListener('pointerdown',event=>{if(event.target!==$('inkCanvas'))state.panMotion?.stop();if(event.target!==$('studyPdfInk'))globalThis.WindsPdfInk?.stopScrolling?.();},{capture:true,passive:true});
    window.addEventListener('blur',()=>{if(state.drag?.kind==='pan'){state.drag=null;state.pointers.clear();}state.panMotion?.stop();});
    $('eraserBtn').onclick=event=>{event.stopPropagation();setTool('eraser');closeMenus();};
    $('eraserSettingsBtn').onclick=event=>{
      event.stopPropagation();
      setTool('eraser',{inkOnly:state.eraserInkOnly});
      toggleMenu('eraserSettingsBtn','eraserMenu');
    };
    $('eraserSize').oninput=event=>setEraserSize(event.target.value);
    $('eraserSizeNumber').oninput=event=>{const size=Number(event.target.value);if(size>=4&&size<=128)setEraserSize(size);};
    $('eraserSizeNumber').onchange=$('eraserSizeNumber').onblur=event=>{setEraserSize(event.target.value);syncEraserControls();};
    document.querySelectorAll('[data-eraser-size]').forEach(button=>button.onclick=()=>setEraserSize(button.dataset.eraserSize));
    $('closeEraserMenu').onclick=()=>{closeMenus();$('eraserBtn').focus();};
    $('colorPalette').onclick=e=>{const b=e.target.closest('[data-color],[data-number-color]');if(b)setColor(b.dataset.numberColor||b.dataset.color);};
    const widthSlider=$('penSize');
    widthSlider.oninput=updateSize;
    widthSlider.onchange=widthSlider.onblur=()=>finishWidthAdjustment(true);
    let widthPointer=null;
    const dragWidth=event=>{
      const {left,width}=widthSlider.getBoundingClientRect(),inset=8;
      const fraction=Math.max(0,Math.min(1,(event.clientX-left-inset)/Math.max(1,width-2*inset)));
      widthSlider.value=Number(widthSlider.min)+fraction*(Number(widthSlider.max)-Number(widthSlider.min));
      updateSize();
    };
    widthSlider.addEventListener('pointerdown',event=>{
      if(widthSlider.disabled||event.button!==0||widthPointer!==null)return;
      try{widthSlider.setPointerCapture(event.pointerId);}catch{return;}
      event.preventDefault();widthSlider.focus({preventScroll:true});widthPointer=event.pointerId;dragWidth(event);
    });
    widthSlider.addEventListener('pointermove',event=>{if(widthPointer===event.pointerId)dragWidth(event);});
    for(const type of ['pointerup','pointercancel','lostpointercapture'])widthSlider.addEventListener(type,event=>{
      if(widthPointer!==event.pointerId)return;
      widthPointer=null;
      const commit=type==='pointerup';
      if(commit)dragWidth(event);
      finishWidthAdjustment(commit);
    });
    widthSlider.addEventListener('keydown',event=>{
      if(event.key!=='Escape'||!state.widthAdjustment)return;
      event.preventDefault();
      if(widthPointer!==null){
        const pointer=widthPointer;widthPointer=null;
        if(widthSlider.hasPointerCapture(pointer))widthSlider.releasePointerCapture(pointer);
      }
      finishWidthAdjustment(false);
    });
    $('toolbarPrev').onclick=()=>$('editorToolbar').scrollBy({left:-230,behavior:'smooth'});
    $('toolbarNext').onclick=()=>$('editorToolbar').scrollBy({left:230,behavior:'smooth'});
    $('editorToolbar').addEventListener('scroll',()=>{updateToolbarArrows();repositionPopup();},{passive:true});
    $('libraryView').addEventListener('scroll',()=>{if(openPopup?.menu.id==='notebookCardMenu')closeMenus(false);},{passive:true});
    window.visualViewport?.addEventListener('resize',repositionPopup);
    window.visualViewport?.addEventListener('scroll',repositionPopup);
    $('editorToolbar').addEventListener('wheel',event=>{
      if(event.target.closest('input'))return;
      if($('editorToolbar').scrollWidth<=$('editorToolbar').clientWidth+3)return;
      if(Math.abs(event.deltaY)>Math.abs(event.deltaX)){
        event.preventDefault();
        $('editorToolbar').scrollLeft+=event.deltaY;
      }
    },{passive:false});
    if(window.ResizeObserver)new ResizeObserver(updateToolbarArrows).observe($('editorToolbar'));
    bindToolbarLayout();
    $('pencilOnly').onchange=e=>{state.stylusPreferenceChanged=true;state.penOnly=e.target.checked;persistInputPreferences();toast(state.penOnly?'Stylus drawing enabled · fingers scroll and pinch':'Finger drawing enabled');};
    $('addPageSidebar').onclick=$('addPageBottom').onclick=$('addPageFloat').onclick=$('addPageTop').onclick=addPage;
    $('thumbList').onclick=e=>{const remove=e.target.closest('[data-remove-page]');if(remove){deletePage(remove.dataset.removePage);return;}const thumb=e.target.closest('[data-page]');if(thumb)switchPage(Number(thumb.dataset.page));};
    $('prevPage').onclick=()=>switchPage(state.pageIndex-1);$('nextPage').onclick=()=>switchPage(state.pageIndex+1);
    $('togglePages').onclick=()=>{state.sidebarOpen=!state.sidebarOpen;updateSidebar();};
    $('editorScrim').onclick=()=>{state.sidebarOpen=false;updateSidebar();};
    $('zoomIn').onclick=()=>changeZoom(state.zoom>=2?.5:.25);
    $('zoomOut').onclick=()=>changeZoom(state.zoom>2?-.5:-.25);
    $('zoomValue').onclick=e=>{e.stopPropagation();toggleMenu('zoomValue','zoomMenu');};
    $('zoomMenu').onclick=e=>{const option=e.target.closest('[data-zoom]');if(!option)return;setZoom(Number(option.dataset.zoom));closeMenus();};
    $('selectedShrink').onclick=()=>{const item=page()?.items[state.selected];if(item)resizeSelectedToWidth(itemBounds(item).w*.85);};
    $('selectedGrow').onclick=()=>{const item=page()?.items[state.selected];if(item)resizeSelectedToWidth(itemBounds(item).w*1.15);};
    $('selectedWidth').onchange=e=>resizeSelectedToWidth(e.target.valueAsNumber);
    $('selectedHeight').onchange=e=>{
      const item=editableSelection();
      if(isTextBox(item)){
        const field=e.target,bounds=itemBounds(item);
        const h=field.value===''&&!field.validity.badInput?null:field.valueAsNumber;
        resizeSelectedDimensions(item,bounds.w,h,bounds);return;
      }
      if(item?.type!=='shape'||!CREATIVE.isMathShape(item.kind))return;
      const bounds=itemBounds(item);
      resizeSelectedDimensions(item,bounds.w,e.target.valueAsNumber,bounds);
    };
    $('autoTextBoxHeight').onclick=()=>{
      const item=editableSelection();
      if(!isTextBox(item))return;
      const bounds=itemBounds(item);
      resizeSelectedDimensions(item,bounds.w,null,bounds);
    };
    $('selectedRotation').onchange=e=>rotateSelectedTo(e.target.valueAsNumber);
    $('rotateSelectedLeft').onclick=()=>rotateSelectedTo(CREATIVE.objectRotation(page()?.items[state.selected])-90);
    $('rotateSelectedRight').onclick=()=>rotateSelectedTo(CREATIVE.objectRotation(page()?.items[state.selected])+90);
    mountObjectTransformHandles();
    bindObjectTransformHandles();
    $('removeSelected').onclick=()=>{closeMenus();deleteSelection();};
    $('clearAreaSelection').onclick=()=>{closeMenus();groupSelection=null;state.selected=-1;renderCanvas();};
    $('eraserMode').onchange=e=>{state.eraserInkOnly=e.target.value==='ink';syncEraserControls();persistEraserPreferences();prepareEraserPreview(true);};
    // Critical iPadOS guard: the canvas must cancel its single-contact Touch
    // Events, not just PointerEvents. Without this, consecutive Apple Pencil
    // contacts can be silently consumed by WebKit's double-tap recognizer.
    const ink=$('inkCanvas');
    for(const type of ['touchstart','touchmove','touchend','touchcancel'])ink.addEventListener(type,preventWritingGesture,{passive:false,capture:false});
    for(const type of ['gesturestart','gesturechange','gestureend'])$('pageScroller').addEventListener(type,e=>{if(e.cancelable)e.preventDefault();},{passive:false});
    ink.addEventListener('pointerdown',pointerDown);ink.addEventListener('pointermove',pointerMove);
    ink.addEventListener('pointerup',pointerUp);ink.addEventListener('pointercancel',pointerCancel);
    initSelectionPageDrag(ink);
    for(const type of ['pointerdown','pointermove','pointerup','pointercancel','touchstart','touchmove','touchend'])
      window.addEventListener(type,recordInputEvent,{capture:true,passive:true});
    $('closePencilDiagnostics').onclick=()=>togglePencilDiagnostics(false);
    $('inkCanvas').addEventListener('dblclick',event=>{if(state.tool!=='select'&&state.tool!=='text')return;const p=point(event),index=hitTest(p.x,p.y);if(page()?.items[index]?.type==='text'){state.selected=index;editSelectedText();}});
    $('copyPencilDiagnostics').onclick=copyPencilDiagnostics;
    $('inkCanvas').addEventListener('contextmenu',e=>e.preventDefault());
    $('pageShell').addEventListener('contextmenu',e=>{if(e.cancelable)e.preventDefault();});
    $('inkCanvas').addEventListener('lostpointercapture',pointerLostCapture);
    $('inlineTextEditor').addEventListener('blur',commitText);
    $('inlineTextEditor').addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();commitText();}});
    $('insertImageBtn').onclick=()=>$('imageFileInput').click();
    $('imageFileInput').onchange=e=>{const f=e.target.files[0];if(f)importImage(f);e.target.value='';};
    $('openNotebookFile').onclick=()=>$('openNotebookInput').click();
    $('openNotebookInput').onchange=e=>{const file=e.target.files[0];e.target.value='';if(file)openEditableFile(file);};
    // Backups use the same complete validation and fresh IDs as native imports.
    $('restoreFileInput').onchange=e=>{const file=e.target.files[0];e.target.value='';if(file)openEditableFile(file);};
    let resizeTimer;window.addEventListener('resize',()=>{repositionPopup();clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(state.drag)return;updateSidebar();resizePage();updateToolbarArrows();},160);});
    document.addEventListener('keydown',e=>{
      if(e.defaultPrevented||e.isComposing||document.querySelector('dialog[open]')||e.target.closest?.('#presentationStage'))return;
      if(e.key==='Escape'&&openPopup){e.preventDefault();closeMenus();return;}
      for(const [backdrop,close] of [['modalBackdrop','closeModal'],['shareBackdrop','shareClose'],['cloudBackdrop','cloudClose']]){
        if($(backdrop).hidden)continue;
        if(e.key==='Escape'){e.preventDefault();$(close).click();}
        return;
      }
      navigatePopup(e);
      if(e.defaultPrevented||openPopup?.menu.contains(e.target))return;
      if(globalThis.WindsText?.isOpen()||globalThis.WindsPDFImport?.isOpen()||!$('pageReader').hidden||!$('sharedAccessBackdrop').hidden||!$('clipboardBackdrop').hidden)return;
      const editing=e.target.closest?.('input,textarea,select,[contenteditable]:not([contenteditable="false"])');
      const modified=e.metaKey||e.ctrlKey||e.altKey;
      const key=e.key.toLowerCase();
      if(imageCropSession){
        if(e.key==='Escape'){e.preventDefault();closeImageCrop();}
        else if((e.metaKey||e.ctrlKey)&&key==='z'&&!editing)e.preventDefault();
        return;
      }
      if(state.drag?.kind==='rotate'){
        if(e.key==='Escape'){e.preventDefault();finishObjectRotation();}
        return;
      }
      if(e.key==='Escape'&&(shapeSuggestion||shapeSnapTimer)){e.preventDefault();cancelShapeSnaps();return;}
      if(editing)return;
      if(e.key==='?'&&!modified){e.preventDefault();showShortcuts();return;}
      if($('editorView').hidden)return;
      if((e.metaKey||e.ctrlKey)&&!e.altKey&&key==='k'){e.preventDefault();if(!inputBusy()&&!state.pendingInteractions)openNotebookOptions({detail:0});return;}
      if((e.metaKey||e.ctrlKey)&&!e.altKey&&key==='z'){e.preventDefault();if(e.shiftKey)redo();else undo();return;}
      if((e.metaKey||e.ctrlKey)&&!e.altKey&&key==='y'){e.preventDefault();redo();return;}
      if(modified)return;
      if(e.key==='Escape'){closeMenus();state.selected=-1;renderCanvas();return;}
      const shortcuts={p:'pen',h:'highlighter',e:'eraser',v:'select',t:'text',s:'pan',l:'area'};
      if(shortcuts[key])setTool(shortcuts[key]);
      else if(key==='r')setTool($('shapeToolBtn')?.dataset.tool||'rectangle');
      else if(key==='i')armColorPicker();
      else if(key==='f')armBoundaryFill();
      if((e.key==='Delete'||e.key==='Backspace')&&state.selected>=0){e.preventDefault();deleteSelection();}
    });
    function saveBeforeLeaving(){finishWidthAdjustment(true);finishActiveStroke();commitText();saveNow(true);}
    document.addEventListener('visibilitychange',()=>{if(document.hidden)saveBeforeLeaving();});
    window.addEventListener('pagehide',saveBeforeLeaving);
  }
  function textDefaults(){return state.textStyle?{...state.textStyle}:{size:Math.max(18,Math.min(40,12+state.size*2.4))};}
  async function addStickyNote(){
    if(!clipboardEnabled())return;
    const scope=clipboardContext();closeMenus();
    try{
      await clipboardWait(scope);if(!clipboardEnabled())return;
      if(globalThis.WindsLayers?.canDraw(page())===false)throw Error('Choose an unlocked, visible layer before adding a note.');
      const rect=$('pageCanvas').getBoundingClientRect(),viewport=$('pageScroller').getBoundingClientRect();
      const anchor=point({clientX:viewport.left+viewport.width*.5,clientY:viewport.top+viewport.height*.35},rect);
      const item={id:uid(),type:'text',x:Math.max(16,Math.min(W-276,anchor.x-130)),y:Math.max(16,Math.min(H-280,anchor.y)),w:260,size:18,color:'#51452f',text:'',stickyNote:{color:'yellow',collapsed:true}};
      window.WindsText.open(item,{...scope,item,version:saveVersion,creating:true});
    }catch(error){if(clipboardMatches(scope))toast(error.message);}
  }
  async function toggleStickyNote(){
    const scope=clipboardContext(),item=editableSelection();if(!item?.stickyNote)return;
    try{
      await clipboardWait(scope);if(editableSelection()!==item||!clipboardEnabled())return;
      remember();const index=page().items.indexOf(item);page().items[index]={...item,stickyNote:{...item.stickyNote,collapsed:!item.stickyNote.collapsed}};
      scheduleSave();renderCanvas();renderThumbs();
    }catch(error){if(clipboardMatches(scope))toast(error.message);}
  }
  function editSelectedText(){
    if(state.drag||state.pinch||globalThis.WindsText.isOpen())return;
    let id=page()?.items[state.selected]?.id;if(state.editingText){id=state.editingText.item.id;commitText();}
    const index=page()?.items.findIndex(item=>item.id===id&&item.type==='text'&&globalThis.WindsLayers?.editable(page(),item)!==false);
    if(!(index>=0)){toast('Use Select to choose a text box, then tap Edit text.');return;}
    composeInkNow();closeMenus();state.selected=index;
    const item=page().items[index];window.WindsText.open(item,{account:workspaceId,book:state.activeId,page:page().id,item,version:saveVersion});
  }
  function applyEditedText(item,scope){
    if(scope.account!==workspaceId||scope.book!==state.activeId||scope.page!==page()?.id)throw Error('The account or page changed. Reopen the text in the intended notebook.');
    if(scope.creating){
      if(scope.version!==saveVersion||state.drag||state.pinch||state.editingText||state.pendingInteractions||imageCropSession)throw Error('This page changed. Close the editor and add your note again.');
      if(globalThis.WindsLayers?.canDraw(page())===false)throw Error('Choose an unlocked, visible layer before adding a note.');
      const next={...item,id:scope.item.id};globalThis.WindsLayers?.assign(next,page(),true);remember();page().items.push(next);setTool('select');state.selected=page().items.length-1;
      scheduleSave();renderCanvas();renderThumbs();toast('Note added · use Select to move it, Open note to read it, or Unfold to show it');return;
    }
    const index=page().items.indexOf(scope.item);if(index<0||scope.version!==saveVersion)throw Error('This notebook changed while editing. Reopen the text to keep its latest content.');
    if(state.drag||state.pinch||state.editingText||state.pendingInteractions||imageCropSession)throw Error('Finish the current interaction before applying text.');
    const next={...scope.item,...item,...window.WindsText.style(item),id:scope.item.id};
    if(JSON.stringify(next)===JSON.stringify(scope.item))return;
    if(globalThis.WindsLayers?.editable(page(),scope.item)===false)throw Error('This note or text layer is locked.');
    remember();if(next.text.trim()){page().items[index]=next;if(!next.stickyNote)state.textStyle=window.WindsText.style(next);state.selected=index;}else{page().items.splice(index,1);state.selected=-1;}
    scheduleSave();renderCanvas();renderThumbs();toast(next.stickyNote?'Note updated · Undo restores the previous note':'Text updated · Undo restores the previous text and formatting');
  }
  // Gesture callbacks only collect coordinates. Geometry, snapshots and page
  // composition run after input is idle, never between Pencil samples.
  let interactionRAF=0,groupSelection=null,interactionQueue=Promise.resolve();
  const interactions=window.WindsInteractions;
  function inputBusy(){return Boolean(globalThis.WindsLibraryUI?.isOpen()||globalThis.WindsToolbarUI?.isOpen()||state.drag||state.pinch||state.editingText||imageCropSession||globalThis.WindsText?.isOpen()||Date.now()-state.lastPenAt<180);}
  async function interactionIdle(){while(inputBusy())await delay(80);}
  function activeGroup(){return groupSelection&&state.selected>=0&&groupSelection.version===saveVersion&&clipboardMatches(groupSelection.scope)?groupSelection:null;}
  function selectionItems(){const group=activeGroup();return (group?page().items.filter(item=>group.ids.has(item.id)):[page()?.items[state.selected]].filter(Boolean)).filter(item=>globalThis.WindsLayers?.editable(page(),item)!==false);}
  function selectGroup(items){
    if(groupSelection?.bitmap)groupSelection.bitmap.width=groupSelection.bitmap.height=1;
    groupSelection=null;if(!items.length){state.selected=-1;return;}
    state.selected=page().items.indexOf(items[0]);const bounds=interactions.union(items.map(clipboardBounds));
    let bitmap=document.createElement('canvas');const scale=Math.min(1,1400/Math.max(bounds.w,bounds.h,1));bitmap.width=Math.max(1,Math.ceil(bounds.w*scale+16));bitmap.height=Math.max(1,Math.ceil(bounds.h*scale+16));
    const ctx=bitmap.getContext('2d');
    if(ctx){try{ctx.scale(scale,scale);ctx.translate(8/scale-bounds.x,8/scale-bounds.y);for(const item of items)drawItem(ctx,item);}catch(error){bitmap.width=bitmap.height=1;throw error;}}
    else{bitmap.width=bitmap.height=1;bitmap=null;}
    groupSelection={ids:new Set(items.map(i=>i.id)),scope:clipboardContext(),version:saveVersion,bounds,bitmap,scale};
  }
  function deleteSelection(){if(!clipboardEnabled())return;const items=selectionItems();if(!items.length)return;const ids=new Set(items.map(i=>i.id));remember();page().items=page().items.filter(i=>!ids.has(i.id));state.selected=-1;groupSelection=null;renderCanvas();renderThumbs();scheduleSave();}
  function queueInteractionOverlay(){if(interactionRAF)return;interactionRAF=requestAnimationFrame(()=>{interactionRAF=0;if(state.drag?.kind==='draw'||bufferedPenItems.length)return;if(eraserPreview?.hasWork()){const ctx=$('pageCanvas').getContext('2d');if(ctx){ctx.setTransform(RENDER_SCALE,0,0,RENDER_SCALE,0,0);eraserPreview.paint(ctx,clipboardContext());}else eraserPreview.beforeRender();}if(state.drag?.kind==='erase'){const ctx=inkContext(),old=state.eraseCursorBounds;if(old)ctx.clearRect(old.x,old.y,old.w,old.h);drawSelection(ctx);const point=state.drag.points.at(-1),r=state.drag.radius+handleSize()+2;if(point)state.eraseCursorBounds={x:point.x-r,y:point.y-r,w:2*r,h:2*r};}else{clearInk();drawSelection(inkContext());}if(eraserPreview?.hasWork())queueInteractionOverlay();});}
  function drawInteractionOverlay(ctx){
    const d=state.drag,group=activeGroup();let box=null;
    if(d?.kind==='erase'){
      const p=d.points.at(-1);if(!p)return true;ctx.save();ctx.strokeStyle='#ed728b';ctx.fillStyle='#ed728b22';ctx.lineWidth=Math.max(1,handleSize()*.2);ctx.beginPath();ctx.arc(p.x,p.y,d.radius,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.restore();return true;
    }
    if(d?.kind==='area')box=interactions.rect(d.start,d.end);
    else if(group){box={...group.bounds};if(d?.kind==='areaMove'){box.x+=d.dx;box.y+=d.dy;ctx.save();ctx.globalAlpha=.8;if(group.bitmap)ctx.drawImage(group.bitmap,box.x-8/group.scale,box.y-8/group.scale,group.bitmap.width/group.scale,group.bitmap.height/group.scale);ctx.restore();}}
    if(!box)return false;ctx.save();ctx.strokeStyle='#6557ed';ctx.fillStyle='#6557ed0b';ctx.lineWidth=Math.max(1,handleSize()*.18);ctx.setLineDash([7,5]);ctx.fillRect(box.x,box.y,box.w,box.h);ctx.strokeRect(box.x-3,box.y-3,box.w+6,box.h+6);ctx.restore();return true;
  }
  function eraserPreviewKey(){return {scope:clipboardContext(),revision:state.erasePreviewRevision||0,width:W,height:H,inkOnly:state.eraserInkOnly};}
  function prepareEraserPreview(explicit=false){
    clearTimeout(eraserPrepareTimer);if(!eraserPreview||state.tool!=='eraser'||!page()||$('editorView').hidden)return false;
    if(state.drag||state.pinch||state.editingText||imageCropSession||globalThis.WindsText?.isOpen()||(!explicit&&inputBusy()))return false;
    const p=page();if(p.background&&!pdfImage(p.background.src).ready)return false;
    if(state.eraserInkOnly&&p.items.some(item=>item.type==='image'&&!imageCache.get(item.src)?.complete))return false;
    return eraserPreview.prepare(eraserPreviewKey(),p.items.filter(item=>globalThis.WindsLayers?.editable(p,item)!==false),ctx=>{drawTemplate(ctx,p.background?'blank':p.template||'ruled',pageDimensions(p));drawPdfBackground(ctx,p);for(const item of globalThis.WindsLayers?.ordered(p)||p.items)if(globalThis.WindsLayers?.editable(p,item)===false||state.eraserInkOnly&&item.type!=='stroke')drawItem(ctx,item);});
  }
  function queueEraserPreparation(wait=0){
    if(!eraserPreview||state.tool!=='eraser'||!page()||$('editorView').hidden||eraserPreview.ready(eraserPreviewKey()))return;
    clearTimeout(eraserPrepareTimer);eraserPrepareTimer=setTimeout(()=>{if(state.pendingInteractions||inputBusy()){queueEraserPreparation(100);return;}prepareEraserPreview();},wait);
  }
  function initEraserPreview(){
    if(!window.WindsEraserPreview)return;eraserPreview=window.WindsEraserPreview.create({makeCanvas:()=>document.createElement('canvas'),bounds:itemBounds,visualBounds:clipboardBounds,localPoint:(item,point)=>CREATIVE.objectPoint(item,point,true)});
  }
  function commitDeferredItems(items,selection=null,eraserOnly=false){
    const target=page(),previous=target.items,selected=state.selected,group=groupSelection;
    if(globalThis.WindsLayers){const ids=new Set(previous.map(item=>item.id));for(const item of items)if(!ids.has(item.id))globalThis.WindsLayers.assign(item,target);globalThis.WindsLayers.invalidate(target);}
    composeInkNow();const h=historyForPage(),undo=h.undo.slice(),redo=h.redo;
    remember();
    try{
      target.items=items;state.selected=-1;groupSelection=null;
      if(selection)selectGroup(selection);
      renderCanvas();
    }catch(error){
      target.items=previous;state.selected=selected;groupSelection=group;h.undo=undo;h.redo=redo;updateHistoryButtons();
      try{renderCanvas();}catch{}
      throw error;
    }
    if(group?.bitmap&&group!==groupSelection)group.bitmap.width=group.bitmap.height=1;
    scheduleSave(false,eraserOnly);if(groupSelection)groupSelection.version=saveVersion;
    renderThumbs();
  }
  function deferInteraction(gesture){
    state.pendingInteractions++;
    interactionQueue=interactionQueue.then(async()=>{
      const transform=['select','resize'].includes(gesture.kind);
      if(transform){
        await delay(0);
        while(state.drag||state.pinch||state.editingText||imageCropSession||globalThis.WindsText?.isOpen()||(['pen','highlighter','artist','eraser'].includes(state.tool)&&inputBusy()))await delay(40);
      }else await interactionIdle();
      if(!clipboardMatches(gesture.scope))return;
      const p=page();
      if(['select','areaMove'].includes(gesture.kind)&&gesture.pageDrop?.released&&gesture.dropMoved){
        await interactionIdle();if(!clipboardMatches(gesture.scope))return;
        if(dropSelectionOnPage(gesture))return;
      }
      if(gesture.cancelledPreview){eraserPreview?.complete(gesture);eraserPreview?.invalidate();renderCanvas();return;}
      if(gesture.kind==='area'){
        if(!['area','select'].includes(state.tool))return;
        if(gesture.epoch!==undefined&&gesture.epoch!==state.selectionEpoch)return;
        const bounds=interactions.rect(gesture.start,gesture.end),chosen=[];
        for(let i=0;i<p.items.length;i++){if(i&&i%40===0){await delay(0);await interactionIdle();if(!clipboardMatches(gesture.scope))return;}const item=p.items[i];if(item.type==='stroke'&&globalThis.WindsLayers?.editable(p,item)!==false&&interactions.contains(bounds,clipboardBounds(item)))chosen.push(item);}
        if(chosen.length>100){toast('Select up to 100 strokes at a time.');return;}
        await interactionIdle();if(gesture.epoch!==undefined&&gesture.epoch!==state.selectionEpoch)return;composeInkNow();selectGroup(chosen);renderCanvas();toast(chosen.length?`${chosen.length} strokes selected · Drag inside the box to move`:'Draw a box around complete handwriting strokes');
      }else if(gesture.kind==='areaMove'){
        const originals=p.items.filter(item=>gesture.group.ids.has(item.id));if(!originals.length||Math.hypot(gesture.dx,gesture.dy)<1)return;
        const moved=interactions.translate(originals,gesture.dx,gesture.dy),byId=new Map(moved.map(i=>[i.id,i]));commitDeferredItems(p.items.map(i=>byId.get(i.id)||i),moved);
      }else if(transform){
        const index=p.items.findIndex(item=>item.id===gesture.original.id);if(index<0)return;
        const current=p.items[index];
        const next=gesture.kind==='resize'?resizeDragPreview({...gesture,original:current,bounds:selectionBounds(current)},gesture.point):interactions.translate([current],gesture.dx,gesture.dy)[0];
        if(gesture.kind==='select'&&Math.hypot(gesture.dx,gesture.dy)<.01)return;
        if(gesture.kind==='resize'&&['x','y','w','h','size'].every(key=>next[key]===current[key]))return;
        const selected=gesture.epoch===state.selectionEpoch?current.id:p.items[state.selected]?.id;
        if(state.selectionTransform===gesture)state.selectionTransform=null;
        commitDeferredItems(p.items.map((item,i)=>i===index?next:item));
        state.selected=p.items.findIndex(item=>item.id===selected);queueInteractionOverlay();updateSelectionActions();
      }else if(gesture.kind==='erase'){
        const edits=[];
        const unchanged=(a,b)=>Boolean(a&&b&&Object.keys(a).filter(k=>k!=='erasures').every(k=>a[k]===b[k])&&Object.keys(b).filter(k=>k!=='erasures').every(k=>a[k]===b[k]));
        for(let i=0;i<gesture.originals.length;i++){
          if(i&&i%20===0){await delay(0);await interactionIdle();if(!clipboardMatches(gesture.scope))return;}
          const item=gesture.originals[i];if(globalThis.WindsLayers?.editable(p,item)===false||gesture.inkOnly&&item.type!=='stroke')continue;
          if(await interactions.eraseHitAsync(item,gesture.points,gesture.radius,clipboardBounds(item),item.tool==='artist'?CREATIVE.artistBoundsPadding(item):(item.size||1)*(item.tool==='highlighter'?2.5:.7),gesture.inkOnly,async()=>{await delay(0);await interactionIdle();if(!clipboardMatches(gesture.scope))throw Error('The page changed during erasing.');})){
            const current=p.items.find(it=>it.id===item.id);if(!unchanged(item,current))continue;
            const mask=CREATIVE.erasurePath(gesture.points,gesture.radius,itemBounds(current),point=>CREATIVE.objectPoint(current,point,true));
            if((current.erasures?.length||0)>=2048||(current.erasures||[]).reduce((n,m)=>n+m.points.length,0)+mask.points.length>200000)throw Error('This object has too many erased areas.');
            edits.push({original:item,mask});
          }
        }
        await interactionIdle();if(!clipboardMatches(gesture.scope))return;
        const byId=new Map();for(const {original,mask} of edits){const current=p.items.find(it=>it.id===original.id);if(unchanged(original,current))byId.set(current.id,{...current,erasures:[...(current.erasures||[]),mask]});}
        const previewPainted=eraserPreview?.complete(gesture);
        if(byId.size)commitDeferredItems(p.items.map(item=>byId.get(item.id)||item),null,true);else if(previewPainted){eraserPreview?.invalidate();renderCanvas();}else queueInteractionOverlay();
      }
    }).catch(error=>{const previewPainted=eraserPreview?.complete(gesture);if(previewPainted&&clipboardMatches(gesture.scope)){eraserPreview?.invalidate();try{renderCanvas();}catch{}}console.error('Deferred page edit:',error);toast(error.code==='CANVAS_MEMORY'?error.message:`Page edit failed: ${String(error.message||'Unknown drawing error').slice(0,150)}`);}).finally(()=>{eraserPreview?.complete(gesture);if(['select','resize'].includes(gesture.kind))endSelectionTransform(gesture);state.pendingInteractions--;queueInteractionOverlay();queueEraserPreparation();});
  }
  function initPageStack(){
    window.WindsPageStack.init({panActive:()=>Boolean(state.panMotion?.active()||globalThis.WindsPdfInk?.scrolling?.()),busy:()=>inputBusy()||Boolean(state.pendingInteractions)||Boolean(boundaryFillSession?.pending)||$('editorView').hidden||globalThis.WindsVector?.isEditing(),scope:clipboardContext,matches:clipboardMatches,dimensions:viewDimensions,availableWidth:availablePageWidth,book:notebook,active:()=>page()?.id,zoom:()=>state.zoom,remove:deletePage,selectPdfText,
      activate:(id,preserve)=>{const index=notebook()?.pages.findIndex(p=>p.id===id);if(index>=0){if(index!==state.pageIndex)switchPage(index,preserve);else if(!preserve)window.WindsPageStack.focus(id);}},
      capture:(canvas,p)=>{
        if(state.draft||state.drag||state.pinch||imageCropSession)return false;
        const source=$('pageCanvas'),ink=$('inkCanvas'),d=pageDimensions(p);
        if(renderedCanvasPage!==p||source.width!==d.width*RENDER_SCALE||source.height!==d.height*RENDER_SCALE)return false;
        canvas.width=Math.min(840,source.width);canvas.height=Math.round(canvas.width*source.height/source.width);
        const ctx=canvas.getContext('2d');ctx.drawImage(source,0,0,canvas.width,canvas.height);
        if(bufferedPenInk&&state.selected<0&&!groupSelection)ctx.drawImage(ink,0,0,canvas.width,canvas.height);
        return true;
      },
      paint:async(canvas,p,scope,current=()=>true)=>{
        if(!current())return false;
        if(p.background)await pdfImage(p.background.src).promise;
        for(const item of p.items){if(!current())return false;if(item.type!=='image')continue;let image=imageCache.get(item.src);if(!image){image=new Image();image.src=item.src;imageCache.set(item.src,image);}if(!image.complete)try{await image.decode();}catch{}}
        await interactionIdle();if(!clipboardMatches(scope)||$('editorView').hidden||!current())return false;
        const d=viewDimensions(p);canvas.width=Math.round(Math.min(840,d.width));canvas.height=Math.round(canvas.width*d.height/d.width);drawPage(viewContext(canvas,p),p);
      }});
  }

  let clipboardPlacement=null;
  let selectionTransfer=null;
  let selectionDropFrame=0,selectionDropGesture=null,selectionDropHighlight=null;
  function selectionDropTarget(location){
    const element=document.elementFromPoint(location.x,location.y);
    if(!element||element.closest('.thumb-actions,.stack-page-delete,.stack-page-pdf-text,button:not(.stack-page-heading),dialog'))return null;
    const thumb=element.closest('[data-thumbnail-page]'),card=element.closest('[data-stack-page]');
    let book=notebook(),id=thumb?.dataset.thumbnailPage||card?.dataset.stackPage,body=thumb||card?.querySelector('.stack-page-body');
    if(element.closest('#studyPdfSurface')){
      const ref=globalThis.WindsStudy?.referencePage?.();
      book=state.notebooks.find(b=>b.id===ref?.book);id=ref?.page;body=$('studyPdfSurface');
    }
    const target=book?.pages.find(p=>p.id===id);
    if(!target||target===page()||!body)return null;
    return {book,page:target,body,thumbnail:Boolean(thumb)};
  }
  function clearSelectionDrop(){
    if(selectionDropFrame)cancelAnimationFrame(selectionDropFrame);selectionDropFrame=0;
    selectionDropHighlight?.classList.remove('selection-drop-target');selectionDropHighlight=null;
    const hint=$('selectionDropHint');if(hint)hint.hidden=true;
  }
  function selectionDropPreview(){
    selectionDropFrame=0;const gesture=selectionDropGesture;
    if(!gesture||state.drag!==gesture||state.pinch||!gesture.dropMoved||!clipboardMatches(gesture.scope)){clearSelectionDrop();return;}
    const location=gesture.pageDrop,target=selectionDropTarget(location),hint=$('selectionDropHint');
    if(selectionDropHighlight!==target?.body){selectionDropHighlight?.classList.remove('selection-drop-target');selectionDropHighlight=target?.body;selectionDropHighlight?.classList.add('selection-drop-target');}
    const text=target?`${target.book===notebook()?'Move':'Copy'} to ${target.book===notebook()?'Page '+(target.book.pages.indexOf(target.page)+1):target.book.title}`:'Drag to another page';
    if(hint.textContent!==text)hint.textContent=text;hint.hidden=false;
    hint.style.transform=`translate3d(${Math.max(8,Math.min(innerWidth-190,location.x+16))}px,${Math.max(8,Math.min(innerHeight-52,location.y+18))}px,0)`;
    for(const id of ['pageScroller','thumbList']){
      const scroll=$(id),rect=scroll.getBoundingClientRect();
      if(location.x<rect.left||location.x>rect.right||location.y<rect.top||location.y>rect.bottom)continue;
      const margin=Math.min(64,rect.height/4),speed=location.y<rect.top+margin?-Math.min(16,(rect.top+margin-location.y)/3):location.y>rect.bottom-margin?Math.min(16,(location.y-rect.bottom+margin)/3):0;
      if(speed){const before=scroll.scrollTop;scroll.scrollTop+=speed;if(scroll.scrollTop!==before)selectionDropFrame=requestAnimationFrame(selectionDropPreview);}
    }
  }
  function initSelectionPageDrag(ink){
    const hint=document.createElement('div');hint.id='selectionDropHint';hint.className='selection-drop-hint';hint.hidden=true;hint.setAttribute('role','status');document.body.append(hint);
    // These listeners only sample coordinates. Target hit-testing and scrolling
    // run in animation frames; object transfer runs in the deferred edit queue.
    ink.addEventListener('pointerdown',event=>{
      const gesture=state.drag;
      if(gesture?.pointerId!==event.pointerId||!['select','areaMove'].includes(gesture.kind))return;
      clearSelectionDrop();selectionDropGesture=gesture;gesture.dropStart={x:event.clientX,y:event.clientY};gesture.pageDrop={...gesture.dropStart,released:false};
    },{passive:true});
    for(const type of ['pointermove','pointerup'])ink.addEventListener(type,event=>{
      const gesture=state.drag;
      if(gesture!==selectionDropGesture||gesture?.pointerId!==event.pointerId||!gesture.dropStart)return;
      gesture.pageDrop={x:event.clientX,y:event.clientY,released:type==='pointerup'};
      if(Math.hypot(event.clientX-gesture.dropStart.x,event.clientY-gesture.dropStart.y)>=6)gesture.dropMoved=true;
      if(type==='pointerup')clearSelectionDrop();
      else if(gesture.dropMoved&&!selectionDropFrame)selectionDropFrame=requestAnimationFrame(selectionDropPreview);
    },{capture:true,passive:true});
    for(const type of ['pointercancel','lostpointercapture'])ink.addEventListener(type,event=>{
      if(selectionDropGesture?.pointerId!==event.pointerId)return;
      if(state.drag===selectionDropGesture&&state.drag?.pointerId===event.pointerId)state.drag.pageDrop=null;
      clearSelectionDrop();
    },{capture:true,passive:true});
  }
  function dropSelectionOnPage(gesture){
    const drop=selectionDropTarget(gesture.pageDrop);
    if(!drop){
      const rect=$('inkCanvas').getBoundingClientRect(),{x,y}=gesture.pageDrop;
      if(x>=rect.left&&x<=rect.right&&y>=rect.top&&y<=rect.bottom)return false;
      toast('Drop on a notebook page, page thumbnail or the side pane.');return true;
    }
    const originals=gesture.kind==='areaMove'?page().items.filter(item=>gesture.group.ids.has(item.id)):page().items.filter(item=>item.id===gesture.original.id);
    if(!originals.length)return true;
    const bounds=interactions.union(originals.map(clipboardBounds)),d=pageDimensions(drop.page),rect=drop.body.getBoundingClientRect();
    const [x,y]=globalThis.WindsPdfText.turnPoint(Math.max(0,Math.min(1,(gesture.pageDrop.x-rect.left)/rect.width)),Math.max(0,Math.min(1,(gesture.pageDrop.y-rect.top)/rect.height)),(360-(drop.page.background?.turn||0))%360);
    const grab=gesture.kind==='areaMove'?gesture.start:{x:gesture.startX,y:gesture.startY};
    const position={x:x*d.width-(drop.thumbnail?bounds.w/2:grab.x-bounds.x),y:y*d.height-(drop.thumbnail?bounds.h/2:grab.y-bounds.y)};
    const edit={move:drop.book===notebook(),scope:gesture.scope,source:page(),originals,items:clone(originals)};
    const placed=performSelectionTransfer(edit,drop.book,drop.page,{position,deferred:true});
    renderEditor();globalThis.WindsStudy?.refreshReference();toast(`${edit.move?'Moved':'Copied'} to ${drop.book.title} · Page ${drop.book.pages.indexOf(drop.page)+1}`);
    const version=saveVersion;
    const focus=()=>{
      if(!clipboardMatches(gesture.scope)||saveVersion!==version)return;
      if(state.pendingInteractions||inputBusy()){setTimeout(focus,80);return;}
      navigateStudyPage(drop.book.id,drop.page.id);setTool('select');
      if(placed.length>1)selectGroup(placed);else state.selected=drop.page.items.indexOf(placed[0]);renderCanvas();
    };
    if(drop.book===notebook())setTimeout(focus,0);
    return true;
  }
  function openSelectionTransfer(move){
    closeMenus();
    if(!clipboardEnabled())return;
    const originals=selectionItems();if(!originals.length){toast('Select an object or handwriting first.');return;}
    selectionTransfer={move,scope:clipboardContext(),source:page(),originals,items:clone(originals)};
    $('transferSelectionTitle').textContent=move?'Move selection to a page':'Copy selection to a notebook or page';
    $('transferSelectionCommit').textContent=move?'Move selection':'Copy selection';
    $('transferSelectionStatus').textContent=move?'The selection stays editable. Undo restores it to its original page.':'Copies stay editable, including handwriting, shapes and text.';
    $('transferSelectionBook').replaceChildren(...state.notebooks.filter(book=>!move||book===notebook()).map(book=>new Option(book.title,book.id)));
    const beside=globalThis.WindsStudy?.referencePage?.();
    $('transferSelectionBook').value=!move&&beside?beside.book:state.activeId;$('transferSelectionBook').disabled=move;
    $('transferSelectionOpen').checked=!beside;selectionTransferPages();$('transferSelectionDialog').showModal();
  }
  function selectionTransferPages(){
    const edit=selectionTransfer,book=state.notebooks.find(b=>b.id===$('transferSelectionBook').value);
    const pages=(book?.pages||[]).map((p,index)=>({p,index})).filter(({p})=>!edit?.move||p!==edit.source);
    $('transferSelectionPage').replaceChildren(...pages.map(({p,index})=>new Option(`Page ${index+1}${p.background?' · PDF':''}`,p.id)));
    const beside=globalThis.WindsStudy?.referencePage?.();
    if(beside?.book===book?.id&&pages.some(({p})=>p.id===beside.page))$('transferSelectionPage').value=beside.page;
    $('transferSelectionCommit').disabled=!pages.length;
    if(!pages.length)$('transferSelectionStatus').textContent='Add another page to this notebook first.';
  }
  function transferPageChanged(book,p){
    dirtyPages.add(p.id);window.WindsPageStack?.dirty(p.id);window.WindsLive?.changed(book.id,p.id);
    scheduleSave(false,false,book);renderThumbs(false,p.id);
  }
  function applyTransferHistory(action,kind){
    const from=kind==='undo'?'undo':'redo',to=kind==='undo'?'redo':'undo';
    const book=state.notebooks.find(b=>b.id===action.book),source=book?.pages.find(p=>p.id===action.source),target=book?.pages.find(p=>p.id===action.target);
    const a=history.get(action.source),b=history.get(action.target);
    if(action.account!==workspaceId||!source||!target||a?.[from].at(-1)!==action||b?.[from].at(-1)!==action){
      toast('Undo newer edits on both pages first. The moved selection is retained.');return false;
    }
    const leaving=kind==='undo'?target:source,arriving=kind==='undo'?source:target;
    const expected=kind==='undo'?action.placed:action.originals,restore=kind==='undo'?action.originals:action.placed;
    if(expected.some(entry=>!globalThis.WindsWorkspaceModel.equal(leaving.items.find(i=>i.id===entry.item.id),entry.item))||restore.some(entry=>arriving.items.some(i=>i.id===entry.item.id))){
      toast('These objects changed on another device. Their current contents are retained.');return false;
    }
    const ids=new Set(expected.map(entry=>entry.item.id));leaving.items=leaving.items.filter(item=>!ids.has(item.id));
    for(const entry of restore)arriving.items.splice(Math.min(entry.index,arriving.items.length),0,clone(entry.item));
    for(const h of [a,b]){h[from].pop();h[to].push(action);}
    state.selected=-1;groupSelection=null;transferPageChanged(book,source);transferPageChanged(book,target);
    renderEditor();globalThis.WindsStudy?.refreshReference();return true;
  }
  function performSelectionTransfer(edit,book,target,{position=null,deferred=false}={}){
    if(!clipboardMatches(edit.scope)||page()!==edit.source||(deferred?inputBusy():!clipboardEnabled())||!target||edit.move&&(book!==notebook()||target===edit.source)||edit.originals.some((item,i)=>!edit.source.items.includes(item)||!globalThis.WindsWorkspaceModel.equal(item,edit.items[i])))throw Error('The selection or destination changed. Close this dialog and select it again.');
    const dimensions=pageDimensions(target),bounds=interactions.union(edit.items.map(clipboardBounds));
    const dx=Math.max(16,Math.min(position?.x??bounds.x,dimensions.width-bounds.w-16))-bounds.x,dy=Math.max(16,Math.min(position?.y??bounds.y,dimensions.height-bounds.h-16))-bounds.y;
    let index=0;const placed=window.WindsClipboard.moveItems(edit.items,dx,dy,()=>edit.move?edit.items[index++].id:uid());
    for(const item of placed)globalThis.WindsLayers?.assign(item,target,true);
    if(!edit.move)for(const item of placed)if(item.pageLink&&!item.pageLink.book)item.pageLink.book=edit.scope.book;
    if(placed.some(item=>target.items.some(existing=>existing.id===item.id)))throw Error('An object with this ID already exists on the destination page.');
    if(!edit.move&&window.WindsFile.serialize({...book,pages:book.pages.map(p=>p===target?{...p,items:[...p.items,...placed]}:p)}).length>window.WindsFile.MAX_FILE_BYTES)throw Error('The copied selection would take this notebook over 100 MB.');
    if(!history.has(target.id))history.set(target.id,{undo:[],redo:[]});const h=history.get(target.id);
    if(edit.move){
      const sourceHistory=historyForPage(),action={kind:'transfer',account:workspaceId,book:book.id,source:edit.source.id,target:target.id,
        originals:edit.originals.map((item,i)=>({item:clone(edit.items[i]),index:edit.source.items.indexOf(item)})).sort((a,b)=>a.index-b.index),
        placed:placed.map((item,index)=>({item:clone(item),index:target.items.length+index}))};
      for(const current of [sourceHistory,h]){current.undo.push(action);if(current.undo.length>70)current.undo.shift();current.redo=[];}
      const ids=new Set(edit.originals.map(item=>item.id));edit.source.items=edit.source.items.filter(item=>!ids.has(item.id));
      state.selected=-1;groupSelection=null;transferPageChanged(notebook(),edit.source);
    }else{h.undo.push({kind:'snapshot',items:clone(target.items)});if(h.undo.length>70)h.undo.shift();h.redo=[];}
    target.items.push(...placed);transferPageChanged(book,target);
    if(!edit.move&&groupSelection&&clipboardMatches(groupSelection.scope))groupSelection.version=saveVersion;
    return placed;
  }
  function commitSelectionTransfer(){
    const edit=selectionTransfer;if(!edit)return;
    const book=state.notebooks.find(b=>b.id===$('transferSelectionBook').value),target=book?.pages.find(p=>p.id===$('transferSelectionPage').value);
    try{
      const placed=performSelectionTransfer(edit,book,target);
      const open=$('transferSelectionOpen').checked;$('transferSelectionDialog').close();selectionTransfer=null;
      globalThis.WindsPdfInk?.focusNotes();
      if(open){navigateStudyPage(book.id,target.id);setTool('select');if(placed.length>1)selectGroup(placed);else state.selected=target.items.indexOf(placed[0]);}
      renderEditor();globalThis.WindsStudy?.refreshReference();toast(`${edit.move?'Moved':'Copied'} to ${book.title} · Page ${book.pages.indexOf(target)+1}`);
    }catch(error){$('transferSelectionStatus').textContent=error.message;}
  }
  function clipboardContext(){return {account:workspaceId,book:state.activeId,page:page()?.id};}
  function clipboardMatches(scope){return scope.account===workspaceId&&scope.book===state.activeId&&scope.page===page()?.id;}
  function clipboardEnabled(){return Boolean(page()&&!globalThis.WindsLibraryUI?.isOpen()&&!globalThis.WindsToolbarUI?.isOpen()&&!$('editorView').hidden&&!state.drag&&!state.pinch&&!state.editingText&&!state.pendingInteractions&&!imageCropSession&&!globalThis.WindsVector?.isEditing()&&!globalThis.WindsGraph?.isEditing()&&!globalThis.WindsText?.isOpen()&&!globalThis.WindsPDFImport?.isOpen()&&$('pageReader').hidden&&$('sharedAccessBackdrop').hidden&&$('shareBackdrop').hidden&&$('cloudBackdrop').hidden&&$('modalBackdrop').hidden);}
  async function clipboardWait(scope){
    while(true){if(!clipboardMatches(scope))throw Error('The account or page changed. Paste again on the intended page.');
      if(!state.drag&&!state.pinch&&!state.editingText&&!state.pendingInteractions&&!imageCropSession&&!globalThis.WindsText?.isOpen()&&Date.now()-state.lastPenAt>=150)return;await delay(100);}
  }
  function clipboardBounds(item){
    const b=selectionBounds(item);if(!CREATIVE.objectRotation(item))return b;
    const corners=[[b.x,b.y],[b.x+b.w,b.y],[b.x,b.y+b.h],[b.x+b.w,b.y+b.h]].map(([x,y])=>CREATIVE.objectPoint(item,{x,y}));
    const x=Math.min(...corners.map(p=>p.x)),y=Math.min(...corners.map(p=>p.y));return {x,y,w:Math.max(...corners.map(p=>p.x))-x,h:Math.max(...corners.map(p=>p.y))-y};
  }
  async function clipboardImage(file,scope){
    if(!/^image\/(png|jpeg|webp|gif)$/.test(file.type)||file.size>25*1024*1024)throw Error('Paste a PNG, JPEG, WebP or GIF image under 25 MB.');
    const url=URL.createObjectURL(file),image=new Image();
    try{image.src=url;await image.decode();await clipboardWait(scope);if(!image.naturalWidth||image.naturalWidth*image.naturalHeight>100000000)throw Error('This image is too large to paste.');
      const scale=Math.min(1,1500/Math.max(image.naturalWidth,image.naturalHeight)),canvas=document.createElement('canvas');canvas.width=Math.round(image.naturalWidth*scale);canvas.height=Math.round(image.naturalHeight*scale);canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
      const src=canvas.toDataURL(file.type==='image/jpeg'?'image/jpeg':'image/png',.9),ratio=Math.min(1,650/image.naturalWidth,900/image.naturalHeight),item={type:'image',x:0,y:0,w:image.naturalWidth*ratio,h:image.naturalHeight*ratio,src};canvas.width=canvas.height=1;
      const cached=new Image();cached.src=src;await cached.decode();if(!clipboardMatches(scope))throw Error('The account or page changed.');imageCache.set(src,cached);return item;
    }finally{URL.revokeObjectURL(url);}
  }
  async function clipboardPng(snapshot,{maxSide=2048,paper=false}={}){
    await clipboardWait(snapshot.scope);const items=snapshot.items||[snapshot.item];
    for(const item of items)if(item.type==='image'){
      let image=imageCache.get(item.src);if(!image){image=new Image();image.src=item.src;await image.decode();imageCache.set(item.src,image);}else if(!image.complete)await image.decode();
    }
    await clipboardWait(snapshot.scope);const b=interactions.union(items.map(clipboardBounds)),padding=8,scale=Math.min(2,maxSide/(b.w+padding*2),maxSide/(b.h+padding*2)),canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.ceil((b.w+padding*2)*scale));canvas.height=Math.max(1,Math.ceil((b.h+padding*2)*scale));const ctx=canvas.getContext('2d');ctx.scale(scale,scale);ctx.translate(padding-b.x,padding-b.y);for(const item of items)drawItem(ctx,item);
    if(paper){ctx.resetTransform();ctx.globalCompositeOperation='destination-over';ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);}
    try{
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,paper?'image/jpeg':'image/png',.9));
      if(!blob)throw Error('Could not copy the selected image.');
      return blob;
    }finally{canvas.width=canvas.height=1;}
  }
  function insertClipboardItems(items,scope,position=null){
    if(!clipboardMatches(scope)||!clipboardEnabled())throw Error('The page changed or writing resumed. Paste again when idle.');
    const bounds=items.map(clipboardBounds),left=Math.min(...bounds.map(b=>b.x)),top=Math.min(...bounds.map(b=>b.y)),width=Math.max(...bounds.map(b=>b.x+b.w))-left,height=Math.max(...bounds.map(b=>b.y+b.h))-top;
    const rect=$('pageCanvas').getBoundingClientRect(),viewport=$('pageScroller').getBoundingClientRect();
    const step=clipboardPlacement?.page===scope.page?(clipboardPlacement.step+1)%6:0;clipboardPlacement={page:scope.page,step};const offset=step*24;
    const anchor=position||point({clientX:viewport.left+viewport.width*.5,clientY:viewport.top+viewport.height*.35},rect);
    const x=Math.max(16,Math.min(W-width-16,anchor.x-width/2+(position?0:offset))),y=Math.max(16,Math.min(H-height-16,anchor.y+(position?-height/2:offset)));
    if(globalThis.WindsLayers?.canDraw(page())===false)throw Error('Choose an unlocked, visible layer before pasting.');
    const pasted=window.WindsClipboard.moveItems(items,x-left,y-top,uid);for(const item of pasted)globalThis.WindsLayers?.assign(item,page(),true);remember();page().items.push(...pasted);setTool('select',{repaint:false});state.selected=page().items.length-1;scheduleSave();if(pasted.length>1)selectGroup(pasted);renderCanvas();renderThumbs();
    for(const item of pasted)window.WindsLive?.append(notebook().id,page().id,item);
  }
  function initClipboard(){
    window.WindsClipboard.init({context:clipboardContext,matches:clipboardMatches,enabled:clipboardEnabled,wait:clipboardWait,
      capture:()=>{
        const originals=selectionItems(),scope=clipboardContext();
        if(!originals.length)return null;
        const items=clone(originals);
        for(const item of items)if(item.pageLink&&!item.pageLink.book)item.pageLink.book=scope.book;
        return {scope,version:saveVersion,originals,original:originals[0],items,item:items[0]};
      },
      remove:snapshot=>{if(!clipboardMatches(snapshot.scope)||snapshot.version!==saveVersion||!clipboardEnabled()||!snapshot.originals.every(item=>page().items.includes(item)))return false;remember();const originals=new Set(snapshot.originals);page().items=page().items.filter(item=>!originals.has(item));state.selected=-1;groupSelection=null;renderCanvas();renderThumbs();scheduleSave();return true;},
      png:clipboardPng,imageItem:clipboardImage,textItem:text=>({type:'text',x:0,y:0,w:Math.min(500,W-56),...textDefaults(),color:state.color,text}),
      pdfQuote:target=>{
        const focused=target===document?document.activeElement:target;
        return focused?.closest?.('#studyPane')?window.WindsPdfStudy.captureQuote():null;
      },
      changed:()=>{updatePasteControls();if(page()&&!$('editorView').hidden&&!inputBusy())updateSelectionActions();},
      insert:insertClipboardItems,toast});
    updatePasteControls();
  }
  function updatePasteControls(){
    const info=window.WindsClipboard.status(workspaceId);
    $('pasteToolbar').disabled=info.busy;$('pasteToolbar').setAttribute('aria-busy',String(info.busy));
    $('pasteToolbar').classList.toggle('has-copy',Boolean(info.count));
    $('pasteOptionsBtn').disabled=info.busy;
    $('pasteCopiedOption').disabled=info.busy||!info.count;
    $('pasteCopiedDescription').textContent=info.count?info.label:'Copy a selection in WiNDS to use it here';
    $('pasteInternal').disabled=!info.count;
  }
  function editableSelection(){const item=state.tool==='select'&&!activeGroup()?page()?.items[state.selected]:null;return item&&globalThis.WindsLayers?.editable(page(),item)!==false?item:null;}
  function prepareObjectEditor(){closeMenus();cancelBoundaryFill(true);finishActiveStroke();commitText();composeInkNow();}
  function templateStorage(key,scope,mutate){
    if(scope.account!==workspaceId)throw Error('The workspace changed.');
    if(persistence==='localstorage'){
      const name=`${workspaceLocalStorageKey()}-${key}`,previous=JSON.parse(localStorage.getItem(name)||'[]');
      if(!mutate)return Promise.resolve(previous);
      const next=mutate(previous);localStorage.setItem(name,JSON.stringify(next));return Promise.resolve(next);
    }
    return new Promise((resolve,reject)=>{
      const tx=database.transaction('meta',mutate?'readwrite':'readonly'),meta=tx.objectStore('meta');
      const request=meta.get(key);let result,problem;
      request.onsuccess=()=>{
        try{
          if(scope.account!==workspaceId)throw Error('The workspace changed.');
          result=request.result||[];
          if(mutate){result=mutate(result);meta.put(result,key);}
        }catch(error){problem=error;tx.abort();}
      };
      tx.oncomplete=()=>resolve(result);
      tx.onabort=tx.onerror=()=>reject(problem||tx.error||Error('Page templates could not be saved.'));
    });
  }
  const cardKey='study-card-v1:',cardImageKey='study-card-image-v1:';
  async function studyCardStorage(account,{id,mutate,image,media=false}={}){
    const check=()=>{if(account!==workspaceId)throw Error('The workspace changed.');};
    check();
    if(persistence==='localstorage'){
      const prefix=`${workspaceLocalStorageKey()}-${cardKey}`;
      const read=key=>JSON.parse(localStorage.getItem(key));
      if(!id)return Object.keys(localStorage).filter(key=>key.startsWith(prefix)).map(key=>read(key)?.card).filter(Boolean);
      const key=prefix+id,previous=read(key);
      if(media)return previous?.image;
      const card=mutate(previous?.card);
      if(card)localStorage.setItem(key,JSON.stringify({card,image:image??previous?.image}));
      else localStorage.removeItem(key);
      return card;
    }
    return new Promise((resolve,reject)=>{
      const tx=database.transaction('meta',mutate?'readwrite':'readonly'),store=tx.objectStore('meta');
      const request=id?store.get((media?cardImageKey:cardKey)+id):store.getAll(IDBKeyRange.bound(cardKey,cardKey+'\uffff'));
      let result,problem;
      request.onsuccess=()=>{
        try{
          check();
          result=mutate?mutate(request.result):request.result;
          if(!mutate)return;
          if(result){
            store.put(result,cardKey+id);
            if(image)store.put(image,cardImageKey+id);
          }else{
            store.delete(cardKey+id);store.delete(cardImageKey+id);
          }
        }catch(error){problem=error;tx.abort();}
      };
      tx.oncomplete=()=>resolve(result);
      tx.onabort=tx.onerror=()=>reject(problem||tx.error||Error('Study cards could not be saved.'));
    });
  }
  function composeStudyCard(quote){
    if(!clipboardEnabled())return;
    const scope=quote?.scope||clipboardContext();
    if(!clipboardMatches(scope))return;
    const items=quote?[quote.item]:selectionItems();
    if(!items.length)return;
    const original={book:scope.book,page:scope.page,item:items[0].id};
    const link=items.length===1&&items[0].pageLink;
    const source=link?.pdfRegion?{
      primary:{...link,book:link.book||scope.book},...(!quote?{fallback:original}:{})
    }:{primary:original};
    window.WindsCards.compose({scope,source,items});
  }
  function resolveStudyCardSource(source){
    for(const location of [source?.primary,source?.fallback]){
      if(!location)continue;
      const book=state.notebooks.find(n=>n.id===location.book);
      const target=book?.pages.find(p=>p.id===location.page);
      if(target&&(!location.pdfRegion||target.background))return location;
    }
    return null;
  }
  function navigateStudyPage(bookId,pageId,itemId){
    const book=state.notebooks.find(book=>book.id===bookId),index=book?.pages.findIndex(p=>p.id===pageId);
    if(!(index>=0))return false;
    if(bookId===state.activeId)switchPage(index);else openNotebook(bookId,pageId);
    if(itemId){
      const itemIndex=page()?.items.findIndex(item=>item.id===itemId);
      if(!(itemIndex>=0))return false;
      setTool('select',{repaint:false});state.selected=itemIndex;renderCanvas();
      const box=clipboardBounds(page().items[itemIndex]);
      const [x,y]=window.WindsPdfText.turnPoint((box.x+box.w/2)/W,(box.y+box.h/2)/H,pageTurn);
      const rect=$('inkCanvas').getBoundingClientRect(),scroller=$('pageScroller'),view=scroller.getBoundingClientRect();
      scroller.scrollTop+=rect.top+y*rect.height-view.top-view.height/2;
      scroller.scrollLeft+=rect.left+x*rect.width-view.left-view.width/2;
    }
    return true;
  }
  function openStudyCardSource(location){
    const {book,page:pageId,item,pdfRegion}=location;
    if(pdfRegion){
      if($('editorView').hidden)openNotebook(book,pageId);
      window.WindsStudy.follow({pageLink:location});
    }else if(!navigateStudyPage(book,pageId,item)){
      toast('Source page opened. The original selection has changed.');
    }
  }
  function capturePageTemplate(){
    const book=notebook(),source=page();
    const clean=window.WindsFile.validateShared({id:book.id,title:book.title,pages:[source]}).pages[0];
    const bytes=JSON.stringify(clean).length;
    if(bytes>10*1024*1024)throw Error('Choose a page under 10 MB to save as a template.');
    return {page:{...clean,sourceBook:book.id},bytes};
  }
  function insertPageTemplate(source){
    const book=notebook();
    if(!clipboardEnabled()||!book)return;
    if(book.pages.length>=750)throw Error('This notebook already has 750 pages.');
    const id=uid(),added={...source,id,items:window.WindsClipboard.moveItems(source.items,0,0,uid)};
    for(const item of added.items){
      if(item.pageLink?.page===source.id&&(!item.pageLink.book||item.pageLink.book===source.sourceBook))item.pageLink={page:id};
      else if(item.pageLink&&!item.pageLink.book&&source.sourceBook&&source.sourceBook!==book.id)item.pageLink.book=source.sourceBook;
    }
    delete added.sourceBook;
    if(window.WindsFile.serialize({...book,pages:[...book.pages,added]}).length>window.WindsFile.MAX_FILE_BYTES)
      throw Error('The template would take this notebook over 100 MB.');
    book.pages.splice(state.pageIndex+1,0,added);switchPage(state.pageIndex+1);scheduleSave(true);toast('Page added from template');
  }
  function pdfAnnotationTarget(account,bookId,pageId){
    if(account!==workspaceId)return null;
    const book=state.notebooks.find(book=>book.id===bookId),target=book?.pages.find(page=>page.id===pageId);
    return target?{account,book,page:target}:null;
  }
  async function commitPdfAnnotation(edit,idle){
    const {target}=edit,p=target.page;
    const valid=()=>pdfAnnotationTarget(target.account,target.book.id,p.id)?.page===p;
    const pause=async()=>{
      while(valid()&&(!idle()||inputBusy()||saving))await delay(80);
      if(!valid())throw Error('The reference page changed. Reopen it before annotating.');
    };
    await pause();
    if(!history.has(p.id))history.set(p.id,{undo:[],redo:[]});
    const h=history.get(p.id);
    if(edit.kind==='append'){
      if(globalThis.WindsLayers?.canDraw(p)===false)throw Error('The drawing layer was hidden or locked. Choose another layer.');
      globalThis.WindsLayers?.assign(edit.item,p);
      if(p.items.some(item=>item.id===edit.item.id))return;
      h.undo.push({kind:'append',item:clone(edit.item)});h.redo=[];
      p.items.push(edit.item);
    }else if(edit.kind==='erase'){
      const replacements=new Map(),points=edit.points.map(([x,y])=>({x,y}));
      for(const original of edit.originals.slice(0,edit.count)){
        const current=p.items.find(item=>item.id===original.id);
        if(!current||globalThis.WindsLayers?.editable(p,current)===false)continue;
        if(edit.inkOnly&&current.type!=='stroke')continue;
        const width=current.tool==='artist'?CREATIVE.artistBoundsPadding(current):(current.size||1)*(current.tool==='highlighter'?2.5:.7);
        if(!await interactions.eraseHitAsync(current,points,edit.radius,clipboardBounds(current),width,false,pause))continue;
        const mask=CREATIVE.erasurePath(points,edit.radius,itemBounds(current),point=>CREATIVE.objectPoint(current,point,true));
        if((current.erasures?.length||0)>=2048||(current.erasures||[]).reduce((total,mask)=>total+mask.points.length,0)+mask.points.length>200000)
          throw Error('This object has too many erased areas.');
        replacements.set(current.id,{...current,erasures:[...(current.erasures||[]),mask]});
      }
      await pause();if(!replacements.size)return;
      h.undo.push({kind:'snapshot',items:clone(p.items)});h.redo=[];
      p.items=p.items.map(item=>replacements.get(item.id)||item);
    }else{
      const from=edit.kind==='undo'?h.undo:h.redo,to=edit.kind==='undo'?h.redo:h.undo;
      if(from.at(-1)?.kind==='transfer'){applyTransferHistory(from.at(-1),edit.kind);return;}
      const action=from.pop();
      if(!action)return;
      if(action.kind==='artLayers'){
        globalThis.WindsLayers.restore(p,action,edit.kind==='redo');to.push(action);
      }else if(action.kind==='properties'||action.kind==='object'){
        applyFillHistory(action,edit.kind==='redo',p);to.push(action);
      }else if(action.kind==='append'){
        if(edit.kind==='undo')p.items=p.items.filter(item=>item.id!==action.item.id);
        else p.items.push(clone(action.item));
        to.push(action);
      }else{to.push({kind:'snapshot',items:clone(p.items)});p.items=action.items;}
    }
    if(h.undo.length>70)h.undo.shift();
    globalThis.WindsLayers?.invalidate(p);dirtyPages.add(p.id);window.WindsPageStack.dirty(p.id);window.WindsLive?.changed(target.book.id,p.id);
    scheduleSave(false,false,target.book);
    if(p===page()){state.selected=-1;groupSelection=null;renderCanvas();}
    renderThumbs(false,p.id);updateHistoryButtons();
  }
  function initArtLayers(){
    if(!globalThis.WindsLayers)return;
    const fit=(item,p)=>{const d=pageDimensions(p),scale=Math.min((d.width-80)/item.w,(d.height-120)/item.h);const w=item.w*scale,h=item.h*scale;return {...item,x:(d.width-w)/2,y:(d.height-h)/2,w,h};};
    artLayersUI=globalThis.WindsLayers.createUI({
      page,scope:clipboardContext,matches:clipboardMatches,selected:selectionItems,id:uid,toast,fit,
      async prepare(){const account=workspaceId;cancelBoundaryFill(true);finishActiveStroke();commitText();composeInkNow();await interactionIdle();while(state.pendingInteractions)await delay(40);if(account!==workspaceId)throw Error('The account changed. Reopen Layers & tracing.');},
      async image(file,scope){return {...await clipboardImage(file,scope),id:uid()};},
      async change(command,scope,target){
        await interactionIdle();if(!clipboardMatches(scope)||page()!==target||state.pendingInteractions)throw Error('The page changed. Reopen Layers & tracing.');
        const action=globalThis.WindsLayers.change(target,command);if(!action)return;
        try{if(command.kind==='reference'&&command.item&&window.WindsFile.serialize(notebook()).length>window.WindsFile.MAX_FILE_BYTES)throw Error('This reference would take the notebook over 100 MB.');}
        catch(error){globalThis.WindsLayers.restore(target,action,false);throw error;}
        recordHistory(action);state.selected=-1;groupSelection=null;eraserPreview?.invalidate();scheduleSave();renderCanvas();renderThumbs();updateHistoryButtons();globalThis.WindsStudy?.refreshReference?.();
      }
    });
    $('artLayersBtn').onclick=()=>{closeMenus();void artLayersUI.open().catch(error=>toast(error.message));};
  }
  function initStudyTools(){
    window.WindsCards.init({
      account:()=>workspaceId,id:uid,toast,
      list:account=>studyCardStorage(account),
      image:(account,id)=>studyCardStorage(account,{id,media:true}),
      update:(account,id,mutate,image)=>studyCardStorage(account,{id,mutate,image}),
      snapshot:input=>clipboardPng(input,{maxSide:1200,paper:true}),
      resolveSource:resolveStudyCardSource,openSource:openStudyCardSource
    });
    window.WindsStudy.init({
      scope:clipboardContext,matches:clipboardMatches,selected:editableSelection,ready:clipboardEnabled,
      books:()=>state.notebooks,book:notebook,id:uid,toast,
      pdfInk:{
        id:uid,toast,target:pdfAnnotationTarget,commit:commitPdfAnnotation,
        dimensions(target){const d=pageDimensions(target.page);return {width:d.width*2,height:d.height*2,turn:target.page.background?.turn||0};},
        settings:()=>({tool:state.tool,color:state.color,size:state.size,eraserSize:state.eraserSize,inkOnly:state.eraserInkOnly,penOnly:state.penOnly}),
        historyChanged:updateHistoryButtons,
        canDraw:target=>globalThis.WindsLayers?.canDraw(target.page)!==false,
        createItem([x,y,pressure],target){
          let item;
          if(['pen','highlighter','artist'].includes(state.tool))item={id:uid(),type:'stroke',tool:state.tool,color:state.color,size:state.size,points:[[x,y,pressure]],...(state.tool==='artist'?{grade:state.artistGrade,flow:state.artistFlow}:{})};
          else if(CREATIVE.isShapeKind(state.tool))item={id:uid(),type:'shape',kind:state.tool,x,y,w:0,h:0,color:state.shapeOutlineColor,size:state.shapeOutlineSize,strokeStyle:state.shapeOutlineStyle,fillColor:state.shapeFillEnabled&&CREATIVE.isFillableShape(state.tool)?state.shapeFillColor:null,fillOpacity:state.shapeFillOpacity};
          if(item)return globalThis.WindsLayers?.assign(item,target.page)||item;
          return null;
        },
        resizeShape:updateShapeDraft,
        busy:()=>Boolean(inputBusy()||state.widthAdjustment||state.colorAdjustment||globalThis.WindsPDFImport?.isOpen()),
        scrollBusy:()=>Boolean(state.drag||state.pinch||state.editingText||imageCropSession||globalThis.WindsText?.isOpen()||globalThis.WindsPDFImport?.isOpen()),
        pending:delta=>{state.pendingInteractions+=delta;},
        touch:()=>{lastInkAt=Date.now();},
        history:target=>history.get(target.page.id),
        paint(ctx,items,p){const previous=artPaintPage;artPaintPage=p;try{for(const item of globalThis.WindsLayers?.ordered(p,items)||items)drawItem(ctx,item);}finally{artPaintPage=previous;}},
        protectedItems:p=>p.items.filter(item=>globalThis.WindsLayers?.editable(p,item)===false),
        paintDraft(ctx,item,from){
          if(item.type==='shape'||item.tool==='highlighter'){ctx.clearRect(0,0,ctx.canvas.width/2,ctx.canvas.height/2);drawItem(ctx,item);return;}
          if(item.tool==='artist'){for(let i=from;i<item.points.length;i++)CREATIVE.drawArtistPart(ctx,item,item.points,i);return;}
          ctx.save();ctx.strokeStyle=ctx.fillStyle=item.color;ctx.lineCap=ctx.lineJoin='round';
          for(let i=from;i<item.points.length;i++)smoothPenPart(ctx,item,item.points,i);
          ctx.restore();
        }
      },
      linksEnabled:()=>state.followPageLinks&&state.tool==='pan'&&!state.pinch&&!state.pendingInteractions,
      linkedAt(event){
        const location=point(event,$('inkCanvas').getBoundingClientRect());
        return page()?.items[hitTest(location.x,location.y)];
      },
      setLink({scope,item},link){
        if(!clipboardMatches(scope)||!clipboardEnabled()||editableSelection()!==item)return false;
        if(globalThis.WindsWorkspaceModel.equal(item.pageLink,link))return true;
        remember();
        if(link)item.pageLink=link;else delete item.pageLink;
        scheduleSave();renderCanvas();return true;
      },
      navigate:navigateStudyPage,
      makeCard:composeStudyCard,
      read:(key,scope)=>templateStorage(key,scope),
      update:templateStorage,
      capturePage:capturePageTemplate,
      insertPage:insertPageTemplate,
      organize:organizePages,
      quoteItem(text,pageLink){
        const w=Math.max(1,Math.min(520,W-32));
        return {id:uid(),type:'text',x:0,y:0,w,...textDefaults(),color:state.color,text,pageLink};
      },
      insertQuote:(item,scope)=>insertClipboardItems([item],scope),
      importReference:()=>$('studyPdfInput').click(),
      referenceDimensions:pageDimensions,
      paintPaper(canvas,target){const d=pageDimensions(target);canvas.width=d.width*2;canvas.height=d.height*2;const ctx=canvas.getContext('2d');ctx.setTransform(2,0,0,2,0,0);drawTemplate(ctx,target.template||'ruled',d);},
      openReferencePage:(bookId,pageId)=>navigateStudyPage(bookId,pageId),
      async readerIdle(valid){while(valid()&&(inputBusy()||state.pendingInteractions))await delay(80);},
      notesZoom:()=>state.zoom,
      layoutBusy:()=>Boolean(state.drag||state.pinch||state.pendingInteractions||state.editingText||imageCropSession),
      zoomNotes(zoom){
        if(!clipboardEnabled())return;
        preserveStudyPosition(()=>setZoom(zoom));
      },
      layout(change){
        const scope=clipboardContext();
        const resize=()=>{
          if($('editorView').hidden||!page()||!clipboardMatches(scope))return;
          if(state.drag||state.pinch||state.pendingInteractions){setTimeout(resize,80);return;}
          preserveStudyPosition(()=>{change?.();resizePage(true);});
          updateToolbarArrows();
        };
        resize();
      },
      async loadImage(src){const image=new Image();image.src=src;await image.decode();return image;},
      insertFigure(src,image,scope,pageLink,drop){
        const factor=Math.min(1,420/image.naturalWidth,340/image.naturalHeight);
        const figure={type:'image',x:0,y:0,w:image.naturalWidth*factor,h:image.naturalHeight*factor,src,pageLink};
        if(window.WindsFile.serialize(notebook()).length+src.length+1024>window.WindsFile.MAX_FILE_BYTES)
          throw Error('This figure would take the notebook over 100 MB.');
        imageCache.set(src,image);
        insertClipboardItems([figure],
          scope,drop?point({clientX:drop.x,clientY:drop.y},$('inkCanvas').getBoundingClientRect()):null);
      },
      async preparePage(target,valid){
        if(target.background)await pdfImage(target.background.src).promise;
        for(const item of target.items){
          if(!valid())return;
          if(item.type!=='image')continue;
          let image=imageCache.get(item.src);
          if(!image){image=new Image();image.src=item.src;imageCache.set(item.src,image);}
          if(!image.complete)await image.decode();
        }
        while(valid()&&inputBusy())await delay(80);
      },
      paintPage(canvas,target,count,maxWidth){
        const d=viewDimensions(target),width=Math.round(Math.min(maxWidth,d.width)),height=Math.round(width*d.height/d.width);
        if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
        const ctx=viewContext(canvas,target);
        if(!ctx)throw Error('Presentation canvas is unavailable.');
        drawTemplate(ctx,target.background?'blank':target.template,pageDimensions(target));drawPdfBackground(ctx,target);
        const previous=artPaintPage;artPaintPage=target;try{const items=globalThis.WindsLayers?.ordered(target)||target.items;for(let index=0;index<Math.min(count,items.length);index++)drawItem(ctx,items[index]);}finally{artPaintPage=previous;}
      }
    });
  }
  function preserveStudyPosition(change){
    const scroller=$('pageScroller'),shell=$('pageShell');
    const viewport=()=>scroller.getBoundingClientRect(),rect=()=>shell.getBoundingClientRect();
    const before=rect(),view=viewport();
    const x=Math.max(0,Math.min(1,(view.left+view.width*.5-before.left)/Math.max(1,before.width)));
    const y=Math.max(0,Math.min(1,(view.top+view.height*.42-before.top)/Math.max(1,before.height)));
    const offsetX=before.left+before.width*x-view.left-view.width*.5;
    const offsetY=before.top+before.height*y-view.top-view.height*.42;
    change();
    const next=rect(),nextView=viewport();
    scroller.scrollLeft+=next.left+next.width*x-nextView.left-nextView.width*.5-offsetX;
    scroller.scrollTop+=next.top+next.height*y-nextView.top-nextView.height*.42-offsetY;
  }
  function initVectors(){
    window.WindsVector.init({
      selected:editableSelection,canEdit:clipboardEnabled,context:clipboardContext,
      color:()=>state.color,size:()=>state.size,notify:toast,prepare:prepareObjectEditor,
      commit({scope,item},path){
        if(!clipboardMatches(scope)||!clipboardEnabled())return false;
        if(!item){insertClipboardItems([{type:'vector',...path}],scope);return true;}
        const p=page(),index=p.items.indexOf(item);if(index<0)return false;
        const masks=window.WindsVector.reframeMasks(item,path);
        const next=CREATIVE.positionObjectRect(item,{...item,...path,...masks});
        remember();p.items[index]=next;scheduleSave();renderCanvas();renderThumbs();return true;
      }
    });
  }
  function initGraphs(){
    window.WindsGraph.init({
      selected:editableSelection,
      canEdit:clipboardEnabled,canPaint:()=>!state.drag&&!state.pinch&&!state.pendingInteractions,
      context:clipboardContext,matches:clipboardMatches,color:()=>state.color,notify:toast,
      prepare:prepareObjectEditor,
      preparePreview(item){
        const p=page(),renderer=prepareSelectionRenderer(p,item);
        const gesture={kind:'resize',page:p,original:item};
        return {paint(preview){
          const ctx=$('pageCanvas').getContext('2d');ctx.setTransform(RENDER_SCALE,0,0,RENDER_SCALE,0,0);
          gesture.preview=preview;
          if(!renderer?.paint(ctx,preview,0,0,true))paintSelectionFallback(ctx,gesture);
        },release(){renderer?.release();}};
      },
      commit({scope,item,color},graph){
        if(!clipboardMatches(scope)||!clipboardEnabled())return false;
        if(item){
          const p=page(),index=p.items.indexOf(item);if(index<0)return false;
          if(!globalThis.WindsWorkspaceModel.equal(item.graph,graph)){
            remember();p.items[index]={...item,graph};scheduleSave();renderThumbs();
          }
          renderCanvas();return true;
        }
        const w=Math.min(W-32,540),h=Math.min(H-32,w*.58);
        insertClipboardItems([{type:'graph',x:0,y:0,w,h,graph,color}],scope);
        return true;
      },
      restore:scope=>{if(clipboardMatches(scope))renderCloudChanges(scope.account);}
    });
  }
  let pageReaderObserver=null,pageReaderSession=0;
  function closePageReader(){
    pageReaderSession++;pageReaderObserver?.disconnect();pageReaderObserver=null;
    $('pageReader').hidden=true;$('pageReaderList').replaceChildren();
  }
  function openPageReader(){
    cancelBoundaryFill(true);
    const book=notebook();if(!book)return;
    finishActiveStroke();composeInkNow();commitText();closeMenus();saveNow(true);
    closePageReader();const session=pageReaderSession,account=workspaceId,list=$('pageReaderList');
    $('pageReader').hidden=false;
    const valid=()=>session===pageReaderSession&&account===workspaceId;
    const pending=new Set();let painting=false;
    async function paintVisible(){
      if(painting)return;painting=true;
      try{for(const card of pending){
        pending.delete(card);if(!valid())break;if(card.dataset.visible!=='true')continue;
        const p=book.pages[Number(card.dataset.index)];
        if(p.background)await pdfImage(p.background.src).promise;
        for(const item of p.items.filter(i=>i.type==='image')){
          let image=imageCache.get(item.src);
          if(!image){image=new Image();imageCache.set(item.src,image);image.src=item.src;}
          if(!image.complete)await new Promise(resolve=>{image.addEventListener('load',resolve,{once:true});image.addEventListener('error',resolve,{once:true});});
        }
        if(!valid()||card.dataset.visible!=='true')continue;
        const c=card.querySelector('canvas'),d=viewDimensions(p);c.width=Math.round(Math.min(840,d.width));c.height=Math.round(c.width*d.height/d.width);
        drawPage(viewContext(c,p),p);
        await delay(0);
      }}catch(error){console.error('Page preview:',error);toast('A page preview could not be loaded');}
      finally{painting=false;}
    }
    pageReaderObserver=new IntersectionObserver(entries=>{
      for(const entry of entries){const card=entry.target;card.dataset.visible=String(entry.isIntersecting);
        if(entry.isIntersecting)pending.add(card);else{pending.delete(card);const c=card.querySelector('canvas');c.width=c.height=1;}}
      paintVisible();
    },{root:list,rootMargin:'150px'});
    book.pages.forEach((p,index)=>{
      const card=document.createElement('section');card.className='reader-page';card.dataset.index=index;
      const label=document.createElement('button');label.className='btn btn-outline';label.textContent=`Page ${index+1} · Write on this page`;
      label.onclick=()=>{if(!valid())return;const target=notebook()?.pages.findIndex(current=>current.id===p.id);closePageReader();if(target>=0)switchPage(target);else toast('This page changed while reading. Reopen the notebook to see its latest pages.');$('moreOptionsBtn').focus();};
      const canvas=document.createElement('canvas'),d=viewDimensions(p);canvas.width=canvas.height=1;canvas.style.aspectRatio=`${d.width} / ${d.height}`;canvas.setAttribute('aria-label',`Preview of page ${index+1}`);
      card.append(label,canvas);list.append(card);pageReaderObserver.observe(card);
    });
    $('closePageReader').onclick=()=>{closePageReader();$('moreOptionsBtn').focus();};
    $('pageReader').onkeydown=event=>{if(event.key==='Escape'){event.preventDefault();$('closePageReader').click();}
      if(event.key==='Tab'){const buttons=[...$('pageReader').querySelectorAll('button')],first=buttons[0],last=buttons.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}};
    list.scrollTop=0;$('closePageReader').focus();
  }
  function registerOfflineShell(){
    if(!('serviceWorker'in navigator)||!location.protocol.startsWith('http'))return;
    const register=()=>navigator.serviceWorker.register('./sw.js').catch(()=>{});
    if(document.readyState==='complete')register();
    else window.addEventListener('load',register,{once:true});
  }
  function showStartupError(error){
    console.error('Opening notebooks:',error);
    statusText('Saved notes could not be opened',true);
    const dialog=document.createElement('dialog');
    dialog.className='startup-recovery';
    dialog.setAttribute('aria-labelledby','startupRecoveryTitle');
    dialog.setAttribute('aria-describedby','startupRecoveryMessage');
    const title=document.createElement('h2');title.id='startupRecoveryTitle';title.textContent='Your notes could not be opened';
    const message=document.createElement('p');message.id='startupRecoveryMessage';
    message.textContent='Your saved notes have not been replaced. Close other WiNDS Notes tabs, then reload to try again. Keep this browser’s website data so your notebooks remain available for recovery.';
    const retry=document.createElement('button');retry.type='button';retry.className='btn btn-primary';retry.textContent='Reload and try again';retry.onclick=()=>location.reload();
    dialog.addEventListener('cancel',event=>event.preventDefault());
    dialog.append(title,message,retry);document.body.append(dialog);dialog.showModal();retry.focus();
  }
  async function boot(){
    restoreInputPreferences();restoreEraserPreferences();initEraserPreview();initPageStack();initIcons();bind();setColor(COLORS[0]);updateSize();syncFillControls();
    await storageOpen();const stored=await loadData();
    if(stored && Array.isArray(stored.notebooks)){state.notebooks=stored.notebooks;tombstones=stored.deleted||{};}
    else{const legacy=await oldDatabase();if(legacy&&Array.isArray(legacy.notebooks)){state.notebooks=legacy.notebooks;toast('Your existing notebooks have been imported');}else seed();dirtyAll=true;saveVersion++;await saveNow(true);}
    initializeSyncHistory();
    window.WindsText.init({apply:applyEditedText});initClipboard();
    globalThis.WindsMandala?.init({
      context:()=>({workspace:workspaceId,bookId:state.activeId,pageId:page()?.id,version:saveVersion}),
      prepare:async()=>{cancelBoundaryFill(true);closeMenus();finishActiveStroke();composeInkNow();commitText();while(state.pendingInteractions)await delay(80);},
      commit:createMandalaPage,toast
    });
    window.WindsPDFImport.init({context:()=>({workspace:workspaceId,bookId:state.activeId,bookTitle:notebook()?.title||''}),
      prepare:async()=>{cancelBoundaryFill();finishActiveStroke();composeInkNow();commitText();await saveNow(true);},commit:commitPdfPages,toast,
      showReference:(id,scope)=>{if(scope.workspace===workspaceId&&scope.bookId===state.activeId)window.WindsStudy.showReference(id);}});
    pendingResume=readEditorPosition();
    if(!resumeLastNotebook()){view('library',Boolean(pendingResume));renderLibrary();}
    const driveStartup=window.WindsDrive?.init({
      getData:workspaceSnapshot,
      yieldSync:()=>delay(0),
      switchWorkspace,
      mergeWorkspace,
      isWriting:()=>Boolean(state.drag||state.pinch||state.editingText||state.pendingInteractions||imageCropSession||globalThis.WindsText?.isOpen()||Date.now()-lastInkAt<saveIdleDelay()),
      isDrawingNow:()=>Boolean(state.drag||state.pinch),
      isEditing:()=>Boolean(globalThis.WindsLibraryUI?.isOpen()||globalThis.WindsToolbarUI?.isOpen()||$('artLayersDialog')?.open||globalThis.WindsPageStack?.isScrolling?.()||state.widthAdjustment||state.colorAdjustment||globalThis.WindsVector?.isEditing()||globalThis.WindsGraph?.isEditing()||globalThis.WindsMandala?.isOpen()||globalThis.WindsBoundaryFill?.isActive()||state.editingText||state.pendingInteractions||imageCropSession||globalThis.WindsText?.isOpen()||globalThis.WindsPDFImport?.isOpen()),
      isSaving:()=>saving,
      syncIdleDelay:cloudSyncDelay,
      sharing:{copyForSharing:copyNotebookForSharing,notebooks:()=>state.notebooks,activeId:()=>state.activeId,version:()=>saveVersion,putShared:putSharedNotebook,deleted:id=>Boolean(tombstones[id])&&!state.notebooks.some(n=>n.id===id),openNotebook,toast},
      live:{busy:idle=>Boolean(globalThis.WindsLibraryUI?.isOpen()||globalThis.WindsToolbarUI?.isOpen()||globalThis.WindsMandala?.isOpen()||globalThis.WindsBoundaryFill?.isActive()||state.drag||state.pinch||state.editingText||state.pendingInteractions||imageCropSession||globalThis.WindsText?.isOpen()||globalThis.WindsPDFImport?.isOpen()||Date.now()-lastInkAt<idle),
        room:id=>{const n=state.notebooks.find(book=>book.id===id);return n?(n._sharing?'shared:'+n._sharing.folderId:'account'):null;},
        rooms:()=>[...new Set([notebook(),...state.notebooks].filter(n=>n?._sharing).map(n=>'shared:'+n._sharing.folderId))],
        paint:items=>{livePreviewItems=items;if(!livePreviewRAF)livePreviewRAF=requestAnimationFrame(paintLiveLayer);},clear:clearLiveLayer},
      importData:async text=>{
        const account=workspaceId;
        const parsed=window.WindsFile.parse(text,{workspace:true});
        finishActiveStroke();commitText();
        state.notebooks.push(...parsed.notebooks);
        dirtyAll=true;saveVersion++;
        await saveNow(true);
        if(account!==workspaceId)throw new Error('The account changed after saving. Open the original account to find the imported notebooks.');
        $('searchNotebooks').value='';view('library');state.activeId=null;renderLibrary();
        return parsed.notebooks.length;
      },toast
    });
    const discardUnmatchedResume=()=>{if(pendingResume)clearEditorResume();};
    if(driveStartup)void driveStartup.then(discardUnmatchedResume);
    else discardUnmatchedResume();
    registerOfflineShell();
  }
  const unlockStartup=lockInterface();
  boot().then(unlockStartup).catch(error=>{unlockStartup();showStartupError(error);});
})();
