/* Personal notebook organization. No work is performed in drawing callbacks. */
(function(global){
  'use strict';
  const clean=value=>String(value??'').trim().normalize('NFC');
  const key=value=>clean(value).toLocaleLowerCase();
  function tags(value){
    const source=typeof value==='string'?value.split(','):value;
    if(!Array.isArray(source)||source.some(tag=>typeof tag!=='string'))throw Error('Use comma-separated tags.');
    const result=[],seen=new Set();
    for(const raw of source){const tag=clean(raw).replace(/^#+/,'');if(!tag)continue;if(tag.length>32||/[\u0000-\u001f]/.test(tag))throw Error('Each tag can have up to 32 characters.');if(!seen.has(key(tag))){seen.add(key(tag));result.push(tag);}}
    if(result.length>12)throw Error('Use up to 12 tags per notebook.');return result;
  }
  function normalize(value){
    if(value==null)return {folder:'',tags:[],favorite:false};
    if(typeof value!=='object'||Array.isArray(value)||typeof value.folder!=='string'||typeof value.favorite!=='boolean')throw Error('Invalid notebook organization.');
    const folder=clean(value.folder);if(folder.length>60||/[\u0000-\u001f]/.test(folder))throw Error('Folder names can have up to 60 characters.');
    return {folder,tags:tags(value.tags),favorite:value.favorite};
  }
  function matches(book,filter={},query=''){
    const org=normalize(book.organization);
    return (!filter.favorite||org.favorite)&&(filter.folder==null||key(org.folder)===key(filter.folder))&&(!filter.tag||org.tags.some(tag=>key(tag)===key(filter.tag)))&&
      clean(query).toLocaleLowerCase().split(/\s+/).filter(Boolean).every(word=>[book.title,org.folder,...org.tags].join(' ').toLocaleLowerCase().includes(word));
  }
  function folderNames(books,stored=[]){const names=new Map();for(const name of [...stored,...books.map(book=>normalize(book.organization).folder)]){const value=clean(name);if(value&&!names.has(key(value)))names.set(key(value),value);}return [...names.values()].sort((a,b)=>a.localeCompare(b));}
  const $=id=>document.getElementById(id);
  function create(api){
    let account='',folders=[],filter={folder:null,tag:'',favorite:false},edit=null,manager=null;
    const dialog=document.createElement('dialog');dialog.id='organizeNotebookDialog';dialog.className='workspace-dialog';dialog.setAttribute('aria-labelledby','organizeNotebookTitle');
    dialog.innerHTML='<form id="organizeNotebookForm"><header><div><span class="workspace-eyebrow">YOUR LIBRARY</span><h2 id="organizeNotebookTitle">Organize notebook</h2></div><button type="button" data-close aria-label="Close notebook organization">×</button></header><p id="organizeNotebookName" class="workspace-description"></p><label>Folder<input id="notebookFolder" maxlength="60" list="notebookFolderNames" placeholder="Unfiled"><datalist id="notebookFolderNames"></datalist></label><label>Tags<input id="notebookTags" maxlength="420" placeholder="physics, semester 2, revision"><small>Separate tags with commas. Up to 12 tags.</small></label><label class="workspace-check"><input type="checkbox" id="notebookFavorite"> Add to favorites</label><p class="workspace-status" id="organizeNotebookStatus" role="status"></p><footer><button type="button" class="btn btn-outline" data-close>Cancel</button><button type="submit" class="btn btn-primary">Save organization</button></footer></form>';
    const folderDialog=document.createElement('dialog');folderDialog.id='folderManagerDialog';folderDialog.className='workspace-dialog';folderDialog.setAttribute('aria-labelledby','folderManagerTitle');
    folderDialog.innerHTML='<header><div><span class="workspace-eyebrow">KEEP THINGS TOGETHER</span><h2 id="folderManagerTitle">Folders</h2></div><button type="button" data-close aria-label="Close folders">×</button></header><form id="newFolderForm" class="folder-create"><label>New folder<input id="newFolderName" maxlength="60" required placeholder="e.g. Research"></label><button class="btn btn-primary" type="submit">Create</button></form><div class="folder-existing"><label>Existing folder<select id="managedFolder"></select></label><label>Folder name<input id="renameFolderName" maxlength="60"></label><div class="folder-manager-actions"><button type="button" class="btn btn-outline" id="renameFolder">Rename</button><button type="button" class="btn btn-outline" id="removeFolder">Remove folder</button></div></div><p class="workspace-description">Removing a folder keeps its notebooks in Unfiled. Folder names you have not used yet are saved on this device.</p><p id="folderManagerStatus" class="workspace-status" role="status"></p><footer><button type="button" class="btn btn-primary" data-close>Done</button></footer>';
    document.body.append(dialog,folderDialog);
    const catalogKey=()=>`winds-notes-folders-v1-${account}`;
    const valid=entry=>entry&&entry.account===api.account();
    function close(){edit=null;manager=null;if(dialog.open)dialog.close();if(folderDialog.open)folderDialog.close();}
    for(const d of [dialog,folderDialog])for(const button of d.querySelectorAll('[data-close]'))button.onclick=close;
    dialog.addEventListener('close',()=>{if(!dialog.open)edit=null;});folderDialog.addEventListener('close',()=>{if(!folderDialog.open)manager=null;});
    function reset(){close();account=api.account();filter={folder:null,tag:'',favorite:false};try{const saved=JSON.parse(localStorage.getItem(catalogKey())||'[]');folders=Array.isArray(saved)?folderNames([],saved.filter(name=>typeof name==='string'&&clean(name).length<=60).slice(0,100)):[];}catch{folders=[];}}
    function saveFolders(next){if(next.length>100)throw Error('Use up to 100 folders.');localStorage.setItem(catalogKey(),JSON.stringify(next));folders=next;}
    function checkedFolder(value){const name=clean(value);normalize({folder:name,tags:[],favorite:false});if(!name)throw Error('Enter a folder name.');return folderNames(api.books(),folders).find(folder=>key(folder)===key(name))||name;}
    function change(id,organization){
      if(account!==api.account()||!api.ready())throw Error('Finish writing before organizing your library.');
      const book=api.books().find(book=>book.id===id);if(!book)throw Error('This notebook is no longer in your library.');
      const next=normalize(organization);api.change(book,next);return next;
    }
    function options(select,entries,selected){select.replaceChildren(...entries.map(([value,label])=>{const option=document.createElement('option');option.value=value;option.textContent=label;return option;}));select.value=selected;}
    function refresh(){
      if(account!==api.account())reset();
      const books=api.books(),names=folderNames(books,folders),allTags=new Map();
      for(const book of books)for(const tag of normalize(book.organization).tags)if(!allTags.has(key(tag)))allTags.set(key(tag),tag);
      if(filter.folder!==null&&filter.folder!==''&&!names.some(name=>key(name)===key(filter.folder)))filter.folder=null;
      if(filter.tag&&!allTags.has(key(filter.tag)))filter.tag='';
      options($('libraryFolderFilter'),[['@all','All folders'],['@unfiled','Unfiled'],...names.map(name=>['folder:'+name,name])],filter.folder===null?'@all':filter.folder===''?'@unfiled':'folder:'+filter.folder);
      options($('libraryTagFilter'),[['','All tags'],...[...allTags.values()].sort((a,b)=>a.localeCompare(b)).map(tag=>[tag,'#'+tag])],filter.tag);
      $('libraryFavorites').setAttribute('aria-pressed',String(filter.favorite));
      $('libraryFavoritesCount').textContent=String(books.filter(book=>normalize(book.organization).favorite).length);
      $('clearLibraryFilters').hidden=filter.folder===null&&!filter.tag&&!filter.favorite&&!$('searchNotebooks').value;
    }
    function decorate(){
      const books=new Map(api.books().map(book=>[book.id,book]));let count=0;
      for(const card of $('notebookGrid').querySelectorAll('[data-open]')){
        const book=books.get(card.dataset.open);if(!book)continue;count++;const org=normalize(book.organization),star=document.createElement('button');
        star.type='button';star.className='notebook-favorite';star.dataset.favorite=book.id;star.textContent=org.favorite?'★':'☆';star.setAttribute('aria-pressed',String(org.favorite));star.setAttribute('aria-label',`${org.favorite?'Remove':'Add'} ${book.title} ${org.favorite?'from':'to'} favorites`);star.title=org.favorite?'Remove from favorites':'Add to favorites';card.querySelector('.notebook-meta').insertBefore(star,card.querySelector('[data-notebook-menu]'));
        const meta=document.createElement('div');meta.className='notebook-organization';
        if(org.folder){const label=document.createElement('span');label.className='notebook-folder';label.textContent=org.folder;label.title=org.folder;meta.append(label);}
        for(const tag of org.tags){const button=document.createElement('button');button.type='button';button.dataset.tagFilter=tag;button.textContent='#'+tag;button.title='Filter by '+tag;meta.append(button);}
        if(meta.childElementCount)card.append(meta);
      }
      $('libraryResultCount').textContent=`${count} of ${api.books().length} notebooks`;
    }
    function editBook(id){
      if(!api.ready()){api.toast('Finish writing before organizing this notebook.');return;}
      const book=api.books().find(book=>book.id===id);if(!book)return;api.closeMenus();
      edit={account:api.account(),id,before:JSON.stringify(normalize(book.organization))};
      $('organizeNotebookName').textContent=book.title;const org=normalize(book.organization);
      $('notebookFolder').value=org.folder;$('notebookTags').value=org.tags.join(', ');$('notebookFavorite').checked=org.favorite;$('organizeNotebookStatus').textContent='';
      $('notebookFolderNames').replaceChildren(...folderNames(api.books(),folders).map(name=>{const option=document.createElement('option');option.value=name;return option;}));dialog.showModal();$('notebookFolder').focus();
    }
    $('organizeNotebookForm').onsubmit=event=>{event.preventDefault();if(!valid(edit))return;try{
      const book=api.books().find(book=>book.id===edit.id);if(!book||JSON.stringify(normalize(book.organization))!==edit.before)throw Error('This notebook organization changed. Reopen it to keep the latest changes.');
      const raw=clean($('notebookFolder').value),folder=raw?checkedFolder(raw):'';
      const id=edit.id;change(id,{folder,tags:tags($('notebookTags').value),favorite:$('notebookFavorite').checked});close();api.render();([...document.querySelectorAll('[data-notebook-menu]')].find(button=>button.dataset.notebookMenu===id)||$('libraryFolderFilter')).focus();api.toast('Notebook organization saved');
    }catch(error){$('organizeNotebookStatus').textContent=error.message;}};
    function folderList(selected=''){
      const names=folderNames(api.books(),folders);options($('managedFolder'),names.length?names.map(name=>[name,name]):[['','No folders yet']],selected||names[0]||'');
      $('renameFolderName').value=$('managedFolder').value;$('renameFolder').disabled=$('removeFolder').disabled=!names.length;
    }
    function openFolders(){if(!api.ready())return;api.closeMenus();manager={account:api.account()};$('folderManagerStatus').textContent='';$('newFolderName').value='';folderList();folderDialog.showModal();$('newFolderName').focus();}
    $('managedFolder').onchange=()=>$('renameFolderName').value=$('managedFolder').value;
    $('newFolderForm').onsubmit=event=>{event.preventDefault();if(!valid(manager))return;try{const name=checkedFolder($('newFolderName').value);saveFolders(folderNames(api.books(),[...folders,name]));folderList(name);$('newFolderName').value='';$('folderManagerStatus').textContent='Folder created. Use Organize notebook to add notebooks.';api.render();}catch(error){$('folderManagerStatus').textContent=error.message;}};
    function updateFolder(remove){
      if(!valid(manager)||!api.ready())return;const from=$('managedFolder').value;if(!from)return;
      try{
        const desired=clean($('renameFolderName').value),to=remove?'':key(desired)===key(from)?desired:checkedFolder(desired);
        if(remove&&!confirm(`Remove “${from}”? Its notebooks will stay in Unfiled.`))return;
        const names=folderNames(api.books(),folders).filter(name=>key(name)!==key(from));if(to)names.push(to);saveFolders(folderNames([],names));
        const affected=api.books().filter(book=>key(normalize(book.organization).folder)===key(from));
        for(const book of affected)change(book.id,{...normalize(book.organization),folder:to});
        if(filter.folder!==null&&key(filter.folder)===key(from))filter.folder=remove?null:to;
        folderList(to);api.render();$('folderManagerStatus').textContent=remove?'Folder removed. Notebooks kept.':'Folder renamed.';
      }catch(error){$('folderManagerStatus').textContent=error.message;}
    }
    $('renameFolder').onclick=()=>updateFolder(false);$('removeFolder').onclick=()=>updateFolder(true);
    $('libraryFolderFilter').onchange=event=>{const value=event.target.value;filter.folder=value==='@all'?null:value==='@unfiled'?'':value.slice(7);api.render();};
    $('libraryTagFilter').onchange=event=>{filter.tag=event.target.value;api.render();};
    $('libraryFavorites').onclick=()=>{filter.favorite=!filter.favorite;api.render();};
    $('clearLibraryFilters').onclick=()=>{filter={folder:null,tag:'',favorite:false};$('searchNotebooks').value='';api.render();};
    $('manageLibraryFolders').onclick=openFolders;
    reset();
    return {reset,close,refresh,decorate,edit:editBook,openFolders,isOpen:()=>dialog.open||folderDialog.open,
      matches:(book,query)=>matches(book,filter,query),newOrganization:()=>filter.folder?{folder:filter.folder,tags:[],favorite:false}:null,
      tag(value){filter.tag=value;api.render();},toggleFavorite(id){try{const book=api.books().find(book=>book.id===id);if(!book)return;const restore=document.activeElement?.dataset.favorite===id,org=normalize(book.organization);change(id,{...org,favorite:!org.favorite});api.render();if(restore)([...document.querySelectorAll('[data-favorite]')].find(button=>button.dataset.favorite===id)||$('libraryFavorites')).focus();}catch(error){api.toast(error.message);}}};
  }
  const exported=Object.freeze({normalize,tags,matches,folderNames,create});
  if(typeof module!=='undefined'&&module.exports)module.exports=exported;global.WindsLibrary=exported;
})(typeof window!=='undefined'?window:globalThis);
