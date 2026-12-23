import {defaults,normaliseSettings,buildPlot,exportSvg,pathData} from './engine.js';
const $=id=>document.getElementById(id);
const keys=Object.keys(defaults);
let settings={...defaults},plot,animation;
const read=()=>Object.fromEntries(keys.map(k=>[k,$(k).type==='checkbox'?$(k).checked:$(k).value]));
function write(s){for(const k of keys){if($(k).type==='checkbox')$(k).checked=s[k];else $(k).value=s[k];}}
function fitPaper(){
  if(!plot)return;
  const box=$('previewArea'),cs=getComputedStyle(box);
  const w=box.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight);
  const h=box.clientHeight-parseFloat(cs.paddingTop)-parseFloat(cs.paddingBottom);
  const r=plot.layout.width/plot.layout.height;
  const fw=Math.min(w,h*r);
  Object.assign($('paperView').style,{width:fw+'px',height:fw/r+'px'});
}
function render(){
  if(animation)animation.cancel();animation=null;
  settings=normaliseSettings(read());
  plot=buildPlot(settings);
  $('paperView').innerHTML=exportSvg(plot);
  $('paperInfo').textContent=settings.paper+' · '+plot.layout.width+' × '+plot.layout.height+' mm · '+settings.nib.toFixed(2)+' mm nib';
  $('braidOut').textContent=settings.braid+'%';
  $('wallRatioOut').textContent=Math.round(settings.wallRatio*100)+'%';
  $('hatchSpacingOut').textContent=settings.hatchSpacing.toFixed(1)+' mm';
  $('wallRatio').disabled=settings.style==='classic';
  $('hatchSpacing').disabled=settings.style!=='hatched';
  $('pathMetric').textContent=plot.stats.paths.toLocaleString('en-GB');
  $('lengthMetric').textContent=(plot.stats.penDown/1000).toFixed(2)+' m';
  $('pitchMetric').textContent=plot.layout.pitch.toFixed(2)+' mm';
  $('routeMetric').textContent=plot.stats.routeCells+' cells';
  $('exportRoute').disabled=!settings.route;
  $('animate').textContent='▶ Trace route';
  const warn=plot.stats.minimumGap<settings.nib*.5||plot.stats.paths>2000;
  $('warning').className='status'+(warn?' warn':'');
  $('warning').textContent=plot.stats.minimumGap<settings.nib*.5?'Fine features may merge with this nib. Try fewer cells, a finer pen or larger paper.':plot.stats.paths>2000?'Complex plot: consider fewer cells or wider hatch spacing.':'Plot-ready vectors · '+(plot.stats.penUp/1000).toFixed(2)+' m estimated pen-up travel (excludes homing)';
  fitPaper();
}
function download(content,name,type){
  const url=URL.createObjectURL(new Blob([content],{type}));
  const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);
}
const basename=()=>('Maze-'+settings.seed.replace(/[^a-z0-9_-]/gi,'_').slice(0,50)+'-'+settings.paper+'-'+settings.style);
function saveSvg(pass){download(exportSvg(plot,pass),basename()+(pass==='all'?'':'-'+pass)+'.svg','image/svg+xml');}
$('exportAll').onclick=()=>saveSvg('all');$('exportWalls').onclick=()=>saveSvg('walls');$('exportRoute').onclick=()=>saveSvg('route');
$('randomSeed').onclick=()=>{$('seed').value=String(Math.floor(Math.random()*1e9));render();};
$('saveSettings').onclick=()=>download(JSON.stringify({app:'Maze Plot Studio',version:'0.1.0',settings},null,2),basename()+'.json','application/json');
$('loadSettings').onchange=async e=>{
  try{
    const f=e.target.files[0];if(!f)return;
    const data=JSON.parse(await f.text());if(data.app!=='Maze Plot Studio'||!data.settings||typeof data.settings!=='object')throw Error('Choose a Maze Plot Studio settings file.');
    write(normaliseSettings(data.settings));render();
  }catch(err){$('warning').className='status warn';$('warning').textContent=err.message;}finally{e.target.value='';}
};
$('animate').onclick=()=>{
  if(animation){animation.cancel();animation=null;$('animate').textContent='▶ Trace route';render();return;}
  const svg=$('paperView').querySelector('svg'), old=svg.querySelector('#route');
  if(old)old.setAttribute('visibility','hidden');
  const trace=document.createElementNS('http://www.w3.org/2000/svg','path');
  trace.setAttribute('d',pathData(plot.route));trace.setAttribute('fill','none');trace.setAttribute('stroke','#b75b36');
  trace.setAttribute('stroke-width',settings.nib);trace.setAttribute('stroke-linecap','round');trace.setAttribute('stroke-linejoin','round');svg.append(trace);
  const len=trace.getTotalLength();trace.style.strokeDasharray=len;trace.style.strokeDashoffset=len;
  animation=trace.animate([{strokeDashoffset:len},{strokeDashoffset:0}],{duration:Math.min(16000,Math.max(2500,plot.stats.routeCells*60)),fill:'forwards',easing:'linear'});
  $('animate').textContent='■ Stop trace';
  animation.onfinish=()=>{animation=null;trace.remove();if(old)old.removeAttribute('visibility');$('animate').textContent='▶ Trace route';};
};
for(const k of keys)$(k).addEventListener('input',render);
document.querySelectorAll('.nib-preset').forEach(b=>b.onclick=()=>{$('nib').value=b.dataset.width;render();});
new ResizeObserver(fitPaper).observe($('previewArea'));
write(settings);render();
