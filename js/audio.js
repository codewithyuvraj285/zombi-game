import { state } from './state.js';
import { say } from './hud.js';

export function horn(){if(!state.running||state.paused||state.foot)return;
 if(state.sound&&state.ac){const t=state.ac.currentTime;for(const [f,d] of [[392,0],[494,0],[392,.28],[494,.28]]){const o=state.ac.createOscillator(),g=state.ac.createGain();o.type='square';o.frequency.value=f;g.gain.setValueAtTime(.05,t+d);g.gain.exponentialRampToValueAtTime(.001,t+d+.24);o.connect(g);g.connect(state.ac.destination);o.start(t+d);o.stop(t+d+.25)}}
 say('PEEP PEEP!');for(const t of state.traffic){const d=state.player.position.z-t.mesh.position.z;if(t.dir>0&&t.lane<0&&d>0&&d<70)t.yield=4}}
export function initSound(){if(state.ac)return state.ac.resume();const A=window.AudioContext||window.webkitAudioContext;if(!A)return;state.ac=new A();state.osc=state.ac.createOscillator();state.osc.type='sawtooth';const f=state.ac.createBiquadFilter();f.type='lowpass';f.frequency.value=320;state.vol=state.ac.createGain();state.vol.gain.value=0;state.osc.connect(f);f.connect(state.vol);state.vol.connect(state.ac.destination);state.osc.start()}
export function engine(){if(!state.ac)return;state.osc.frequency.value=40+Math.abs(state.speed)*.9;state.vol.gain.value=state.sound&&state.running&&!state.paused?.07:0}
export function noiseBurst(dur,freq,q,gain,type){if(!state.ac||!state.sound)return;const n=state.ac.sampleRate*dur|0,b=state.ac.createBuffer(1,n,state.ac.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,2);
 const s=state.ac.createBufferSource();s.buffer=b;const f=state.ac.createBiquadFilter();f.type=type||'bandpass';f.frequency.value=freq;f.Q.value=q;const g=state.ac.createGain();g.gain.value=gain;s.connect(f);f.connect(g);g.connect(state.ac.destination);s.start()}
export function tone(f0,f1,dur,gain,type){if(!state.ac||!state.sound)return;const o=state.ac.createOscillator(),g=state.ac.createGain(),t=state.ac.currentTime;o.type=type||'sine';o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+dur);g.gain.setValueAtTime(gain,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(g);g.connect(state.ac.destination);o.start(t);o.stop(t+dur)}

export function bootSfx() {
state.sfx={pistol(){noiseBurst(.16,1900,.7,.5);tone(170,50,.12,.5)},pdw(){noiseBurst(.13,2300,.7,.42);tone(150,50,.1,.4)},rifle(){noiseBurst(.22,1300,.6,.65);tone(110,40,.16,.6)},deagle(){noiseBurst(.26,1000,.6,.8);tone(90,35,.2,.75)},
 knife(){noiseBurst(.14,4200,1.2,.3,'highpass')},stab(){noiseBurst(.1,500,1,.45);tone(120,60,.08,.4)},pick(){tone(520,880,.12,.18,'triangle')},heal(){tone(440,880,.18,.16,'triangle');setTimeout(()=>tone(660,1180,.2,.14,'triangle'),90)},
 reload(){noiseBurst(.05,2800,3,.3);setTimeout(()=>noiseBurst(.06,1800,3,.35),520)},empty(){noiseBurst(.03,3500,4,.25)},hit(){noiseBurst(.07,700,1.2,.3)}};
}
