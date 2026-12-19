const assert=require('node:assert/strict')
const {status,failed,parse,payload,endpoint,delay,reason,tooltip}=require('./dist/core')
const fixture=body=>({status_code:200,body:JSON.stringify(body)})
const codex=parse('codex',fixture({rate_limit:{
  primary_window:{used_percent:100,limit_window_seconds:18000,reset_at:1800000000},
  secondary_window:{used_percent:38,limit_window_seconds:604800}
}}))
assert.deepEqual(codex.map(x=>x.left),[0,62])
assert.equal(codex[0].reset,1800000000000)
assert.equal(parse('codex',fixture({rate_limit:{primary_window:{used_percent:2,limit_window_seconds:604800}}}))[0].label,'7d')
const claude=parse('claude',fixture({five_hour:{utilization:1},seven_day:{utilization:9,resets_at:'2030-01-01T00:00:00Z'}}))
assert.deepEqual(claude.map(w=>w.left),[99,91])
assert.equal(claude[1].reset,Date.UTC(2030,0))
assert.equal(parse('antigravity',fixture({groups:[{buckets:[{displayName:'Weekly Limit Remaining',remainingFraction:0.4}]}]}))[0].left,40)
assert.throws(()=>parse('claude',fixture({five_hour:{utilization:null}})))
assert.throws(()=>parse('codex',{status_code:429}),/429/)
const bar=(...rows)=>status('Codex',rows,20,10)
const a={data:codex,at:5}, b={data:claude,at:6}
const accounts=[{...a,id:'abcd123456',name:'private@example.com'},{...b,id:'efab123456',name:'[link](command:test)'}]
const tip=tooltip('Codex',accounts,8,true)
const noted=[{...accounts[0],note:'工作号'},accounts[1]]
assert.doesNotMatch(tooltip('Codex',noted,8,true),/工作号|abcd|efab|人数/)
const visibleNotes=tooltip('Codex',noted,8,true,noted,'全部账号',true)
assert.match(visibleNotes,/① 工作号/)
assert.match(visibleNotes,/可用账号 1\/2/)
assert.doesNotMatch(visibleNotes,/private|command|abcd|efab/)
assert.equal(require('./dist/core').accountNote('  工作号\n'),'工作号')
assert.doesNotMatch(tip,/private|command/)
assert.match(tip,/0%.*62%/)
assert.match(tip,/99%.*91%/)
const reset=new Date(2030,0,2,4,16).getTime()
const sample=[80,100,0].map((left,i)=>({id:String(i),at:reset,data:[
  {group:'',label:'5h',left,reset},
  ...(i===2?[]:[{group:'',label:'7d',left:i?30:43,reset}])
]}))
const table=tooltip('Codex',sample,reset,true).split('\n').filter(line=>line.startsWith('|'))
const cells=line=>line.split('|').slice(1,-1).map(s=>s.trim())
assert.deepEqual(cells(table[1]),[':---','---:',':---:','---:',':---:',':---:'])
for(const line of table) assert.equal(cells(line).length,6)
assert.deepEqual(cells(table[2]).slice(1),['**80%**','01/02\u00a004:16','**43%**','01/02\u00a004:16','04:16'])
assert.equal(cells(table[3])[2],cells(table[2])[2])
assert.deepEqual(cells(table[4]).slice(3),['—','—','04:16'])
assert.doesNotMatch(tooltip('Codex',accounts,8,false),/command:/)
assert.equal(bar(a,b),'Codex  ① $(error) 5h 0% · 7d 62%  │  ② 5h 99% · 7d 91%  ·  可用 1/2')
const {activity,selectRows}=require('./dist/core')
const stats=(success,prev)=>activity({success,failed:0,recent_requests:[{success}]},prev,50)
const x={...accounts[0],...stats(2)}, y={...accounts[1],...stats(1)}
assert.match(selectRows([x,y],[],1).mode,/未知/)
const z={...y,...stats(2,y)}
assert.deepEqual(selectRows([x,z],undefined,undefined).shown,[z])
assert.deepEqual(selectRows([x,z],null,null).shown,[z])
assert.deepEqual(selectRows([x,z],[],1).shown,[z])
assert.deepEqual(selectRows([x,z],[x.id],1).shown,[x])
assert.equal(selectRows([x,z],[x.id,z.id],1).shown.length,2)
assert.equal(selectRows([x,z],[],0).shown.length,2)
assert.equal(status('Codex',[z],20,10,[x,z]),'Codex  ② 5h 99% · 7d 91%  ·  可用 1/2')
assert.equal(selectRows([x,{...z,disabled:true}],[],1).shown[0],x)
assert.equal(selectRows([{...x,bucket:-2},y],[],1).shown[0],y)
assert.match(bar({data:[{label:'5h',left:10}]}),/warning/)
assert.doesNotMatch(bar({data:[{label:'5h',left:20}]}),/warning/)
const stale=failed(b,new Error('Authorization: Bearer sentinel cookie'))
assert.equal(stale.data,b.data)
assert.equal(stale.at,6)
assert.match(bar(stale),/stale/)
assert.doesNotMatch(JSON.stringify(stale),/Authorization|sentinel|cookie/)
assert.equal(delay(300,2),1200000)
assert.equal(delay(300,9),3600000)
assert.throws(()=>endpoint('http://127.0.0.1@remote'))
assert.equal(payload('unknown',{}),undefined)
assert.equal(payload('codex',{auth_index:'example'}).header.Authorization,'Bearer $TOKEN$')
assert.throws(()=>payload('antigravity',{}))
// Simulate an upgrade where VS Code hasn't registered the setting defaults.
async function renderWithoutSettings() {
  const {EventEmitter}=require('node:events')
  const visible=new Set(), commands={}
  const vscode={
    StatusBarAlignment:{Right:1},MarkdownString:class {constructor(value){this.value=value}},
    workspace:{getConfiguration:()=>({get:()=>undefined}),onDidChangeConfiguration(){}},
    window:{createStatusBarItem:()=>({show(){visible.add(this)},dispose(){visible.delete(this)}})},
    commands:{registerCommand(id,handler){commands[id]=handler}}
  }
  const http={request(url,opts,callback){
    const req=new EventEmitter()
    req.end=()=>{
      const res=Object.assign(new EventEmitter(),{statusCode:200,setEncoding(){}})
      callback(res)
      const files=['alpha','beta'].map(auth_index=>({auth_index,provider:'codex'}))
      const data=url.endsWith('auth-files')?{files}:fixture({rate_limit:{primary_window:{used_percent:10,limit_window_seconds:18000}}})
      res.emit('data',JSON.stringify(data))
      res.emit('end')
      req.emit('close')
    }
    return req
  }}
  const ctx={subscriptions:[],secrets:{get:async()=>true,onDidChange(){}}}
  const local=require('node:module').createRequire(require.resolve('./dist/extension'))
  const extension={}
  require('node:vm').runInNewContext(require('node:fs').readFileSync('./dist/extension.js','utf8'),{
    exports:extension,require:id=>id==='vscode'?vscode:id==='node:http'?http:local(id),
    setTimeout,clearTimeout,AbortController
  })
  try {
    extension.activate(ctx)
    await new Promise(resolve=>setImmediate(resolve))
    assert.equal(visible.size,1)
    const [item]=visible
    assert.match(item.text,/Codex.*90%.*2\/2/)
    assert.match(item.tooltip.value,/账号/)
    await commands['quotaRail.refresh']()
    assert.ok(visible.has(item))
  } finally {ctx.subscriptions.forEach(d=>d?.dispose())}
}
renderWithoutSettings().then(()=>console.log('QuotaRail offline tests passed'))
