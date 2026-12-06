'use strict';
const $ = id => document.getElementById(id);
const storeKey = 'guru.winter.evening.v1';
const defaults = () => ({
  started: false, room: 0, final: false, visited: [], done: [], cards: [], stories: [], photos: [],
  album: -2, tvUnlocked: false, dilemma: 0, choice: null, clips: {}, karaokeEnded: false,
  sound: true, volume: .65, still: matchMedia('(prefers-reduced-motion: reduce)').matches
});
let state = defaults();
try {
  const stored = JSON.parse(localStorage.getItem(storeKey));
  if (stored && typeof stored === 'object') state = Object.assign(state, stored);
} catch {}
const save = () => { try { localStorage.setItem(storeKey, JSON.stringify(state)); } catch {} };
const number = n => String(n).padStart(2, '0');
const nextRoom = () => ROOMS.findIndex((room,i) => i && !state.done.includes(i));
const available = id => id >= 1 && id <= 10 && (nextRoom() < 0 || id <= nextRoom());
if (!available(state.room)) state.room = 0;
const unique = (list, value) => {if (!list.includes(value)) list.push(value);};
const icon = key => '<svg class="glyph" aria-hidden="true"><use href="#icon-'+key+'"></use></svg>';
const button = (action,label,cls='',extra='') => '<button class="'+cls+'" data-action="'+action+'" '+extra+'>'+label+'</button>';
const rect = ([x,y,w,h]) => 'left:'+x+'%;top:'+y+'%;width:'+w+'%;height:'+h+'%';
const page = $('evening'), content = $('content'), objects = $('objects'), panel = $('panel');
const audio = $('track');
let selected = null, reelOpen = false, farewell = false, mediaError = false;
let countdownTimer, noticeTimer, playbackToken = 0, transition = false;
let roomBefore = null;
function message(text) {
  clearTimeout(noticeTimer); $('notice').textContent = text;
  noticeTimer = setTimeout(() => $('notice').textContent = '', 4500);
}
function settings() {
  const vid = $('movie'), clip = TRACKS[state.room];
  audio.volume = Math.min(1,state.volume * (clip?.volume ?? 1));
  audio.muted = !state.sound;
  if (vid) {vid.volume = state.volume; vid.muted = !state.sound;}
  atmosphere.sync({room:state.room, enabled:state.started && state.sound, volume:state.volume, busy:!audio.paused || !!(vid && !vid.paused)});
  page.classList.toggle('still',state.still);
  $('volume').value = Math.round(state.volume*100);
  $('sound').innerHTML = icon(state.sound ? 'sound' : 'mute') + '<span>Звук '+(state.sound ? 'включён' : 'выключен')+'</span>';
  $('sound').setAttribute('aria-pressed',String(state.sound));
  drawWeather();
}
function stopMedia() {
  playbackToken++;
  clearInterval(countdownTimer);
  audio.pause();
  const v = $('movie'); if (v) v.pause();
  page.classList.remove('playing','glimmer');
  const count = $('countdown'); if (count) count.textContent = '';
  settings();
}
function cleanScene() {
  stopMedia();
  $('screen').replaceChildren(); $('screen').className=''; $('screen').removeAttribute('style');
  page.classList.remove('photo');
  selected = null; reelOpen = false; farewell = false;
  mediaError = false; roomBefore = null;
}
function setScene(id, final = false) {
  if (id && !available(id)) return;
  cleanScene(); state.room = id; state.final = final;
  if (id) unique(state.visited,id);
  save(); render();
  if (id && !state.still) $('painting').animate([{opacity:.35},{opacity:1}],{duration:360,easing:'ease-out'});
  const title = content.querySelector('h1,h2');
  if (title) {title.tabIndex=-1; title.focus({preventScroll:true});}
}
function enter(id) {
  if (transition || !available(id) || !state.started) return;
  closePanel();
  if (state.room || state.final) {setScene(id); return;}
  atmosphere.cue('light');
  const win = objects.querySelector('[data-id="'+id+'"]');
  if (win) win.classList.add('entering');
  const [x,y,w,h] = ART.windows[id-1];
  $('stage').style.transformOrigin = (x+w/2)+'% '+(y+h/2)+'%';
  page.classList.add('zooming'); transition = true;
  setTimeout(() => {page.classList.remove('zooming'); transition=false; setScene(id);},state.still ? 0 : 1150);
}
function progress() {
  const current = nextRoom();
  $('progress').innerHTML = '<div class="progress-marks" aria-hidden="true">'+ROOMS.slice(1).map((_,i)=>'<b class="'+(state.done.includes(i+1)?'lit':current===i+1 && state.started?'next':'')+'"></b>').join('')+'</div><span>Зажгли <strong>'+state.done.length+'</strong> из 10 окон</span>';
}
function render() {
  const id = state.room;
  page.dataset.scene = state.final ? 'final' : id ? 'room' : state.started ? 'yard' : 'intro';
  page.dataset.room = id;
  const src = 'assets/images/'+(id ? 'room-'+id : state.final ? 'courtyard-lit' : 'courtyard')+'.webp';
  if ($('painting').getAttribute('src') !== src) $('painting').src = src;
  $('painting').alt = id ? 'Интерьер квартиры «'+ROOMS[id][0]+'»' : 'Зимний двор с десятью окнами и нарядной ёлкой';
  objects.replaceChildren();
  $('garland').innerHTML = id ? '' : ART.tree.map(([x,y],i)=>'<b style="left:'+x+'%;top:'+y+'%;animation-delay:-'+i*.37+'s"></b>').join('');
  if (id) roomScene(id); else courtyard();
  progress(); settings();
}
function courtyard() {
  const next = nextRoom();
  ART.windows.forEach((box,i) => {
    const id=i+1, locked=!available(id), done=state.done.includes(id);
    const win=document.createElement('button');
    win.className='window '+(state.final || done ? 'gold' : state.visited.includes(id) ? 'visited' : '')+(state.started && !state.final && id===next ? ' current':'');
    win.style.cssText=rect(box);
    const [x,y,w,h]=box;
    win.style.setProperty('--pane-size',(10000/w)+'% '+(10000/h)+'%');
    win.style.setProperty('--pane-position',(100*x/(100-w))+'% '+(100*y/(100-h))+'%');
    win.dataset.action='enter'; win.dataset.id=id;
    win.disabled = state.final || !state.started || locked;
    const status=state.final?'праздничный свет':locked?'закрыта':done?'пройдена':'доступна следующей';
    win.setAttribute('aria-label','Квартира '+id+' — '+ROOMS[id][0]+' · '+status);
    win.innerHTML=(locked && !state.final ? '<span class="padlock">'+icon('lock')+'</span>' : id===next && !state.final && state.started ? '<span class="window-number">'+number(id)+'</span>' : '')+'<span class="tooltip">Квартира № '+id+'</span>';
    objects.append(win);
  });
  if (state.final) {
    content.innerHTML='<div class="hero finale"><p class="kicker">Новогодняя встреча команды</p><p class="final-verse">В разных городах.<br>В разных странах.<br>На разных языках.<br><em>Но в одной команде.</em></p><h1>С Новым годом, GURU!</h1><p>Спасибо, что зажигаете свет в других.</p>'+button('photo-mode',icon('camera')+' Для общего фото','quiet photo-mode')+'</div>'+button('leave-photo','Вернуть управление','leave-photo quiet');
  } else if (!state.started) {
    content.innerHTML='<div class="hero"><p class="kicker"><span></span> Новогодняя встреча команды</p><h1>В каждом <br>окне — <em>своя <br>история</em></h1><p class="hero-copy">Десять окон одного дома. За каждым — <br>история нашей команды.</p>'+button('start','Начать вечер '+icon('arrow'),'primary start')+'</div>';
  } else {
    content.innerHTML='<div class="hero yard"><p class="kicker"><span></span> Новогодний двор</p><h1>В каждом окне —<br><em>своя история</em></h1><p class="hero-copy">'+(next>0?'Откройте подсвеченное окно.':'Все десять окон горят.')+'</p>'+(next>0?button('enter','Квартира № '+next+' '+icon('arrow'),'primary','data-id="'+next+'"'):button('final','Зажечь весь дом '+icon('arrow'),'primary'))+'</div>';
  }
}
function hotspot(box,act,idx,label,done=false) {
  if (!box) return;
  const el=document.createElement('button');
  el.className='hotspot'+(done?' found':'')+(selected===idx?' active':'');
  el.style.cssText=rect(box); el.dataset.action=act; el.dataset.id=idx;
  if (selected===idx && state.room===3) {
    const [x,y,w,h]=box;
    el.style.backgroundImage='url("assets/images/room-3.webp")';
    el.style.backgroundSize=(10000/w)+'% '+(10000/h)+'%';
    el.style.backgroundPosition=(100*x/(100-w))+'% '+(100*y/(100-h))+'%';
  }
  el.setAttribute('aria-label',label); el.innerHTML='<span class="pin">'+(done?icon('check'):String(idx+1))+'</span><span class="tooltip">'+label+'</span>';
  objects.append(el);
}
function roomScene(id) {
  const title=ROOMS[id][0];
  let extra='', body='', intro=ROOMS[id][1], activity='';
  if (id===1 || id===3 || id===4) {
    const group = id===1?'cards':id===3?'stories':'photos', entries=QUESTIONS[group];
    const label = i=>id===1?'Открытка '+(i+1):entries[i][0];
    entries.forEach((_,i)=>hotspot(ART[group][i], 'object', i,label(i),state[group].includes(i)));
    if (id===3) activity='Нашли '+state.stories.length+' из 8 историй';
    if (id===1) activity='Открытки · '+state.cards.length+' / 4';
    if (id===4) activity='Выберите фотографию для разговора';
    if (selected!==null) {
      const item=entries[selected];
      const question=id===1?item:id===3?item[1]:item[1][0].toUpperCase()+item[1].slice(1);
      const examples=id===3 && selected===7?'<small>GTA VI, цены на бензин, Игорь Синяк, КВН, искусственный интеллект, мемы, путешествия.</small>':'';
      body='<article class="paper object-note"><div class="paper-label">'+label(selected)+'</div><h3>'+question+'</h3>'+examples+button('discuss','Обсудили '+icon('check'),'ink')+'</article>';
    } else if (id===1 && state.cards.length===4) body='<p class="closing">«Такие разные. Но сегодня мы все под одной крышей».</p>';
    if (id===4 && farewell) body='<p class="closing">«Не все достижения можно внести в резюме. Но от этого они не становятся менее важными».</p>';
  } else if (id===2) {
    if (state.album===-2) hotspot(ART.album,'open-album',0,'Открыть альбом');
    else if (state.album===-1) body='<article class="paper album"><div class="paper-label">Семейный альбом GURU</div>'+QUESTIONS.discussion.map(q=>'<p>'+q+'</p>').join('')+button('page-next','А теперь вспомним, сколько всего мы сделали '+icon('arrow'),'ink')+'</article>';
    else {
      const n=state.album;
      body='<article class="paper album"><div class="paper-label">Альбом достижений · '+number(n+1)+' / 07</div><h3>'+QUESTIONS.achievements[n]+'</h3>'+(n===4?'<a target="_blank" rel="noopener noreferrer" href="https://languru.biz/games">Наши языковые игры ↗</a>':'')+'<div class="row">'+button('page-prev',icon('back')+' Назад','ink')+(n<6?button('page-next','Следующая страница '+icon('arrow'),'ink'):button('tv','Включить телевизор '+icon('play'),'ink'))+'</div></article>';
    }
    if (state.tvUnlocked) renderTV(2);
    if (state.album>=-1) intro='';
  } else if (id===5) {
    const n=state.dilemma;
    body='<div class="dilemma"><div class="duo">'+QUESTIONS.dilemmas[n].map((t,i)=>button('choose',t,'choice paper '+(state.choice===i?'chosen':''),'data-id="'+i+'" aria-pressed="'+(state.choice===i)+'"')).join('<span class="or">или</span>')+'</div><div class="dilemma-nav">'+button('previous',icon('back')+' Предыдущая','quiet')+'<span>'+number(n+1)+' / '+number(QUESTIONS.dilemmas.length)+'</span>'+button('next','Следующая дилемма '+icon('arrow'),'quiet')+button('random','Случайная дилемма','quiet')+'</div></div>';
  } else if (id<=9) {
    const info=REELS[id];
    const device=({6:[69.8,49,10,15],7:[81,46,13,23],8:[84,46,13,17],9:[79,52,9,19]})[id];
    const laptop=id===6 || id===9;
    const deviceButton=document.createElement('button');
    deviceButton.className='device'+(reelOpen && laptop?' awake':'');
    deviceButton.style.cssText=rect(device);
    deviceButton.dataset.action=laptop?'reveal':'music';
    deviceButton.setAttribute('aria-label',laptop?'Открыть ноутбук':id===7?'Включить музыкальный центр':'Включить радиоприёмник');
    deviceButton.innerHTML=laptop && reelOpen ? '<span class="device-screen">'+(id===6?'Новое сообщение':'09:00<br>10:00<br>11:00')+'</span>' : '<span class="device-key">'+icon(laptop?'arrow':'play')+'</span>';
    objects.append(deviceButton);
    extra='<span class="room-kind">Reels Challenge</span>';
    body='<article class="paper reel">'+(reelOpen?'<div class="paper-label">'+info[1]+'</div><h3>'+info[2]+'</h3><p>'+info[3]+'</p>':(id===9?'<div class="clock">08:00</div>':'')+button('reveal',info[0]+' '+icon('arrow'),'ink'))+'</article>'+transport(id);
  } else {
    renderTV(10);
    body='<div class="video-controls">'+button('tv',icon('play')+' Воспроизвести','quiet')+button('pause',icon('pause')+' Пауза','quiet')+button('restart-video',icon('repeat')+' Начать сначала','quiet')+button('full-video',icon('expand')+' Во весь экран','quiet')+'</div>';
    if (state.karaokeEnded || mediaError) body+=button('final','Зажечь весь дом '+icon('arrow'),'primary final-button');
  }
  content.innerHTML='<div class="room-head">'+button('yard',icon('back')+' Вернуться во двор','back')+'<div class="kicker">Квартира № '+number(id)+extra+(id===5?' · Teacher Edition':'')+'</div><h2>'+title+'</h2>'+(intro?'<p>'+intro+'</p>':'')+(activity?'<small>'+activity+'</small>':'')+'</div><div class="room-body">'+body+'</div><div class="room-end">'+button('complete',state.done.includes(id)?'Завершено '+icon('check'):'Завершить квартиру '+icon('check'),'quiet')+'</div>';
  if (roomBefore!==id && TRACKS[id]) {audio.src=TRACKS[id].file; roomBefore=id;}
}
function transport(id) {
  const t=TRACKS[id];
  return '<div class="tape"><div class="tape-heading"><span>Магнитофон</span><strong>'+t.title+'</strong></div><div class="row">'+button('music',icon('play')+' Воспроизвести музыку','quiet')+button('stop','Остановить','quiet')+button('music',icon('repeat')+' Повторить','quiet')+button('rehearse','Репетиция','quiet')+button('film','3, 2, 1 — снимаем!','brass')+'</div><output id="countdown" aria-live="polite"></output></div>';
}
function updateRoom() {save(); render();}
function closeNote() {
  const id=state.room, index=selected;
  if (index!==null && id===3) unique(state.stories,index);
  selected=null; updateRoom();
  objects.querySelector('[data-id="'+index+'"]')?.focus({preventScroll:true});
}
function finishRoom() {
  const id=state.room;
  if (!id) return;
  if (id===4 && !farewell && !state.done.includes(4)) {
    farewell=true; selected=null; updateRoom();
    content.querySelector('[data-action="complete"]').innerHTML='Зажечь окно '+icon('check'); return;
  }
  unique(state.done,id);
  if (id===10) {setScene(0,true);return;}
  setScene(0); message('Окно квартиры № '+id+' зажглось.');
}
function changeDilemma(offset,random=false) {
  const length=QUESTIONS.dilemmas.length;
  const step=random && length>1 ? 1+Math.floor(Math.random()*(length-1)):offset;
  state.dilemma=(state.dilemma+step+length)%length;
  state.choice=null; atmosphere.cue('paper'); updateRoom();
}

