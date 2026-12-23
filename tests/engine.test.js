import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateMaze, solveMaze, layoutMaze, buildPlot, exportSvg, defaults, normaliseSettings} from '../engine.js';
for (const algorithm of ['depth-first','prim']) {
  test(algorithm+' creates a connected tree with deterministic seed',()=>{
    const s={...defaults,algorithm,cols:15,rows:11,seed:'1234',braid:0};
    const maze=generateMaze(s);
    assert.deepEqual(maze,generateMaze(s));
    assert.notDeepEqual(maze,generateMaze({...s,seed:'1235'}));
    let edges=0;
    for(let i=0;i<maze.cells.length;i++){
      for(const j of maze.cells[i]){
        assert.ok(maze.cells[j].includes(i));
        assert.equal(Math.abs(i%s.cols-j%s.cols)+Math.abs(Math.floor(i/s.cols)-Math.floor(j/s.cols)),1);
        edges++;
      }
    }
    assert.equal(edges/2,s.cols*s.rows-1);
    assert.equal(maze.cells.length,s.cols*s.rows);
    assert.equal(solveMaze(maze,0,maze.cells.length-1).at(-1),maze.cells.length-1);
    for(let i=0;i<maze.cells.length;i++) assert.ok(solveMaze(maze,0,i).length);
  });
}
test('braiding adds edges, preserves connectivity and deterministic output',()=>{
  const src={...defaults,cols:8,rows:8,seed:'alpha',braid:100};
  const maze=generateMaze(src);
  assert.ok(maze.cells.reduce((sum,c)=>sum+c.length,0)/2>63);
  assert.ok(solveMaze(maze).length);
  assert.deepEqual(maze,generateMaze(src));
});
test('layout uses actual A6 dimensions and margin',()=>{
  const s=normaliseSettings({...defaults,paper:'A6',orientation:'landscape',margin:5});
  const l=layoutMaze(s);
  assert.deepEqual([l.width,l.height],[148,105]);
  assert.ok(l.x>=5 && l.y>=5 && l.x+l.cols*l.pitch<=143 && l.y+l.rows*l.pitch<=100);
});
for(const style of ['classic','architectural','hatched']){
  test(style+' exports bounded, finite vector geometry in mm',()=>{
    const p=buildPlot({...defaults,style,route:true,cols:12,rows:8});
    for(const layer of p.layers){
      for(const path of layer.paths){
        assert.ok(path.length>=2);
        for(const [x,y] of path){
          assert.ok(Number.isFinite(x)&&Number.isFinite(y));
          assert.ok(x>=0&&x<=p.layout.width&&y>=0&&y<=p.layout.height);
        }
      }
    }
    const svg=exportSvg(p);
    assert.match(svg,/width="148mm" height="105mm"/);
    assert.match(svg,/viewBox="0 0 148 105"/);
    assert.match(svg,/fill="none"/);
    assert.match(svg,/<metadata>/);
    assert.doesNotMatch(svg,/<image|<text|NaN|Infinity/);
    assert.ok(p.stats.penDown>0);
  });
}
test('separate passes and monochrome output',()=>{
  const p=buildPlot({...defaults,route:true,multiPen:true});
  assert.match(exportSvg(p,'route'),/route/);
  assert.doesNotMatch(exportSvg(p,'route'),/id="walls"/);
  assert.doesNotMatch(exportSvg(p,'walls'),/id="route"/);
  const mono=buildPlot({...defaults,route:true,multiPen:false});
  assert.ok(mono.layers.every(l=>l.colour==='#202728'));
});
test('rejects invalid settings and escapes metadata',()=>{
  const s=normaliseSettings({cols:-1,rows:1000,seed:'<script>&',margin:999,style:'bad'});
  assert.equal(s.cols,4); assert.equal(s.rows,45); assert.equal(s.style,'architectural');
  const svg=exportSvg(buildPlot(s));
  assert.doesNotMatch(svg,/<script>/);
  assert.match(svg,/&lt;script&gt;&amp;/);
});
test('wall geometry has no duplicate drawn segments',()=>{
  const p=buildPlot({...defaults,style:'architectural',route:false});
  const seen=new Set();
  for(const l of p.layers) for(const points of l.paths) for(let i=1;i<points.length;i++){
    const k=[points[i-1].join(','),points[i].join(',')].sort().join('|');
    assert.ok(!seen.has(k),k); seen.add(k);
  }
});
test('the solution travels only through open neighbouring cells',()=>{
  for(const algorithm of ['depth-first','prim']){
    const maze=generateMaze({...defaults,algorithm,braid:30});
    const route=solveMaze(maze);
    for(let i=1;i<route.length;i++)assert.ok(maze.cells[route[i-1]].includes(route[i]));
    assert.equal(new Set(route).size,route.length);
  }
});
test('dense hatched output stays inside printable margins',()=>{
  const p=buildPlot({...defaults,style:'hatched',cols:45,rows:45,nib:.9,margin:5});
  for(const layer of p.layers)for(const line of layer.paths)for(const [x,y] of line){
    assert.ok(x>=5 && y>=5 && x<=p.layout.width-5 && y<=p.layout.height-5);
  }
});
