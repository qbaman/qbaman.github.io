const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
test('QR grid has correct sizes, finder patterns and capacity',()=>{const {encode}=require('../tools/qr.js');for(const [text,size] of [['hello',21],['a'.repeat(20),25],['a'.repeat(106),37],['你好',21]]){const m=encode(text);assert.equal(m.length,size);assert.ok(m.every(r=>r.length===size&&r.every(v=>typeof v==='boolean')));assert.equal(m[0][0],true);assert.equal(m[1][1],false);assert.equal(m[3][3],true)}assert.throws(()=>encode('a'.repeat(107)))});
test('profiles, weekly UTC boundary, scores and achievements',()=>{let saved=new Map();let ctx={localStorage:{getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v)}};vm.createContext(ctx);vm.runInContext(fs.readFileSync('arcade/stats.js','utf8'),ctx);let S=ctx.ArcadeStats;assert.equal(S.weekStart(new Date('2026-12-27T23:59:59Z')),'2026-12-21');assert.equal(S.weekStart(new Date('2026-12-28T00:00:00Z')),'2026-12-28');S.create('one');S.record('reaction',300);S.record('reaction',200);assert.equal(S.personal('reaction'),200);S.create('two');assert.equal(S.personal('reaction'),null);S.record('sum',42);assert.equal(S.ranks('sum')[0].score,42);assert.equal(S.achievements()[0].done,true);assert.equal(S.create('__proto__'),true);assert.equal(S.active().name,'__proto__')});

test('page policies match the inline scripts',()=>require('./page-policy.cjs')());

const loadWorker=async()=> (await import('data:text/javascript;base64,'+
  fs.readFileSync('worker/src/index.js').toString('base64'))).default;
const origin='https://qbaman.xyz';
const request=(path,init={})=>new Request('https://scores.test'+path,init);

test('allowed archive reads preserve ranking and explicitly mark unverified results',async()=>{
  const worker=await loadWorker();
  const env={SCORES:{get:async()=>[300,200].map(score=>({score,date:'2026-01-01'}))}};
  const read=path=>worker.fetch(request(path,{headers:{origin}}),env);
  const result=await read('/scores?game=reaction&period=week');
  assert.equal(result.status,200);
  assert.equal(result.headers.get('X-Score-Verification'),'unverified');
  assert.equal((await result.json())[0].score,200);
  assert.equal((await read('/scores?game=invalid')).status,400);
  assert.equal((await (await read('/capabilities')).json()).submissions,false);
  assert.equal((await worker.fetch(request('/scores?game=snake',{headers:{origin:'https://other.test'}}),env)).status,403);
});

test('zero write allowance includes malformed, concurrent and missing-IP submissions',async()=>{
  const worker=await loadWorker();
  const env={get SCORES(){throw Error('unexpected storage access')}};
  const valid=JSON.stringify({name:'sample',score:12,game:'snake'});
  for(const headers of [{},{origin},{origin,'CF-Connecting-IP':'192.0.2.1'},{origin:'https://other.test'}]){
    const batch=Array.from({length:20},(_,i)=>request('/scores',{method:'POST',headers,body:[valid,'{','null','x'.repeat(2048)][i%4]}));
    const results=await Promise.all(batch.map(r=>worker.fetch(r,env)));
    for(const r of results)assert.equal(r.status,headers.origin==='https://other.test'?403:405);
    for(const method of ['DELETE','PATCH','PUT'])assert.ok([403,405].includes((await worker.fetch(request('/scores',{method,headers}),env)).status));
  }
  for(const method of ['GET','POST']){
    const r=await worker.fetch(request('/scores',{method:'OPTIONS',headers:{origin,'Access-Control-Request-Method':method}}),env);
    assert.equal(r.status,method==='GET'?204:403);
    assert.doesNotMatch(r.headers.get('Access-Control-Allow-Methods')||'',/POST/);
  }
});

test('game offers record only a local run without network access',()=>{
  const runs=[];
  const context={window:{ArcadeStats:{record:(...args)=>runs.push(args)}},CustomEvent:class{},
    document:{dispatchEvent(){},getElementById(){return null},querySelectorAll(){return []}}};
  vm.runInNewContext(fs.readFileSync('leaderboard.js','utf8'),context);
  context.window.QbamanLeaderboard.offer('snake',12);
  assert.deepEqual(runs,[['snake',12]]);
});
