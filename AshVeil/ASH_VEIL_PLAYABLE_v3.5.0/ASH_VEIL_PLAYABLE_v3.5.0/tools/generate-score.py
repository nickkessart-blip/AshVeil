"""Original Ash Veil music. Optional developer tool; the finished OGG is included."""
import math, wave, subprocess
from pathlib import Path
import numpy as np
sr=24000;beat=.625;duration=40;n=int(sr*duration);t=np.arange(n)/sr
left=np.zeros(n);right=np.zeros(n);rng=np.random.default_rng(350)
def add(start,sound,pan=.5):
 i=int(start*sr);sound=sound[:max(0,n-i)];left[i:i+len(sound)]+=sound*math.sqrt(1-pan);right[i:i+len(sound)]+=sound*math.sqrt(pan)
def hz(midi):return 440*2**((midi-69)/12)
chords=[(45,52,57,60),(41,48,53,57),(48,55,60,64),(43,50,55,59)]
for bar in range(16):
 root,*notes=chords[(bar//2)%4];start=bar*beat*4;tt=np.arange(int(beat*4*sr))/sr;env=np.minimum(1,tt/.3)*np.minimum(1,(beat*4-tt)/.4)
 pad=sum(np.sin(2*np.pi*hz(m)*tt)+.2*np.sin(2*np.pi*hz(m)*2.003*tt) for m in [root,*notes])*.045*env
 add(start,pad,.35 if bar%2 else .65)
 for j in range(8):
  at=start+j*beat/2;tt=np.arange(int(.35*sr))/sr;freq=hz([root+12,*[v+12 for v in notes]][j%4]);env=np.exp(-tt*13)*(1-np.exp(-tt*100));add(at,(np.sin(2*np.pi*freq*tt)+.18*np.sin(2*np.pi*freq*2*tt))*env*.075,.2+.6*(j%2))
 for j in range(4):
  tt=np.arange(int(.23*sr))/sr;phase=2*np.pi*(44*tt+8*(1-np.exp(-tt*40)));kick=np.sin(phase)*np.exp(-tt*21)*.36;add(start+j*beat,kick)
  if j%2:
   noise=rng.uniform(-1,1,len(tt));snare=(noise*.5+np.sin(2*np.pi*165*tt)*.35)*np.exp(-tt*25)*.13;add(start+j*beat,snare)
 for j in range(8):
  tt=np.arange(int(.06*sr))/sr;noise=rng.uniform(-1,1,len(tt));noise=np.r_[noise[0],np.diff(noise)]*.5;add(start+j*beat/2,noise*np.exp(-tt*75)*.037,.3+.4*(j%2))
fade=np.minimum(1,t/1.2)*np.minimum(1,(duration-t)/1.2);stereo=np.stack([left,right],axis=1)*fade[:,None];stereo=np.tanh(stereo*1.6)*.78
out=Path(__file__).resolve().parents[1]/'game/assets/audio';out.mkdir(exist_ok=True);wav=out/'ash-drift.wav'
with wave.open(str(wav),'wb') as f:f.setnchannels(2);f.setsampwidth(2);f.setframerate(sr);f.writeframes((stereo*32767).astype('<i2').tobytes())
subprocess.run(['ffmpeg','-v','error','-y','-i',str(wav),'-c:a','libvorbis','-q:a','4',str(out/'ash-drift.ogg')],check=True);wav.unlink();print('Original 40-second stereo score created')
