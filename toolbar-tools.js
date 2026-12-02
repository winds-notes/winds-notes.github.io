/* Account-scoped, device-local toolbar preferences, outside Pencil input. */
(function(global){
  'use strict';
  const TOOLS=Object.freeze([
    ['pen','Pen','[data-tool="pen"]'],['highlighter','Highlighter','[data-tool="highlighter"]'],['eyedropper','Color picker','#pickPageColor'],
    ['eraser','Eraser','.eraser-tool-group'],['pan','Hand / scroll','[data-tool="pan"]'],['area','Area selection','[data-tool="area"]'],['select','Select and move','[data-tool="select"]'],
    ['text','Text','[data-tool="text"]'],['note','Sticky note','#stickyNoteBtn'],['shapes','Shapes','.shape-tool-group'],['fill','Fill','.fill-tool-group'],['artist','Artist Studio','#artistBtn'],
    ['image','Insert image','#insertImageBtn'],['stickers','Stickers','#emojiBtn'],['paper','Paper template','#paperStyleBtn'],['orientation','Page orientation','#pageOrientationBtn'],
    ['reference','Read beside',null,'reference','pages'],['cards','Study cards',null,'studyCards','paper'],['templates','Page templates',null,'templates','paper'],['graph','Insert graph',null,'graph','graph']
  ]);
  const ids=TOOLS.map(tool=>tool[0]);
  const PRESETS=Object.freeze({
    all:{visible:ids.slice(0,16),pinned:[]},
    writing:{visible:['pen','highlighter','eraser','pan','select','area','text','note','shapes','image','paper','orientation'],pinned:['pen','eraser','select','text']},
    studying:{visible:['pen','highlighter','eraser','pan','select','area','text','note','reference','cards','templates','image','paper','orientation'],pinned:['pen','highlighter','eraser','reference','cards']},
    drawing:{visible:['pen','artist','eraser','eyedropper','select','area','pan','shapes','fill','image','stickers','paper','orientation'],pinned:['artist','eraser','eyedropper','select','fill']}
  });
  function preset(name='all'){const p=PRESETS[name]||PRESETS.all;return {version:1,preset:PRESETS[name]?name:'all',order:[...p.pinned,...ids.filter(id=>!p.pinned.includes(id))],visible:[...p.visible],pinned:[...p.pinned]};}
  function normalize(value){
    if(!value||value.version!==1||!['order','visible','pinned'].every(key=>Array.isArray(value[key])))return preset();
    const unique=list=>[...new Set(list.filter(id=>ids.includes(id)))];
    const order=unique([...value.order,...ids]),visible=unique(['pen',...value.visible]),pinned=unique(value.pinned).filter(id=>visible.includes(id));
    return {version:1,preset:typeof value.preset==='string'&&PRESETS[value.preset]?value.preset:'custom',order,visible,pinned};
  }
  function ordered(config){const c=normalize(config);return [...c.order.filter(id=>c.pinned.includes(id)),...c.order.filter(id=>!c.pinned.includes(id))];}
  const $=id=>document.getElementById(id);
  function create(api){
    const group=$('toolsGroup'),nodes=new Map();let config=preset(),draft=null,account='',temporary=null,session=null;
    for(const [id,label,selector,action,icon] of TOOLS){
      let node=selector?document.querySelector(selector):null;
      if(!node){if(!action)continue;node=document.createElement('button');node.type='button';node.className='tool-button toolbar-shortcut';node.innerHTML=api.icon(icon,18);node.title=label;node.setAttribute('aria-label',label);node.onclick=()=>api.run(action);}
      node.dataset.toolbarTool=id;nodes.set(id,node);group.append(node);
    }
    const all=document.createElement('button');all.type='button';all.id='allToolsBtn';all.className='tool-button all-tools-button';all.textContent='⋯';all.title='All tools and toolbar settings';all.setAttribute('aria-label','All tools');all.setAttribute('aria-haspopup','menu');all.setAttribute('aria-expanded','false');all.setAttribute('aria-controls','allToolsMenu');group.append(all);
    const menu=document.createElement('div');menu.id='allToolsMenu';menu.className='pop-menu all-tools-menu';menu.hidden=true;menu.setAttribute('role','menu');menu.setAttribute('aria-label','All tools');
    const heading=document.createElement('div');heading.className='menu-heading';heading.textContent='ALL TOOLS';menu.append(heading);
    const dialog=document.createElement('dialog');dialog.id='customizeToolbarDialog';dialog.className='workspace-dialog toolbar-customize-dialog';dialog.setAttribute('aria-labelledby','customizeToolbarTitle');
    dialog.innerHTML='<form id="customizeToolbarForm"><header><div><span class="workspace-eyebrow">MAKE SPACE FOR YOUR TOOLS</span><h2 id="customizeToolbarTitle">Customize toolbar</h2></div><button type="button" data-toolbar-close aria-label="Close toolbar settings">×</button></header><label>Starting layout<select id="toolbarPreset"><option value="custom">Custom</option><option value="all">Original layout</option><option value="writing">Writing</option><option value="studying">Studying</option><option value="drawing">Drawing</option></select></label><p class="workspace-description">Show the tools you use, pin favorites to the front, and change their order. Pen stays available. Hidden tools remain in All tools. Color, width, zoom and Undo stay within reach.</p><div id="toolbarToolList" class="toolbar-tool-list"></div><p id="toolbarCustomizeStatus" class="workspace-status" role="status"></p><footer><button type="button" class="btn btn-outline" id="resetToolbar">Reset</button><span class="toolbar-footer-spacer"></span><button type="button" class="btn btn-outline" data-toolbar-close>Cancel</button><button type="submit" class="btn btn-primary">Save toolbar</button></footer></form>';
    document.body.append(menu,dialog);
    const storageKey=()=>`winds-notes-toolbar-custom-v1-${account}`;
    function close(){session=null;draft=null;if(dialog.open)dialog.close();}
    for(const button of dialog.querySelectorAll('[data-toolbar-close]'))button.onclick=close;
    dialog.addEventListener('close',()=>{if(!dialog.open){session=null;draft=null;}});
    function selectedKey(tool){if(tool==='artist')return 'artist';for(const [id,node] of nodes){if(node.dataset.tool===tool||node.querySelector(`[data-tool="${tool}"]`))return id;}return null;}
    function visibility(){const active=selectedKey(api.current());for(const [id,node] of nodes){node.hidden=!config.visible.includes(id)&&id!==temporary&&id!==active;const action=TOOLS.find(tool=>tool[0]===id)[3];if(action)for(const button of document.querySelectorAll(`[data-rail-action="${action}"]`))button.hidden=node.hidden;}}
    function apply(){for(const id of ordered(config)){const node=nodes.get(id);if(node){node.classList.toggle('toolbar-pinned',config.pinned.includes(id));group.append(node);}}group.append(all);visibility();api.changed();}
    function reset(){close();account=api.account();temporary=null;try{config=normalize(JSON.parse(localStorage.getItem(storageKey())||'null'));}catch{config=preset();}apply();}
    function list(){
      $('toolbarPreset').value=draft.preset;const order=ordered(draft),fragment=document.createDocumentFragment();
      for(const id of order){
        const tool=TOOLS.find(tool=>tool[0]===id),row=document.createElement('div');row.className='toolbar-tool-row';row.dataset.customTool=id;
        const label=document.createElement('label');label.className='toolbar-visible-choice';const box=document.createElement('input');box.type='checkbox';box.checked=draft.visible.includes(id);box.disabled=id==='pen';box.setAttribute('aria-label','Show '+tool[1]);const caption=document.createElement('span');caption.textContent=tool[1];label.append(box,caption);
        box.onchange=()=>{draft.visible=box.checked?[...draft.visible,id]:draft.visible.filter(key=>key!==id);if(!box.checked)draft.pinned=draft.pinned.filter(key=>key!==id);draft.preset='custom';list();document.querySelector(`[data-custom-tool="${id}"] input`).focus();};
        const pin=document.createElement('button');pin.type='button';pin.className='toolbar-pin-choice';pin.textContent=draft.pinned.includes(id)?'★':'☆';pin.setAttribute('aria-label','Pin '+tool[1]+' to front');pin.setAttribute('aria-pressed',String(draft.pinned.includes(id)));pin.title='Pin to front';
        pin.onclick=()=>{draft.pinned=draft.pinned.includes(id)?draft.pinned.filter(key=>key!==id):[...draft.pinned,id];if(draft.pinned.includes(id)&&!draft.visible.includes(id))draft.visible.push(id);draft.preset='custom';list();document.querySelector(`[data-custom-tool="${id}"] .toolbar-pin-choice`).focus();};
        const moves=document.createElement('div');moves.className='toolbar-order-controls';
        for(const [direction,symbol,delta] of [['earlier','↑',-1],['later','↓',1]]){
          const button=document.createElement('button');button.type='button';button.textContent=symbol;button.setAttribute('aria-label',`Move ${tool[1]} ${direction}`);
          const at=order.indexOf(id),target=order[at+delta];button.disabled=!target||draft.pinned.includes(id)!==draft.pinned.includes(target);
          button.onclick=()=>{const values=ordered(draft),index=values.indexOf(id);[values[index],values[index+delta]]=[values[index+delta],values[index]];draft.order=values;draft.preset='custom';list();document.querySelector(`[data-custom-tool="${id}"] .toolbar-order-controls button:${delta<0?'first':'last'}-child`).focus();};moves.append(button);
        }
        row.append(label,pin,moves);fragment.append(row);
      }
      $('toolbarToolList').replaceChildren(fragment);
    }
    function open(){if(api.busy()){api.toast('Finish writing before customizing the toolbar.');return;}api.closeMenus();session={account:api.account()};draft=normalize(config);$('toolbarCustomizeStatus').textContent='';list();dialog.showModal();$('toolbarPreset').focus();}
    for(const [id,label] of TOOLS){if(!nodes.has(id))continue;const button=document.createElement('button');button.type='button';button.role='menuitem';button.dataset.chooseTool=id;button.textContent=label;button.onclick=()=>{if(api.busy())return;api.closeMenus();temporary=id;visibility();const node=nodes.get(id),target=node.matches('button')?node:node.querySelector('button');target?.click();api.changed();};menu.append(button);}
    const customize=document.createElement('button');customize.type='button';customize.className='all-tools-customize';customize.textContent='Customize toolbar…';customize.setAttribute('role','menuitem');customize.onclick=open;menu.append(customize);
    all.onclick=()=>api.toggleMenu(all.id,menu.id);
    $('toolbarPreset').onchange=event=>{if(event.target.value==='custom')return;draft=preset(event.target.value);list();$('toolbarPreset').focus();};
    $('resetToolbar').onclick=()=>{draft=preset();list();$('resetToolbar').focus();};
    $('customizeToolbarForm').onsubmit=event=>{event.preventDefault();if(!session||session.account!==api.account()||api.busy())return;try{
      const next=normalize(draft);localStorage.setItem(storageKey(),JSON.stringify(next));config=next;temporary=null;close();api.closeMenus();apply();all.focus();api.toast('Toolbar saved for this account on this device');
    }catch(error){$('toolbarCustomizeStatus').textContent=error.message||'Could not save toolbar preferences.';}};
    reset();return {open,close,reset,isOpen:()=>dialog.open,syncActive:visibility};
  }
  const exported=Object.freeze({TOOLS,PRESETS,preset,normalize,ordered,create});
  if(typeof module!=='undefined'&&module.exports)module.exports=exported;global.WindsToolbar=exported;
})(typeof window!=='undefined'?window:globalThis);
