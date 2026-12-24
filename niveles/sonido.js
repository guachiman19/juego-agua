/* Sonido del nivel, todo sintetizado (sin archivos). Arranca con el primer toque, como exigen los navegadores. */
export function createSound(){
 let c=null,out=null,wat=null,wf=null,whl=null,on=true,last=0,noise=null;
 try{on=localStorage.getItem('nac_mudo')!=='1'}catch(e){}
 function wake(){
  if(!on)return;
  if(!c){
   const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
   c=new AC();out=c.createGain();out.gain.value=.55;out.connect(c.destination);
   noise=c.createBuffer(1,c.sampleRate*2,c.sampleRate);const d=noise.getChannelData(0);for(let q=0;q<d.length;q++)d[q]=Math.random()*2-1;
   const loop=(f,q)=>{const s=c.createBufferSource(),b=c.createBiquadFilter(),g=c.createGain();s.buffer=noise;s.loop=true;b.type='bandpass';b.frequency.value=f;b.Q.value=q;g.gain.value=0;s.connect(b);b.connect(g);g.connect(out);s.start();return [g,b]};
   [wat,wf]=loop(700,.5);[whl]=loop(260,1.2);
  }
  if(c.state==='suspended')c.resume();
 }
 const ok=()=>c&&on;
 function burst(f,dur,vol,q=1){if(!ok())return;const t=c.currentTime,s=c.createBufferSource(),b=c.createBiquadFilter(),g=c.createGain();s.buffer=noise;b.type='bandpass';b.frequency.value=f;b.Q.value=q;
  g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);s.connect(b);b.connect(g);g.connect(out);s.start(t,Math.random()*1.5,dur+.05)}
 /* cuerda pulsada, tipo koto */
 function pluck(f,at=0,vol=.22,len=1.6){if(!ok())return;const t=c.currentTime+at;for(const [m,v] of [[1,1],[2,.35],[3,.14]]){const o=c.createOscillator(),g=c.createGain();o.type=m===1?'triangle':'sine';o.frequency.value=f*m;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol*v,t+.006);g.gain.exponentialRampToValueAtTime(.0006,t+len/m);o.connect(g);g.connect(out);o.start(t);o.stop(t+len)}}
 const SC=[293.7,329.6,392,440,523.3,587.3,659.3,784,880,1046.5];
 const gate=ms=>{const n=performance.now();if(n-last<ms)return false;last=n;return true};
 return {
  wake,
  dig(v=1){if(gate(75))burst(380+Math.random()*320,.11,.32*v,.9)},
  creak(){if(ok()&&gate(95)){burst(170+Math.random()*60,.09,.35,6);pluck(92+Math.random()*10,0,.05,.12)}},
  no(){pluck(146.8,0,.2,.35);pluck(138.6,.08,.16,.4)},
  tick(){pluck(440,0,.1,.25)},
  step(){[0,3,5].forEach((n,q)=>pluck(SC[n],q*.09,.17))},
  bloom(n){[0,2,4,5,7].forEach((k,q)=>pluck(SC[(k+n)%SC.length],q*.12,.19,2.2))},
  win(){[0,2,3,5,4,5,7,9].forEach((k,q)=>pluck(SC[k],.35+q*.17,.22,2.6));[0,3,5].forEach(k=>pluck(SC[k]/2,1.9,.2,3.5))},
  water(v,w){if(!c)return;const t=c.currentTime;wat.gain.setTargetAtTime(on?.03+.2*v:0,t,.4);wf.frequency.setTargetAtTime(520+700*v,t,.5);whl.gain.setTargetAtTime(on?.2*w:0,t,.3)},
  toggle(){on=!on;try{localStorage.setItem('nac_mudo',on?'0':'1')}catch(e){}if(on)wake();return on},
  get on(){return on},
  stop(){if(c){c.close();c=null}}
 };
}
