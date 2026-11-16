export class PauseMenu {
  constructor(engine,audio,input){
    this.engine=engine;this.audio=audio;this.input=input;this.paused=false;this.inMatch=false;
    this.root=document.createElement('div');this.root.id='pause-menu';this.root.className='hidden';document.body.append(this.root);
    this.button=document.createElement('button');this.button.id='settings-button';this.button.textContent='НАСТРОЙКИ · ESC';document.body.append(this.button);this.button.onclick=()=>this.open();
    window.addEventListener('keydown',e=>{if(e.code!=='Escape'||!document.getElementById('result-screen').classList.contains('hidden'))return;if(this.paused){this.close();return;}if(!document.getElementById('loadout-screen').classList.contains('hidden')||!document.getElementById('client-panel').classList.contains('hidden'))return;e.preventDefault();this.open();});
    document.addEventListener('visibilitychange',()=>{if(document.hidden&&this.inMatch&&!this.paused)this.open();});
  }
  open(){
    if(this.paused)return;this.paused=true;this.input.reset();
    this.root.innerHTML=`<section class="pause-modal"><span class="tier-kicker">ASH VEIL · LOCAL OPERATION</span><h2>${this.inMatch?'ПАУЗА':'НАСТРОЙКИ'}</h2><p>${this.inMatch?'Офлайн-матч остановлен.':'Настройки сохраняются на этом компьютере.'}</p><label>Качество изображения<select id="quality-select"><option value="low">Экономный · разрешение 75%</option><option value="medium">Обычный · разрешение 100%</option><option value="high">Чёткий · разрешение 125%</option></select></label><label>Ограничение кадров<select id="frame-limit"><option value="30">30 FPS</option><option value="60">60 FPS</option></select></label><label>Размер нижней панели<select id="hud-scale-select"><option value=".9">90%</option><option value="1">100%</option><option value="1.1">110%</option></select></label><label>Эффекты<input id="sfx-volume" type="range" min="0" max="100" value="${Math.round(this.audio.masterVolume*100)}"></label><label>Музыка<input id="music-volume" type="range" min="0" max="100" value="${Math.round(this.audio.musicVolume*100)}"></label><div class="pause-controls">WASD · движение<br>ЛКМ / ПКМ / E / Space / R · бой<br>1 / 2 / 3 · модуль &nbsp; Tab · счёт<br>Колесо · камера &nbsp; F3 · диагностика</div><button id="pause-resume" class="lo-btn lo-btn-primary">${this.inMatch?'ПРОДОЛЖИТЬ':'ЗАКРЫТЬ'}</button>${this.inMatch?'<button id="pause-exit" class="lo-btn">ВЕРНУТЬСЯ В АРСЕНАЛ</button>':''}<p id="pause-exit-message" role="status"></p></section>`;
    this.root.classList.remove('hidden');this.root.querySelector('#quality-select').value=this.engine.quality;
    this.root.querySelector('#quality-select').onchange=e=>this.engine.setQuality(e.target.value);
    this.root.querySelector('#frame-limit').value=String(this.engine.frameLimit);this.root.querySelector('#frame-limit').onchange=e=>this.engine.setFrameLimit(Number(e.target.value));
    const scale=this.root.querySelector('#hud-scale-select');scale.value=localStorage.getItem('ashveil_hud_scale_v1')||'1';scale.onchange=e=>{document.documentElement.style.setProperty('--hud-scale',e.target.value);localStorage.setItem('ashveil_hud_scale_v1',e.target.value);};
    this.root.querySelector('#sfx-volume').oninput=e=>this.audio.setVolume(Number(e.target.value)/100);
    this.root.querySelector('#music-volume').oninput=e=>this.audio.setMusicVolume(Number(e.target.value)/100);
    this.root.querySelector('#pause-resume').onclick=()=>this.close();
    let exitArmed=false;this.root.querySelector('#pause-exit')?.addEventListener('click',()=>{if(exitArmed){location.reload();return;}exitArmed=true;this.root.querySelector('#pause-exit-message').textContent='Текущий незавершённый матч будет завершён без результата. Нажмите ещё раз для выхода.';});
  }
  close(){this.paused=false;this.root.classList.add('hidden');this.root.innerHTML='';this.input.reset();}
}
