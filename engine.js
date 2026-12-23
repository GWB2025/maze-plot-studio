// Original, deterministic rectangular maze generator and physical vector renderer.
export const defaults=Object.freeze({
  seed:'20261223',cols:16,rows:11,algorithm:'depth-first',braid:0,
  style:'architectural',wallRatio:0.24,hatchSpacing:0.9,paper:'A6',
  orientation:'landscape',margin:5,nib:0.36,route:true,multiPen:true
});
const sizes={A4:[210,297],A5:[148,210],A6:[105,148],index:[101.6,152.4]};
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const n=(v,d,a,b)=>Number.isFinite(Number(v))&&v!==''&&v!==null?clamp(Number(v),a,b):d;
const pick=(v,options,d)=>options.includes(v)?v:d;
export function normaliseSettings(s={}){
  return {
    seed:String(s.seed??defaults.seed).slice(0,120),
    cols:Math.round(n(s.cols,defaults.cols,4,45)),
    rows:Math.round(n(s.rows,defaults.rows,4,45)),
    algorithm:pick(s.algorithm,['depth-first','prim'],defaults.algorithm),
    braid:n(s.braid,defaults.braid,0,100),
    style:pick(s.style,['classic','architectural','hatched'],defaults.style),
    wallRatio:n(s.wallRatio,defaults.wallRatio,.12,.42),
    hatchSpacing:n(s.hatchSpacing,defaults.hatchSpacing,.4,3),
    paper:pick(s.paper,Object.keys(sizes),defaults.paper),
    orientation:pick(s.orientation,['portrait','landscape'],defaults.orientation),
    margin:n(s.margin,defaults.margin,2,20),
    nib:n(s.nib,defaults.nib,.1,.9),
    route:typeof s.route==='boolean'?s.route:defaults.route,
    multiPen:typeof s.multiPen==='boolean'?s.multiPen:defaults.multiPen
  };
}
function random(seed){
  let state=2166136261;
  for(const ch of seed){state=Math.imul(state^ch.codePointAt(0),16777619);}
  return ()=>{state=(state+0x6D2B79F5)|0;let t=state;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;};
}
function neighbours(i,cols,rows){
  const x=i%cols,y=Math.floor(i/cols),out=[];
  if(x>0)out.push(i-1);if(x<cols-1)out.push(i+1);
  if(y>0)out.push(i-cols);if(y<rows-1)out.push(i+cols);
  return out;
}
export function generateMaze(settings={}){
  const s=normaliseSettings(settings),{cols,rows}=s, count=cols*rows, rng=random(s.seed);
  const cells=Array.from({length:count},()=>[]),visited=new Uint8Array(count);
  const choose=a=>a[Math.floor(rng()*a.length)];
  const connect=(i,j)=>{cells[i].push(j);cells[j].push(i);};
  visited[0]=1;
  if(s.algorithm==='depth-first'){
    const stack=[0];
    while(stack.length){
      const i=stack.at(-1), choices=neighbours(i,cols,rows).filter(j=>!visited[j]);
      if(!choices.length){stack.pop();continue;}
      const j=choose(choices);connect(i,j);visited[j]=1;stack.push(j);
    }
  }else{
    const frontier=[];
    const add=i=>{for(const j of neighbours(i,cols,rows))if(!visited[j])frontier.push([i,j]);};
    add(0);
    while(frontier.length){
      const k=Math.floor(rng()*frontier.length), [i,j]=frontier[k];
      frontier[k]=frontier.at(-1);frontier.pop();
      if(visited[j])continue;
      connect(i,j);visited[j]=1;add(j);
    }
  }
  for(let i=0;i<count;i++){
    if(cells[i].length!==1||rng()*100>=s.braid)continue;
    const choices=neighbours(i,cols,rows).filter(j=>!cells[i].includes(j));
    if(choices.length)connect(i,choose(choices));
  }
  return {cols,rows,cells,seed:s.seed,algorithm:s.algorithm};
}
export function solveMaze(maze,start=0,end=maze.cells.length-1){
  const parent=new Int32Array(maze.cells.length).fill(-1),queue=[start];parent[start]=start;
  for(let k=0;k<queue.length;k++){
    const i=queue[k];if(i===end)break;
    for(const j of maze.cells[i])if(parent[j]===-1){parent[j]=i;queue.push(j);}
  }
  if(parent[end]===-1)return [];
  const path=[end];while(path.at(-1)!==start)path.push(parent[path.at(-1)]);
  return path.reverse();
}
export function layoutMaze(settings={}){
  const s=normaliseSettings(settings),a=sizes[s.paper];
  const [width,height]=s.orientation==='landscape'?[a[1],a[0]]:a;
  const room=s.margin+s.nib/2+.15, extra=s.style==='classic'?0:s.wallRatio;
  const pitch=Math.min((width-2*room)/(s.cols+extra),(height-2*room)/(s.rows+extra));
  return {width,height,pitch,x:(width-s.cols*pitch)/2,y:(height-s.rows*pitch)/2,
    cols:s.cols,rows:s.rows,wallThickness:pitch*s.wallRatio};
}
function edgeGrid(maze){
  const {cols:c,rows:r,cells}=maze, grid=Array.from({length:2*r+1},()=>Array(2*c+1).fill(false));
  for(let y=0;y<=r;y++)for(let x=0;x<c;x++){
    const wall=y===0||y===r||!cells[(y-1)*c+x].includes(y*c+x);
    grid[y*2][x*2+1]=wall;
  }
  for(let y=0;y<r;y++)for(let x=0;x<=c;x++){
    const wall=x===0||x===c||!cells[y*c+x-1].includes(y*c+x);
    grid[y*2+1][x*2]=wall&&!((x===0&&y===0)||(x===c&&y===r-1));
  }
  for(let y=0;y<=2*r;y+=2)for(let x=0;x<=2*c;x+=2){
    grid[y][x]=Boolean(grid[y]?.[x-1]||grid[y]?.[x+1]||grid[y-1]?.[x]||grid[y+1]?.[x]);
  }
  return grid;
}
const rnd=x=>Number(x.toFixed(4));
function mergeAxis(segments){
  const groups=new Map();
  for(const [[x,y],[u,v]] of segments){
    const horizontal=y===v, fixed=rnd(horizontal?y:x), key=(horizontal?'h':'v')+fixed;
    const a=horizontal?x:y,b=horizontal?u:v;
    if(!groups.has(key))groups.set(key,{horizontal,fixed,intervals:[]});
    groups.get(key).intervals.push([Math.min(a,b),Math.max(a,b)]);
  }
  const paths=[];
  for(const {horizontal,fixed,intervals} of groups.values()){
    intervals.sort((a,b)=>a[0]-b[0]);
    let [lo,hi]=intervals[0];
    const add=()=>paths.push(horizontal?[[lo,fixed],[hi,fixed]]:[[fixed,lo],[fixed,hi]]);
    for(const [a,b] of intervals.slice(1)){
      if(a<=hi+1e-7)hi=Math.max(hi,b);else{add();lo=a;hi=b;}
    }add();
  }return paths;
}
function classicWalls(grid,l){
  const seg=[],{pitch:p,x,y}=l;
  for(let j=0;j<grid.length;j++)for(let i=0;i<grid[j].length;i++){
    if(!grid[j][i])continue;
    if(j%2===0&&i%2===1)seg.push([[x+(i-1)*p/2,y+j*p/2],[x+(i+1)*p/2,y+j*p/2]]);
    if(j%2===1&&i%2===0)seg.push([[x+i*p/2,y+(j-1)*p/2],[x+i*p/2,y+(j+1)*p/2]]);
  }return mergeAxis(seg);
}
function coordinates(count,start,p,t){
  const a=[];for(let i=0;i<=count;i++)a.push(start+i*p-t/2,start+i*p+t/2);return a;
}
// Join collinear hatch fragments across shared wall-tile boundaries.
function mergeHatch(segments){
  const groups=new Map();
  for(const [[x,y],[u]] of segments){
    const c=rnd(y-x);
    if(!groups.has(c))groups.set(c,[]);
    groups.get(c).push([x,u]);
  }
  const paths=[];
  for(const [c,intervals] of groups){
    intervals.sort((a,b)=>a[0]-b[0]);
    let [lo,hi]=intervals[0];
    const add=()=>paths.push([[lo,lo+c],[hi,hi+c]]);
    for(const [a,b] of intervals.slice(1)){
      if(a<=hi+1e-6)hi=Math.max(hi,b);else{add();lo=a;hi=b;}
    }add();
  }
  return paths;
}
function doubleWalls(grid,l,s){
  const xs=coordinates(l.cols,l.x,l.pitch,l.wallThickness),ys=coordinates(l.rows,l.y,l.pitch,l.wallThickness);
  const seg=[],hatch=[];
  const spacing=Math.max(s.hatchSpacing,s.nib*1.5)*Math.SQRT2;
  for(let j=0;j<grid.length;j++)for(let i=0;i<grid[j].length;i++){
    if(!grid[j][i])continue;
    const a=xs[i],b=xs[i+1],c=ys[j],d=ys[j+1];
    if(!grid[j-1]?.[i])seg.push([[a,c],[b,c]]);
    if(!grid[j+1]?.[i])seg.push([[a,d],[b,d]]);
    if(!grid[j][i-1])seg.push([[a,c],[a,d]]);
    if(!grid[j][i+1])seg.push([[b,c],[b,d]]);
    if(s.style==='hatched')for(let k=Math.ceil((c-b)/spacing);k<=(d-a)/spacing;k++){
      const off=k*spacing,lo=Math.max(a,c-off),hi=Math.min(b,d-off);
      if(hi-lo>1e-6)hatch.push([[lo,lo+off],[hi,hi+off]]);
    }
  }
  return {walls:mergeAxis(seg),hatch:mergeHatch(hatch)};
}
function routePath(maze,l,s){
  const p=solveMaze(maze).map(i=>[l.x+(i%l.cols+.5)*l.pitch,l.y+(Math.floor(i/l.cols)+.5)*l.pitch]);
  const half=s.style==='classic'?0:l.wallThickness/2;
  return [[l.x-half,p[0][1]],...p,[l.x+l.cols*l.pitch+half,p.at(-1)[1]]];
}
function measure(paths){
  let length=0,travel=0,prev=null;
  for(const p of paths){
    if(prev)travel+=Math.hypot(p[0][0]-prev[0],p[0][1]-prev[1]);
    for(let i=1;i<p.length;i++)length+=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);
    prev=p.at(-1);
  }return {length,travel};
}
export function buildPlot(settings={}){
  const s=normaliseSettings(settings),maze=generateMaze(s),layout=layoutMaze(s),grid=edgeGrid(maze);
  const {walls,hatch}=s.style==='classic'?{walls:classicWalls(grid,layout),hatch:[]}:doubleWalls(grid,layout,s);
  const ink=s.multiPen?'#224a63':'#202728',layers=[{id:'walls',colour:ink,paths:[...walls,...hatch]}];
  const route=routePath(maze,layout,s);
  if(s.route)layers.push({id:'route',colour:s.multiPen?'#b75b36':ink,paths:[route]});
  const metrics=layers.map(l=>measure(l.paths));
  return {settings:s,layout,maze,layers,route,stats:{
    paths:layers.reduce((n,l)=>n+l.paths.length,0),penDown:metrics.reduce((n,m)=>n+m.length,0),
    penUp:metrics.reduce((n,m)=>n+m.travel,0),routeCells:solveMaze(maze).length,
    minimumGap:s.style==='classic'?layout.pitch-s.nib:Math.min(layout.wallThickness-s.nib,layout.pitch-layout.wallThickness-s.nib)
  }};
}
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export const pathData=p=>p.map(([x,y],i)=>(i?'L':'M')+rnd(x)+' '+rnd(y)).join(' ');
export function exportSvg(plot,pass='all'){
  const {layout:l,settings:s}=plot,layers=plot.layers.filter(g=>pass==='all'||g.id===pass);
  const metadata=esc(JSON.stringify({app:'Maze Plot Studio',version:'0.1.0',settings:s,pass}));
  return '<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="'+l.width+'mm" height="'+l.height+'mm" viewBox="0 0 '+l.width+' '+l.height+'">\n<metadata>'+metadata+'</metadata>\n'+
     layers.map(g=>'<g id="'+g.id+'" inkscape:groupmode="layer" inkscape:label="'+g.id+'" fill="none" stroke="'+g.colour+'" stroke-width="'+s.nib+'" stroke-linecap="round" stroke-linejoin="round">\n'+g.paths.map(p=>'<path d="'+pathData(p)+'"/>').join('\n')+'\n</g>').join('\n')+'\n</svg>';
}