function renderTV(id) {
  const holder=$('screen');
  holder.className='on';
  holder.style.cssText=rect(ART.tv[id])+';border-radius:8% / 12%';
  if ($('movie') || holder.querySelector('button')) return;
  holder.innerHTML=button('tv',icon('play')+(id===2?'Наши маленькие и большие победы':'А теперь поём все вместе!'),'tv-poster','aria-label="Включить телевизор"');
}
function videoFailed(id) {
  const box=$('screen');
  mediaError=true; stopMedia(); box.replaceChildren();
  renderTV(id);
  message('Видео недоступно. Проверьте файл в папке assets/video.');
  if (id===10) roomScene(10);
}
function videoPlay(restart=false,fullscreen=false) {
  const id=state.room;
  if (!VIDEOS[id] || (id===2 && !state.tvUnlocked)) return;
  const box=$('screen'); let v=$('movie');
  if (!v) {
    atmosphere.cue('tv');
    v=document.createElement('video'); v.id='movie'; v.controls=true; v.playsInline=true;
    v.setAttribute('aria-label',id===2?'Наши маленькие и большие победы':'Новогоднее караоке');
    v.addEventListener('error',()=>{if ($('movie')===v) videoFailed(id);});
    v.addEventListener('play',()=>{audio.pause(); page.classList.add('playing'); settings();});
    v.addEventListener('pause',()=>{page.classList.remove('playing');settings();});
    v.addEventListener('ended',()=>{
      page.classList.remove('playing');
      if (id===10 && state.room===10) {state.karaokeEnded=true;unique(state.done,10);updateRoom();}
    });
    box.replaceChildren(v); v.src=VIDEOS[id]; settings();
  }
  if (restart) v.currentTime=0;
  if (fullscreen) full(v);
  v.play().catch(e=>{
    if (e.name!=='AbortError' && v.isConnected && !v.error) message('Нажмите кнопку воспроизведения на экране телевизора.');
  });
}
function full(el=document.documentElement) {
  const request=document.fullscreenElement ? document.exitFullscreen() : el.requestFullscreen?.();
  if (request) request.catch(()=>message('В этом окне браузера полноэкранный режим недоступен.'));
  else message('Для полного экрана используйте F11.');
}
function clipConfig() {
  const t=TRACKS[state.room];
  return {...t,...state.clips[state.room]};
}
async function playMusic() {
  const id=state.room;
  if (!TRACKS[id]) return;
  stopMedia();
  const token=playbackToken, cfg=clipConfig();
  try {
    // play() stays within the click gesture where possible. Seeking works after metadata arrives.
    const seek=()=>{if (token===playbackToken && Number.isFinite(audio.duration)) audio.currentTime=Math.min(cfg.start,Math.max(0,audio.duration-.12));};
    if (audio.readyState>=1) seek();
    else audio.addEventListener('loadedmetadata',seek,{once:true});
    await audio.play();
    if (token!==playbackToken) return;
    page.classList.toggle('glimmer',id===7 || id===9);
  } catch(e) {
    if (token===playbackToken && e.name!=='AbortError') message('Музыка недоступна. Проверьте файл в папке assets/audio.');
  }
  settings();
}
audio.addEventListener('timeupdate',()=>{
  if (!TRACKS[state.room] || audio.paused) return;
  const {start,duration}=clipConfig();
  if (duration && audio.currentTime>=start+duration) stopMedia();
});
audio.addEventListener('play',settings);
audio.addEventListener('pause',()=>{page.classList.remove('glimmer');settings();});
audio.addEventListener('ended',stopMedia);
audio.addEventListener('error',()=>{if (TRACKS[state.room]) message('Аудиофайл недоступен. Вечер можно продолжить.');});
function film() {
  stopMedia(); const id=state.room; let count=3;
  const out=$('countdown'); out.textContent=count;
  countdownTimer=setInterval(()=>{
    if (state.room!==id) {clearInterval(countdownTimer);return;}
    count--;
    if (count>0) {out.textContent=count;return;}
    clearInterval(countdownTimer); playMusic(); out.textContent='Снимаем!';
    setTimeout(()=>{if (out.textContent==='Снимаем!') out.textContent='';},1400);
  },1000);
}
function showPanel() {
  if (transition) return;
  const id=state.room, t=TRACKS[id];
  const roomLinks=ROOMS.slice(1).map(([title],i)=>{
    const n=i+1,locked=!available(n);
    return button('jump','<strong>'+number(n)+'</strong> '+title+(locked?' '+icon('lock'):''),'','data-id="'+n+'" '+(locked?'disabled':''));
  }).join('');
  let inside='<div class="panel-grid">'+roomLinks+'</div>';
  if (id) {
    inside+='<div class="panel-section">'+button('repeat-room','Повторить задание','quiet')+button('skip','Пропустить вопрос','quiet')+button('panel-complete','Завершить квартиру','quiet')+'</div>';
  }
  if (t) {
    const cfg=clipConfig();
    inside+='<div class="panel-section"><details open><summary>Фрагмент песни</summary><div class="clip-fields"><label>Начало, с <input type="number" id="clip-start" min="0" step="0.1" value="'+cfg.start+'"></label><label>Длина, с <input type="number" id="clip-duration" min="0.1" step="0.1" placeholder="Весь трек" value="'+(cfg.duration??'')+'"></label></div><div class="row">'+button('clip-save','Сохранить','quiet')+button('clip-test','Прослушать','quiet')+button('stop','Стоп','quiet')+button('clip-mark','Начать с текущего места','quiet')+'</div><label>Прослушивание <input type="range" id="clip-seek" aria-label="Позиция в песне" min="0" max="'+(Number.isFinite(audio.duration)?audio.duration:0)+'" step=".1" value="'+audio.currentTime+'"><output id="clip-time">'+Math.floor(audio.currentTime)+' с</output></label>'+(t.reference?'<a href="'+t.reference+'" target="_blank" rel="noopener noreferrer">Музыкальный референс ↗</a>':'')+'</details></div>';
  }
  inside+='<div class="panel-section">'+button('toggle-sound',state.sound?'Выключить звук':'Включить звук','quiet')+button('motion',state.still?'Включить анимацию':'Отключить анимацию','quiet')+button('full',icon('expand')+' Во весь экран','quiet')+'</div>';
  inside+='<div class="panel-section">'+button('final','Перейти к финальной сцене','quiet')+button('reset-confirm','Сбросить прогресс','quiet')+'</div>';
  $('panel-body').innerHTML=inside;
  if (!panel.open) panel.showModal();
}
function closePanel() {if (panel.open) panel.close();}
function saveClip() {
  const begin=$('clip-start'), len=$('clip-duration'), end=Number.isFinite(audio.duration)?audio.duration:Infinity;
  if (!begin.checkValidity() || !len.checkValidity() || Number(begin.value)>=end) {
    message('Проверьте время начала и длительность фрагмента.');begin.focus(); return false;
  }
  state.clips[state.room]={start:Number(begin.value),duration:len.value===''?null:Number(len.value)};
  save();return true;
}
function repeatRoom() {
  const id=state.room;
  if (id===1) state.cards=[];
  if (id===2) {state.album=-2; state.tvUnlocked=false;}
  if (id===3) state.stories=[];
  if (id===4) state.photos=[];
  if (id===5) {state.dilemma=0;state.choice=null;}
  if (id===10) state.karaokeEnded=false;
  closePanel();setScene(id);
}
function skip() {
  const id=state.room;
  closePanel();
  if (id===5) {changeDilemma(1);return;}
  if (id===2) {action(state.album===-2?'open-album':state.album===6?'tv':'page-next');return;}
  if (id<=4) {
    const group=id===1?'cards':id===3?'stories':'photos', count=QUESTIONS[group].length;
    const pos=selected ?? -1;
    action('object',(pos+1)%count);return;
  }
  if (id===10) {action('pause');state.karaokeEnded=true;updateRoom();return;}
  reelOpen=true;updateRoom();
}
function action(act,id=0) {
  switch (act) {
    case 'start': state.started=true; atmosphere.init(); save();render(); objects.querySelector('.current')?.focus({preventScroll:true}); break;
    case 'enter': enter(id);break;
    case 'jump': if (!available(id)) break; state.started=true; atmosphere.init();enter(id);break;
    case 'yard': setScene(0);break;
    case 'object':
      selected=id;farewell=false;
      if (state.room===1) unique(state.cards,id);
      if (state.room===4) unique(state.photos,id);
      atmosphere.cue('paper');updateRoom();content.querySelector('[data-action=discuss]')?.focus({preventScroll:true});break;
    case 'discuss': closeNote();break;
    case 'open-album': state.album=-1;atmosphere.cue('page');updateRoom();break;
    case 'page-next':case 'page-prev':
      state.album=Math.max(-1,Math.min(6,state.album+(act==='page-next'?1:-1)));
      if (state.album===6) state.tvUnlocked=true;
      atmosphere.cue('page');updateRoom();break;
    case 'choose': state.choice=id;atmosphere.cue('paper');updateRoom();break;
    case 'previous':case 'next':case 'random':changeDilemma(act==='previous'?-1:1,act==='random');break;
    case 'reveal':reelOpen=true;atmosphere.cue('light');updateRoom();break;
    case 'rehearse':reelOpen=true;updateRoom();playMusic();message('Репетиция — попробуйте реакцию под музыку.');break;
    case 'music':playMusic();break;
    case 'stop':stopMedia();break;
    case 'film':reelOpen=true;updateRoom();film();break;
    case 'tv':case 'restart-video':case 'full-video':videoPlay(act==='restart-video',act==='full-video');break;
    case 'pause':$('movie')?.pause();break;
    case 'complete':finishRoom();break;
    case 'panel-complete':closePanel();farewell=true;finishRoom();break;
    case 'final':closePanel();state.started=true;setScene(0,true);break;
    case 'photo-mode': page.classList.add('photo');page.querySelector('.leave-photo').focus({preventScroll:true});page.querySelector('.leave-photo').blur();message('Интерфейс скрыт. Сделайте общий снимок в Zoom. Esc вернёт управление.');break;
    case 'leave-photo':page.classList.remove('photo');break;
    case 'close-panel':closePanel();break;
    case 'repeat-room':repeatRoom();break;
    case 'skip':skip();break;
    case 'toggle-sound':state.sound=!state.sound;atmosphere.init();save();settings();if(panel.open)showPanel();break;
    case 'motion':state.still=!state.still;save();settings();showPanel();break;
    case 'full':full();break;
    case 'clip-save':if(saveClip()){closePanel();message('Настройки фрагмента сохранены.');}break;
    case 'clip-test':if(saveClip())playMusic();break;
    case 'clip-mark':$('clip-start').value=audio.currentTime.toFixed(1);break;
    case 'reset-confirm':
      $('panel-body').innerHTML='<div class="panel-section"><p>Начать вечер заново? Все открытые окна и ответы будут сброшены.</p>'+button('reset','Да, начать заново','brass')+button('cancel-reset','Отмена','quiet')+'</div>';break;
    case 'cancel-reset':showPanel();break;
    case 'reset':{
      const {sound,volume,still,clips}=state;
      state={...defaults(),sound,volume,still,clips};closePanel();page.classList.remove('photo');setScene(0);break;
    }
  }
}
document.addEventListener('click',event=>{
  const el=event.target.closest('button[data-action]');
  if (el && !el.disabled && !transition) action(el.dataset.action,Number(el.dataset.id||0));
});
$('host').onclick=showPanel;$('full').onclick=()=>full();$('sound').onclick=()=>action('toggle-sound');
$('volume').oninput=e=>{state.volume=Number(e.target.value)/100;save();settings();};
document.addEventListener('input',e=>{
  if (e.target.id==='clip-seek' && Number.isFinite(audio.duration)) {
    audio.currentTime=Number(e.target.value);$('clip-time').textContent=Math.floor(audio.currentTime)+' с';
  }
});
audio.addEventListener('timeupdate',()=>{
  if ($('clip-seek') && Number.isFinite(audio.duration)) {
    $('clip-seek').max=audio.duration;$('clip-seek').value=audio.currentTime;$('clip-time').textContent=Math.floor(audio.currentTime)+' с';
  }
});
document.addEventListener('keydown',e=>{
  if (e.key==='Escape' && !panel.open && !transition) {
    if (page.classList.contains('photo')) page.classList.remove('photo');
    else if (selected!==null) {selected=null;updateRoom();}
  }
});
panel.addEventListener('click',e=>{if(e.target===panel && !e.target.closest('#panel-body')){const b=panel.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)closePanel();}});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopMedia();});
window.addEventListener('pagehide',stopMedia);
document.addEventListener('pointerdown',()=>{if(state.started)atmosphere.init();},{once:true});
let frame=0, w=0, h=0, particles=[];
function drawWeather() {
  const canvas=$('weather'), ctx=canvas.getContext('2d');
  cancelAnimationFrame(frame);
  if (!ctx) return;
  w=canvas.clientWidth;h=canvas.clientHeight;
  if (canvas.width!==w || canvas.height!==h) {canvas.width=w;canvas.height=h;particles=[];}
  ctx.clearRect(0,0,w,h);
  if (state.room || state.still || document.hidden) return;
  const count=Math.max(22,Math.min(110,Math.round(w/(state.final?13:20))));
  if(particles.length!==count) particles=Array.from({length:count},()=>({x:Math.random()*w,y:Math.random()*h,r:.5+Math.random()*1.4,s:8+Math.random()*28,phase:Math.random()*6.28}));
  let last=performance.now();
  function tick(now) {
    const delta=Math.min(.08,(now-last)/1000);last=now;ctx.clearRect(0,0,w,h);
    for(const p of particles){
      p.y=(p.y+delta*p.s)%h;p.x=(p.x+w+(3+Math.sin(now/2100+p.phase)*5)*delta)%w;
      ctx.fillStyle='rgba(246,243,226,'+(.2+p.r*.15)+')';
      ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fill();
    }
    frame=requestAnimationFrame(tick);
  }
  frame=requestAnimationFrame(tick);
}
window.addEventListener('resize',drawWeather);document.addEventListener('visibilitychange',drawWeather);
render();
// Прогреваем ближайший фон сразу, остальные — последовательно в свободное время.
const warmOrder=[...new Set([Math.max(1,nextRoom()),...Array.from({length:10},(_,i)=>i+1)])];
function preload(i=0) {
  if(i>=warmOrder.length)return;
  const pic=new Image();pic.onload=pic.onerror=()=>setTimeout(()=>preload(i+1),90);
  pic.src='assets/images/room-'+warmOrder[i]+'.webp';
}
preload();
