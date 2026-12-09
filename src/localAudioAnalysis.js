const FFT_SIZE = 4096;
const HOP_SIZE = 2048;
const NOTE_NAMES = ["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
const MAJOR_PROFILE = [6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88];
const MINOR_PROFILE = [6.33,2.68,3.52,5.38,2.60,3.53,2.54,4.75,3.98,2.69,3.34,3.17];

function fft(real, imag) {
  const n = real.length;
  for (let i=1,j=0;i<n;i++) {
    let bit=n>>1;
    for (;j&bit;bit>>=1) j^=bit;
    j^=bit;
    if (i<j) { [real[i],real[j]]=[real[j],real[i]]; [imag[i],imag[j]]=[imag[j],imag[i]]; }
  }
  for (let len=2;len<=n;len<<=1) {
    const angle=-2*Math.PI/len, wr0=Math.cos(angle), wi0=Math.sin(angle);
    for (let i=0;i<n;i+=len) {
      let wr=1,wi=0;
      for (let j=0;j<len/2;j++) {
        const u=i+j,v=i+j+len/2;
        const tr=real[v]*wr-imag[v]*wi, ti=real[v]*wi+imag[v]*wr;
        real[v]=real[u]-tr; imag[v]=imag[u]-ti;
        real[u]+=tr; imag[u]+=ti;
        const nextWr=wr*wr0-wi*wi0; wi=wr*wi0+wi*wr0; wr=nextWr;
      }
    }
  }
}
function correlation(a,b) {
  const ma=a.reduce((s,v)=>s+v,0)/a.length, mb=b.reduce((s,v)=>s+v,0)/b.length;
  let num=0,da=0,db=0;
  for(let i=0;i<a.length;i++){const x=a[i]-ma,y=b[i]-mb;num+=x*y;da+=x*x;db+=y*y;}
  return num/Math.sqrt((da*db)||1);
}
function estimateKey(chroma) {
  const total=chroma.reduce((s,v)=>s+v,0);
  if (!total) return {key:"",confidence:0};
  const normalized=chroma.map(v=>v/total);
  let best={score:-Infinity,key:"",confidence:0}, second=-Infinity;
  for(let root=0;root<12;root++) for(const [mode,profile] of [["major",MAJOR_PROFILE],["minor",MINOR_PROFILE]]) {
    const rotated=profile.map((_,i)=>normalized[(i+root)%12]);
    const score=correlation(rotated,profile);
    if(score>best.score){second=best.score;best={score,key:`${NOTE_NAMES[root]} ${mode}`,confidence:Math.max(0,Math.min(100,Math.round((score+1)*50)))};}
    else if(score>second) second=score;
  }
  best.confidence=Math.max(0,Math.min(100,Math.round((best.score-second)*250)));
  return best;
}
export async function analyzeLocalAudio(url) {
  if(!url) throw new Error("This deck has no local audio file to analyse.");
  const response=await fetch(url);
  if(!response.ok) throw new Error("Could not read this local audio file.");
  const bytes=await response.arrayBuffer();
  const AudioContextClass=window.AudioContext||window.webkitAudioContext;
  if(!AudioContextClass) throw new Error("Web Audio analysis is not supported in this browser.");
  const context=new AudioContextClass();
  try {
    const buffer=await context.decodeAudioData(bytes.slice(0));
    const channelCount=buffer.numberOfChannels;
    const length=buffer.length;
    const mono=new Float32Array(length);
    for(let c=0;c<channelCount;c++){const data=buffer.getChannelData(c);for(let i=0;i<length;i++)mono[i]+=data[i]/channelCount;}
    const sampleRate=buffer.sampleRate;
    const chroma=new Array(12).fill(0), envelope=[];
    const real=new Float64Array(FFT_SIZE), imag=new Float64Array(FFT_SIZE);
    let rmsTotal=0,frames=0;
    const minFrame=Math.floor(sampleRate*8/HOP_SIZE);
    for(let start=0;start+FFT_SIZE<length;start+=HOP_SIZE){
      let square=0;
      for(let i=0;i<FFT_SIZE;i++){const value=mono[start+i];square+=value*value;real[i]=value*(0.5-0.5*Math.cos(2*Math.PI*i/(FFT_SIZE-1)));imag[i]=0;}
      const rms=Math.sqrt(square/FFT_SIZE);rmsTotal+=rms;frames++;
      envelope.push(rms);
      fft(real,imag);
      for(let bin=2;bin<FFT_SIZE/2;bin++){
        const frequency=bin*sampleRate/FFT_SIZE;
        if(frequency<55||frequency>2000) continue;
        const midi=Math.round(69+12*Math.log2(frequency/440));
        const magnitude=Math.hypot(real[bin],imag[bin]);
        chroma[((midi%12)+12)%12]+=magnitude;
      }
    }
    if(!frames) throw new Error("This audio file is too short to analyse.");
    const key=estimateKey(chroma);
    const onset=[];
    for(let i=1;i<envelope.length;i++) onset.push(Math.max(0,envelope[i]-envelope[i-1]));
    const minLag=Math.max(1,Math.floor(60*sampleRate/(HOP_SIZE*200)));
    const maxLag=Math.min(onset.length-2,Math.ceil(60*sampleRate/(HOP_SIZE*60)));
    let bestLag=0,bestScore=-Infinity;
    for(let lag=minLag;lag<=maxLag;lag++){
      let score=0;
      for(let i=lag;i<onset.length;i++) score+=onset[i]*onset[i-lag];
      if(score>bestScore){bestScore=score;bestLag=lag;}
    }
    let bpm=bestLag?Math.round(60*sampleRate/(HOP_SIZE*bestLag)):0;
    if(bpm>0){while(bpm<70)bpm*=2;while(bpm>180)bpm=Math.round(bpm/2);}
    const averageRms=rmsTotal/frames;
    const energy=Math.max(1,Math.min(5,Math.round(1+Math.log10(1+averageRms*100)*1.8)));
    return {bpm,key:key.key,keyConfidence:key.confidence,energy,duration:buffer.duration};
  } finally { await context.close(); }
}
