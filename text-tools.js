/* Text layout, formatting and explicit editing, separate from Pencil input. */
(function(global){
  'use strict';
  const FONTS=Object.freeze([
    {name:'Arial',stack:'Arial, Helvetica, sans-serif'},
    {name:'Georgia',stack:'Georgia, "Times New Roman", serif'},
    {name:'Times New Roman',stack:'"Times New Roman", Times, serif'},
    {name:'Verdana',stack:'Verdana, Geneva, sans-serif'},
    {name:'Trebuchet MS',stack:'"Trebuchet MS", Arial, sans-serif'},
    {name:'Courier New',stack:'"Courier New", Courier, monospace'},
    {name:'Palatino',stack:'Palatino, "Palatino Linotype", Georgia, serif'},
    {name:'Chalkboard SE',stack:'"Chalkboard SE", "Comic Sans MS", cursive'},
    {name:'system-ui',stack:'system-ui, -apple-system, BlinkMacSystemFont, sans-serif'}
  ]);
  const finite=(value,fallback)=>typeof value==='number'&&Number.isFinite(value)?value:fallback;
  const NOTE_COLORS=Object.freeze({yellow:['#fff1aa','#e8ce73'],pink:['#ffdae5','#e9a9bf'],mint:['#d7f3df','#a6d8b7'],blue:['#dcecff','#adc9ea'],lilac:['#eae0ff','#c7b5e8']});
  function noteLayout(ctx,item){
    const s={...style(item),size:18,lineHeight:1.4,fontFamily:'Arial',bold:false,italic:false,underline:false,align:'left'};
    if(item.stickyNote.collapsed)return {lines:[],w:48,h:48,style:s};
    ctx.font=font(s);const w=Math.max(180,Math.min(420,item.w||260)),all=wrap(ctx,item.text,w-32),lines=all.slice(0,8);
    if(all.length>8){let last=lines[7];while(last&&ctx.measureText(last+'…').width>w-32)last=Array.from(last).slice(0,-1).join('');lines[7]=last+'…';}
    return {lines,w,h:Math.max(112,54+lines.length*25.2),style:s};
  }
  function drawNote(ctx,item){
    const {w,h,lines}=noteLayout(ctx,item),[paper,fold]=NOTE_COLORS[item.stickyNote.color]||NOTE_COLORS.yellow,x=item.x,y=item.y,f=item.stickyNote.collapsed?12:18;
    ctx.fillStyle=paper;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+w-f,y);ctx.lineTo(x+w,y+f);ctx.lineTo(x+w,y+h);ctx.lineTo(x,y+h);ctx.closePath();ctx.fill();
    ctx.strokeStyle=fold;ctx.lineWidth=1;ctx.stroke();
    ctx.fillStyle=fold;ctx.beginPath();ctx.moveTo(x+w-f,y);ctx.lineTo(x+w-f,y+f);ctx.lineTo(x+w,y+f);ctx.closePath();ctx.fill();
    ctx.fillStyle='#51452f';ctx.textBaseline='top';ctx.textAlign='left';
    if(item.stickyNote.collapsed){ctx.strokeStyle='#756347';ctx.lineWidth=2;for(let i=0;i<3;i++){ctx.beginPath();ctx.moveTo(x+12,y+18+i*7);ctx.lineTo(x+(i===2?25:33),y+18+i*7);ctx.stroke();}}
    else{ctx.font='bold 10px Arial, sans-serif';ctx.fillText('NOTE',x+16,y+15);ctx.font='18px Arial, Helvetica, sans-serif';lines.forEach((line,i)=>ctx.fillText(line,x+16,y+38+i*25.2));}
  }
  function style(item={}){return {fontFamily:FONTS.some(f=>f.name===item.fontFamily)?item.fontFamily:'Arial',size:Math.max(1,Math.min(300,finite(item.size,20))),bold:item.bold===true,italic:item.italic===true,underline:item.underline===true,align:['left','center','right'].includes(item.align)?item.align:'left',lineHeight:Math.max(.8,Math.min(3,finite(item.lineHeight,1.42)))};}
  const stack=item=>FONTS.find(f=>f.name===style(item).fontFamily).stack;
  function font(item){const s=style(item);return `${s.italic?'italic ':''}${s.bold?'bold ':''}${s.size}px ${stack(s)}`;}
  const graphemes=typeof Intl!=='undefined'&&Intl.Segmenter?new Intl.Segmenter(undefined,{granularity:'grapheme'}):null;
  function wrap(ctx,text,maxWidth){
    const lines=[];
    for(const para of String(text||'').split('\n')){
      if(!para){lines.push('');continue;}let line='';
      for(const word of para.split(/\s+/)){
        if(ctx.measureText(word).width>maxWidth&&maxWidth>0){
          if(line){lines.push(line);line='';}
          const chars=graphemes?[]:Array.from(word);
          if(graphemes){for(const {segment} of graphemes.segment(word))chars.push(segment);}
          let start=0;
          while(start<chars.length){
            const fits=end=>ctx.measureText(chars.slice(start,end).join('')).width<=maxWidth;
            // Probe locally so wrapping a pasted URL does not repeatedly measure its entire suffix.
            let best=start+1,high=Math.min(chars.length,start+2);
            while(high>best&&fits(high)){best=high;high=Math.min(chars.length,start+2*(high-start));}
            let low=best+1;
            high--;
            while(low<=high){
              const middle=Math.floor((low+high)/2);
              if(fits(middle)){best=middle;low=middle+1;}else high=middle-1;
            }
            const part=chars.slice(start,best).join('');
            start=best;
            if(start<chars.length)lines.push(part);else line=part;
          }
        }else{const next=line?`${line} ${word}`:word;if(ctx.measureText(next).width>maxWidth&&line){lines.push(line);line=word;}else line=next;}
      }lines.push(line);
    }return lines;
  }
  const wrappedText=new WeakMap();
  function layout(ctx,item){
    if(item.stickyNote)return noteLayout(ctx,item);
    const s=style(item),typeface=font(s),w=item.w||480;
    ctx.font=typeface;
    let cached=wrappedText.get(item);
    if(!cached||cached.text!==item.text||cached.typeface!==typeface||cached.w!==w){
      cached={text:item.text,typeface,w,lines:wrap(ctx,item.text,w)};
      wrappedText.set(item,cached);
    }
    const {lines}=cached;
    const contentHeight=Math.max(lines.length*s.size*s.lineHeight,(lines.length-1)*s.size*s.lineHeight+s.size*(s.underline?1.12:1.05));
    const h=finite(item.h,contentHeight);
    return {lines,w,h,overflow:h+0.01<contentHeight,style:s};
  }
  function draw(ctx,item){
    if(item.stickyNote){drawNote(ctx,item);return;}
    const {lines,w,h,overflow,style:s}=layout(ctx,item);ctx.fillStyle=item.color||'#2b2d4c';ctx.textBaseline='top';ctx.textAlign='left';
    if(overflow){ctx.save();ctx.beginPath();ctx.rect(item.x,item.y,w,h);ctx.clip();}
    for(let index=0;index<lines.length;index++){
      const line=lines[index],y=item.y+index*s.size*s.lineHeight;
      if(overflow&&y>=item.y+h)break;
      const width=s.underline||s.align!=='left'?ctx.measureText(line).width:0;
      const space=Math.max(0,w-width),x=item.x+(s.align==='center'?space/2:s.align==='right'?space:0);
      ctx.fillText(line,x,y);
      if(s.underline&&line){ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=Math.max(1,s.size/18);ctx.beginPath();ctx.moveTo(x,y+s.size*1.08);ctx.lineTo(x+width,y+s.size*1.08);ctx.stroke();}
    }
    if(overflow)ctx.restore();
  }
  let api=null,current=null;
  const $=id=>document.getElementById(id);
  function close(){const before=current;current=null;$('textEditBackdrop').hidden=true;$('textEditContent').value='';if(before?.trigger?.isConnected&&before.trigger.offsetParent!==null)before.trigger.focus();}
  function colorInput(value){if(/^#[a-f\d]{3}$/i.test(value))return '#'+[...value.slice(1)].map(c=>c+c).join('');return /^#[a-f\d]{6,8}$/i.test(value)?value.slice(0,7):'#2b2d4c';}
  function draft(){
    const item=current.item;if(item.stickyNote)return {...item,text:$('textEditContent').value,stickyNote:{color:$('textNoteColor').value,collapsed:$('textNoteCollapsed').checked}};
    return {...item,text:$('textEditContent').value,fontFamily:$('textEditFont').value,size:Number($('textEditSize').value),color:current.colorChanged?$('textEditColor').value:item.color,
      bold:$('textEditBold').getAttribute('aria-pressed')==='true',italic:$('textEditItalic').getAttribute('aria-pressed')==='true',underline:$('textEditUnderline').getAttribute('aria-pressed')==='true',align:$('textEditAlign').value,lineHeight:Number($('textEditSpacing').value),w:Number($('textEditWidth').value)};
  }
  function preview(){if(!current)return;const item=draft(),s=style(item),editor=$('textEditContent');editor.style.fontFamily=stack(s);editor.style.fontSize=s.size+'px';editor.style.fontWeight=s.bold?'700':'400';editor.style.fontStyle=s.italic?'italic':'normal';editor.style.textDecoration=s.underline?'underline':'none';editor.style.color=item.stickyNote?'#51452f':item.color;editor.style.backgroundColor=item.stickyNote?(NOTE_COLORS[item.stickyNote.color]||NOTE_COLORS.yellow)[0]:'';editor.style.textAlign=s.align;editor.style.lineHeight=String(s.lineHeight);}
  function open(item,scope){
    if(item?.type!=='text')return;close();const s=style(item);current={item:{...item},scope,trigger:document.activeElement,colorChanged:false};
    const note=Boolean(item.stickyNote);
    $('textEditHeading').textContent=note?(scope.creating?'Add a sticky note':'Edit sticky note'):'Edit text';
    $('textEditApply').textContent=scope.creating?'Add note':'Save changes';
    $('textEditClose').setAttribute('aria-label',note?'Cancel note editing':'Cancel text editing');
    $('textEditHint').textContent=note?'Use Select to move your note anywhere, including the margin. Fold it to keep the page clear. ⌘/Ctrl+Enter saves.':'Changes apply to this text box. New text uses your last font settings. ⌘/Ctrl+Enter applies · Escape cancels.';
    $('textNoteSettings').hidden=!note;$('textFormatGrid').hidden=note;$('textFormatRow').hidden=note;
    $('textEditContent').maxLength=note?4000:1000000;
    if(note){$('textNoteColor').value=item.stickyNote.color;$('textNoteCollapsed').checked=item.stickyNote.collapsed;}
    $('textEditFont').value=s.fontFamily;$('textEditSize').value=s.size;$('textEditColor').value=colorInput(item.color);$('textEditWidth').value=item.w||480;$('textEditAlign').value=s.align;$('textEditSpacing').value=s.lineHeight;
    for(const [id,key] of [['textEditBold','bold'],['textEditItalic','italic'],['textEditUnderline','underline']])$(id).setAttribute('aria-pressed',String(s[key]));
    $('textEditContent').value=item.text;$('textEditStatus').textContent='';$('textEditBackdrop').hidden=false;preview();$('textEditContent').focus();
  }
  function apply(){
    if(!current)return;const entry=current,item=draft();
    if(item.stickyNote&&(!item.text.trim()||item.text.length>4000)){$('textEditStatus').textContent='Write a note with 1–4,000 characters. Use Delete selection to remove an existing note.';return;}
    if(!item.stickyNote&&(!Number.isFinite(item.size)||item.size<1||item.size>300||!Number.isFinite(item.w)||item.w<1||item.w>2200||!Number.isFinite(item.lineHeight)||item.lineHeight<.8||item.lineHeight>3)){$('textEditStatus').textContent='Choose a size from 1–300, width from 1–2200 and line spacing from 0.8–3.';return;}
    try{api.apply(item,entry.scope);close();}catch(error){$('textEditStatus').textContent=error.message||'The text could not be updated.';}
  }
  function init(adapter){
    api=adapter;$('textEditFont').replaceChildren(...FONTS.map(f=>{const option=document.createElement('option');option.value=f.name;option.textContent=f.name==='system-ui'?'System':f.name;return option;}));
    $('textEditClose').onclick=$('textEditCancel').onclick=close;$('textEditForm').onsubmit=event=>{event.preventDefault();apply();};
    for(const id of ['textEditFont','textEditSize','textEditWidth','textEditAlign','textEditSpacing'])$(id).oninput=preview;
    $('textEditColor').oninput=()=>{if(current)current.colorChanged=true;preview();};
    $('textNoteColor').onchange=preview;
    for(const id of ['textEditBold','textEditItalic','textEditUnderline'])$(id).onclick=()=>{$(id).setAttribute('aria-pressed',String($(id).getAttribute('aria-pressed')!=='true'));preview();};
    $('textEditBackdrop').onkeydown=event=>{
      if(event.key==='Escape'){event.preventDefault();close();return;}
      if((event.metaKey||event.ctrlKey)&&event.key==='Enter'){event.preventDefault();apply();return;}
      if(event.key==='Tab'){const controls=[...$('textEditDialog').querySelectorAll('button,input,textarea,select')].filter(el=>!el.disabled&&el.getClientRects().length),first=controls[0],last=controls.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}
    };
  }
  const exported=Object.freeze({FONTS,NOTE_COLORS,style,stack,font,wrap,layout,draw,init,open,close,isOpen:()=>current!==null});
  if(typeof module!=='undefined'&&module.exports)module.exports=exported;global.WindsText=exported;
})(typeof window!=='undefined'?window:globalThis);
