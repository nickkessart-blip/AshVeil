export class AudioEngine {
  constructor(){
    this.ctx=null;this.enabled=true;this.masterVolume=.35;this.musicVolume=.2;this._lastHit=-1;
    try{const saved=JSON.parse(localStorage.getItem('ashveil_audio_v1'));if(Number.isFinite(saved?.sfx))this.masterVolume=Math.max(0,Math.min(1,saved.sfx));if(Number.isFinite(saved?.music))this.musicVolume=Math.max(0,Math.min(1,saved.music));}catch{}
  }
  init(){
    if(this.ctx)return;const Context=window.AudioContext||window.webkitAudioContext;if(!Context){this.enabled=false;return;}
    this.ctx=new Context();this.masterGain=this.ctx.createGain();this.masterGain.gain.value=this.masterVolume;
    const limiter=this.ctx.createDynamicsCompressor();limiter.threshold.value=-14;limiter.ratio.value=8;this.masterGain.connect(limiter);limiter.connect(this.ctx.destination);
    this.noise=this.ctx.createBuffer(1,this.ctx.sampleRate,this.ctx.sampleRate);const channel=this.noise.getChannelData(0);for(let i=0;i<channel.length;i++)channel[i]=Math.random()*2-1;
    this.music=new Audio('/assets/audio/ash-drift.ogg');this.music.loop=true;this.music.volume=this.musicVolume;this.music.preload='none';
    const unlock=()=>{if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{});if(this.musicVolume>0)this.music.play().catch(()=>{});};
    window.addEventListener('pointerdown',unlock);window.addEventListener('keydown',unlock);
  }
  _save(){try{localStorage.setItem('ashveil_audio_v1',JSON.stringify({sfx:this.masterVolume,music:this.musicVolume}));}catch{}}
  setVolume(v){this.masterVolume=Math.max(0,Math.min(1,v));if(this.masterGain)this.masterGain.gain.value=this.masterVolume;this._save();}
  setMusicVolume(v){this.musicVolume=Math.max(0,Math.min(1,v));if(this.music){this.music.volume=this.musicVolume;if(v>0)this.music.play().catch(()=>{});else this.music.pause();}this._save();}
  _playNoise(duration,vol,freq){if(!this.ctx||this.ctx.state!=='running'||this.masterVolume===0)return;const t=this.ctx.currentTime,source=this.ctx.createBufferSource(),filter=this.ctx.createBiquadFilter(),gain=this.ctx.createGain();source.buffer=this.noise;filter.type='lowpass';filter.frequency.value=freq;gain.gain.setValueAtTime(vol,t);gain.gain.exponentialRampToValueAtTime(.001,t+duration);source.connect(filter);filter.connect(gain);gain.connect(this.masterGain);source.start(t,Math.random()*.5,duration);source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect();};}
  _playOsc(type,freq,endFreq,duration,vol){if(!this.ctx||this.ctx.state!=='running'||this.masterVolume===0)return;const t=this.ctx.currentTime,osc=this.ctx.createOscillator(),gain=this.ctx.createGain();osc.type=type;osc.frequency.setValueAtTime(freq,t);osc.frequency.exponentialRampToValueAtTime(Math.max(1,endFreq||freq),t+duration);gain.gain.setValueAtTime(vol,t);gain.gain.exponentialRampToValueAtTime(.001,t+duration);osc.connect(gain);gain.connect(this.masterGain);osc.start(t);osc.stop(t+duration);osc.onended=()=>{osc.disconnect();gain.disconnect();};}
  playShot(){this._playNoise(.085,.3,4200);this._playOsc('triangle',165,43,.09,.26);}
  playSwing(){this._playNoise(.12,.16,1800);}
  playHit(){const t=this.ctx?.currentTime??0;if(t-this._lastHit<.07)return;this._lastHit=t;this._playNoise(.055,.22,2400);this._playOsc('triangle',210,80,.07,.12);}
  playCast(){this._playOsc('sine',180,620,.16,.13);this._playNoise(.15,.09,1700);}
  playDeath(){this._playOsc('sawtooth',140,28,.45,.18);this._playNoise(.3,.24,600);}
  playTowerShot(){this._playOsc('sine',600,100,.11,.18);this._playNoise(.07,.12,3200);}
  playHeal(){this._playOsc('sine',440,880,.35,.15);}
  playUIClick(){this._playOsc('sine',720,960,.045,.1);}
}
