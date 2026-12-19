import {Row,SafeError,delay,endpoint,failed,parse,payload,pct,reason,status,tooltip,activity,selectRows,accountNote} from './core'
declare function require(name:string):any
const v=require('vscode'), http=require('node:http'), crypto=require('node:crypto')
const titles=new Map([['codex','Codex'],['claude','Claude'],['antigravity','Antigravity'],['gemini-cli','Gemini CLI']])
const secret='quotaRail.management'
const time=(ms?:number)=>ms?new Date(ms).toLocaleString():'未知'

// Direct loopback HTTP. Never follow redirects or use a proxy.
function request(base:string,key:string,signal:AbortSignal,body?:object):Promise<any> {
  return new Promise((resolve,reject)=>{
    const req=http.request(base+(body?'api-call':'auth-files'),{
      method:body?'POST':'GET',signal,agent:false,
      headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'}
    },(res:any)=>{
      if(res.statusCode!==200) {
        res.destroy()
        return reject(new SafeError(res.statusCode===401?'管理接口 401 · 请核对内核管理密钥（勿用首页访问密钥）':'管理接口 HTTP '+res.statusCode))
      }
      let text=''
      res.setEncoding('utf8')
      res.on('error',reject)
      res.on('data',(s:string)=>{
        text+=s
        if(text.length>8_000_000) req.destroy(new SafeError('响应过大'))
      })
      res.on('end',()=>{
        try {resolve(JSON.parse(text))} catch {reject(new SafeError('管理接口格式异常'))}
      })
    })
    const timer=setTimeout(()=>req.destroy(new SafeError('请求超时')),12000)
    req.on('error',reject)
    req.on('close',()=>clearTimeout(timer))
    req.end(body?JSON.stringify(body):undefined)
  })
}

export function activate(ctx:any) {
  const win=v.window,cmd=v.commands
  const manifest=require('../package.json')
  const defaults=manifest.contributes.configuration.properties
  function config() {
    const raw=v.workspace.getConfiguration('quotaRail')
    return {
      get(key:string,fallback?:unknown) {
        const value=raw.get(key)
        const initial=defaults['quotaRail.'+key]?.default??fallback
        if(Array.isArray(initial)) return Array.isArray(value)?value:initial
        return typeof value===typeof initial?value:initial
      },
      update:(key:string,value:unknown,target:unknown)=>raw.update(key,value,target)
    }
  }
  let rows:Row[]=[], bars=new Map<string,any>(), message='正在刷新', checked=0
  let running=false,pending=false,disposed=false,failures=0
  let timer:ReturnType<typeof setTimeout>,controller=new AbortController()
  function detail(r:Row) {
    const name=[config().get('showNotes')?r.note:'','#'+r.id,config().get('privacy',true)?'':r.name].filter(Boolean).join(' ')
    const windows=r.data.map(w=>[w.group,w.label,pct(w.left),'重置 '+time(w.reset)].filter(Boolean).join(' '))
    return {label:r.provider+' '+name,description:(r.error?(r.at?'stale ':'')+r.error+'  ':'')+'最近成功 '+time(r.at),detail:windows.join(' ｜ ')}
  }
  function draw() {
    const previous=bars
    const nextBars=new Map<string,any>()
    const groups=new Map<string,Row[]>()
    for(const r of rows) {
      if(!groups.has(r.provider)) groups.set(r.provider,[])
      groups.get(r.provider)!.push(r)
    }
    if(!groups.size) groups.set('',[])
    for(const [p,list] of groups) {
      const bar=previous.get(p)??win.createStatusBarItem('quotaRail.'+(p||'setup'),v.StatusBarAlignment.Right,100-nextBars.size)
      bar.name='QuotaRail '+p
      list.sort((a,b)=>a.id.localeCompare(b.id))
      const {shown,mode}=selectRows(list,config().get('displayAccounts'),config().get('accountCount'))
      bar.text=p?status(titles.get(p)||p,shown,config().get('warning'),config().get('danger'),list):'QuotaRail '+message
      bar.tooltip=p?new v.MarkdownString(tooltip(titles.get(p)||p,list,checked,config().get('privacy',true),shown,mode,config().get('showNotes')))
        :'QuotaRail · '+message+'\n最近检查 '+time(checked)
      bar.command=message==='内核管理密钥未配置'?'quotaRail.setKey':'quotaRail.menu'
      nextBars.set(p,bar)
      bar.show()
    }
    bars=nextBars
    previous.forEach((b,p)=>{if(!bars.has(p)) b.dispose()})
  }
  async function refresh() {
    if(disposed) return
    if(running) {pending=true;return}
    running=true
    clearTimeout(timer)
    const signal=controller.signal,c=config()
    try {
      const key=await ctx.secrets.get(secret)
      if(signal.aborted) return
      if(!key) {rows=[]; message='内核管理密钥未配置';failures=0;return}
      const base=endpoint(c.get('baseUrl'))
      const {files}=await request(base,key,signal)
      if(!Array.isArray(files)) throw new SafeError('账号列表格式异常')
      const next:Row[]=[]
      const sampled=Date.now()
      const pins:string[]=c.get('pinnedAccounts')
      for(const f of files) {
        if(signal.aborted) return
        const raw=String(f?.provider||f?.type||'unknown').toLowerCase()
        const provider=/^[a-z0-9_-]{1,32}$/.test(raw)?raw:'unknown'
        const id=crypto.createHash('sha256').update(provider+':'+(f?.auth_index||f?.name||next.length)).digest('hex').slice(0,10)
        if(c.get('hiddenProviders').includes(provider)||c.get('hiddenAccounts').includes(id)||(pins.length&&!pins.includes(id))) continue
        const name=c.get('privacy')?'':String(f.email||f.name||'').replace(/[\x00-\x1f$]/g,'').slice(0,100)
        const prev=rows.find(r=>r.id===id)
        const row:Row={provider,id,name,note:accountNote(f.note),data:[],...activity(f,prev,sampled)}
        try {
          if(f.disabled) row.error='已禁用'
          else {
            const body=payload(provider,f)
            if(!body) row.error='不支持'
            else if(!f.auth_index) row.error='缺少 auth_index'
            else {
              row.data=parse(provider,await request(base,key,signal,body))
              row.at=Date.now()
            }
          }
          next.push(row)
        } catch(e) {next.push(failed({...row,data:prev?.data||[],at:prev?.at},e))}
      }
      if(signal.aborted) return
      rows=next
      message=rows.length?'':files.length?'账号均已过滤':'暂无账号'
      failures=rows.some(r=>r.error&&!['已禁用','不支持','缺少 auth_index','缺少项目 ID'].includes(r.error))?failures+1:0
    } catch(e) {
      if(signal.aborted) return
      message=reason(e)
      rows=rows.map(r=>failed(r,e))
      failures++
    } finally {
      running=false
      if(!disposed) {
        if(!signal.aborted) {checked=Date.now();draw()}
        if(pending) {pending=false;void refresh()}
        else timer=setTimeout(refresh,delay(c.get('refreshSeconds'),failures))
      }
    }
  }
  function reset() {
    controller.abort()
    controller=new AbortController()
    rows=[];message='正在刷新';checked=failures=0
    draw()
    void refresh()
  }
  const actions:Record<string,()=>unknown>={
    refresh,
    toggleNotes:()=>config().update('showNotes',!config().get('showNotes'),v.ConfigurationTarget.Global),
    chooseAccounts:async()=>{
      if(!rows.length) return win.showInformationMessage(message)
      const selected:string[]=config().get('displayAccounts')
      const items=rows.map(r=>({...detail(r),id:r.id,picked:selected.includes(r.id)}))
      const choice=await win.showQuickPick(items,{canPickMany:true,title:'固定显示账号 · 同一服务内优先于数量设置，取消全部勾选恢复自动'})
      if(choice) await config().update('displayAccounts',choice.map((x:any)=>x.id),v.ConfigurationTarget.Global)
    },
    count:async()=>{
      const value=await win.showInputBox({title:'每个服务自动显示的账号数',prompt:'默认 1，0 显示全部。已手动固定的服务按勾选结果显示。',value:String(config().get('accountCount')),
        validateInput:(s:string)=>/^\d+$/.test(s)&&Number.isSafeInteger(Number(s))?undefined:'请输入非负整数'})
      if(value!==undefined) await config().update('accountCount',Number(value),v.ConfigurationTarget.Global)
    },
    setKey:async()=>{
      const value=await win.showInputBox({title:'QuotaRail · 输入本机 ECPA 内核管理密钥',prompt:'请在 ECPA 搜索「内核管理密钥」并复制。首页的「访问密钥」仅用于模型调用。',password:true,ignoreFocusOut:true})
      if(value?.trim()) await ctx.secrets.store(secret,value.trim())
    },
    clearKey:async()=>{await ctx.secrets.delete(secret);reset()},
    details:()=>rows.length?win.showQuickPick(rows.map(detail),{title:'QuotaRail · 最近检查 '+time(checked),matchOnDetail:true}):win.showInformationMessage(message),
    menu:async()=>{
      const notes=config().get('showNotes')?'隐藏 ECPA 账号备注':'显示 ECPA 账号备注'
      const item=await win.showQuickPick(['立即刷新','全部账号明细',notes,'选择状态栏账号','设置显示账号数量','设置或更新内核管理密钥','打开设置','清除内核管理密钥'].map((label,i)=>({label,id:['refresh','details','toggleNotes','chooseAccounts','count','setKey','settings','clearKey'][i]})))
      if(item) return item.id==='settings'?cmd.executeCommand('workbench.action.openSettings','@ext:'+manifest.publisher+'.'+manifest.name):cmd.executeCommand('quotaRail.'+item.id)
    }
  }
  for(const [name,action] of Object.entries(actions))
    ctx.subscriptions.push(cmd.registerCommand('quotaRail.'+name,async()=>{
      try {return await action()} catch {win.showErrorMessage('QuotaRail 操作失败，请检查本机设置和密钥存储。')}
    }))
  ctx.subscriptions.push(ctx.secrets.onDidChange((e:any)=>{if(e.key===secret) reset()}),
    v.workspace.onDidChangeConfiguration((e:any)=>{
      if(!e.affectsConfiguration('quotaRail')) return
      if(['baseUrl','privacy','refreshSeconds','hiddenAccounts','hiddenProviders','pinnedAccounts'].some(k=>e.affectsConfiguration('quotaRail.'+k))) reset()
      else draw()
    }),
    {dispose(){disposed=true;controller.abort();clearTimeout(timer);bars.forEach(b=>b.dispose())}})
  reset()
}
