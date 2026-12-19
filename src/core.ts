export type Bucket = {label:string, left:number, reset?:number, group:string}
export type Row = {id:string, provider:string, name:string, data:Bucket[], at?:number, error?:string,
  total?:number, observed?:number, bucket?:number, disabled?:boolean,note?:string}

export function accountNote(value:unknown) {
  return typeof value==='string'?Array.from(value.replace(/[\x00-\x1f\x7f$\u202a-\u202e\u2066-\u2069]/g,' ').trim()).slice(0,80).join(''):''
}
function available(rows:Row[]) {
  return rows.filter(r=>!r.error&&r.data.length&&r.data.every(w=>w.left>0)).length+'/'+rows.length
}

export function activity(file:any,prev:Row|undefined,now:number) {
  const recent=file.recent_requests??file.recentRequests
  const buckets=Array.isArray(recent)?recent:[]
  let bucket=-Infinity
  buckets.forEach((b,i)=>{
    if(Number(b?.success)>0||Number(b?.failed)>0) bucket=i-buckets.length
  })
  const total=Number(file.success)+Number(file.failed)
  const observed=Number.isFinite(total)&&prev?.total!==undefined
    ?total>prev.total?now:total===prev.total?prev.observed:undefined
    :undefined
  return {bucket,total:Number.isFinite(total)?total:undefined,observed,disabled:!!file.disabled}
}

export function selectRows(rows:Row[],pins:string[]=[],limit=1) {
  if(!Array.isArray(pins)) pins=[]
  if(!Number.isSafeInteger(limit)||limit<0) limit=1
  const rank=(a:Row,b:Row)=>Number(!!a.disabled)-Number(!!b.disabled)||
    (b.bucket??-Infinity)-(a.bucket??-Infinity)||(b.observed||0)-(a.observed||0)
  const fixed=rows.filter(r=>pins.includes(r.id))
  const ordered=[...rows].sort((a,b)=>rank(a,b)||a.id.localeCompare(b.id))
  const shown=fixed.length?fixed:ordered.slice(0,limit||rows.length)
  const ambiguous=ordered.length>1&&!rank(ordered[0],ordered[1])
  const mode=fixed.length?'手动固定':shown.length===rows.length?'全部账号':
    ambiguous?'最近调用顺序未知，按编号打破平局':'按近期调用估算'
  return {shown,mode}
}
export class SafeError extends Error {}
export function reason(e:unknown) {
  return e instanceof SafeError ? e.message : '连接或响应异常'
}
export function endpoint(value:string) {
  const match = /^http:\/\/(?:127\.0\.0\.1|localhost)(:\d{1,5})?\/?$/.exec(value)
  if (!match) throw new SafeError('仅允许本机 HTTP 地址')
  return 'http://127.0.0.1'+(match[1]||'')+'/v0/management/'
}
export function payload(p:string, f:any) {
  const header:Record<string,string> = {Authorization:'Bearer $TOKEN$', Accept:'application/json'}
  const base = {auth_index:f.auth_index, method:'GET', header}
  if (p==='codex') {
    const id = f.id_token?.chatgpt_account_id ?? f.chatgpt_account_id
    if (typeof id==='string' && /^[\w-]+$/.test(id)) header['ChatGPT-Account-Id']=id
    header['User-Agent']='codex-tui/0.149.1'
    return {...base,url:'https://chatgpt.com/backend-api/wham/usage'}
  }
  if (p==='claude') {
    header['anthropic-beta']='oauth-2025-04-20'
    return {...base,url:'https://api.anthropic.com/api/oauth/usage'}
  }
  if (p==='antigravity') {
    const project=[f,f.metadata,f.attributes,f.installed,f.web]
      .map(r=>r?.project_id||r?.projectId||r?.gemini_virtual_project)
      .find(x=>typeof x==='string' && /^[\w.-]+$/.test(x))
    if (!project) throw new SafeError('缺少项目 ID')
    header['User-Agent']='antigravity/hub/2.23.0 darwin/arm64'
    header['Content-Type']='application/json'
    return {...base,method:'POST',url:'https://daily-cloudcode-pa.googleapis.com/v1internal:retrieveUserQuotaSummary',data:JSON.stringify({project})}
  }
  return undefined
}
export function parse(p:string, response:any):Bucket[] {
  const status=response?.status_code
  if (!Number.isInteger(status)) throw new SafeError('代理响应格式异常')
  if (status<200||status>=300) throw new SafeError('上游 HTTP '+status)
  const b=typeof response.body==='string'?JSON.parse(response.body):response.body
  const out:Bucket[]=[]
  function add(label:string,left:number,time:unknown,group='') {
    if (!Number.isFinite(left)||left<0||left>100) return
    const ms=typeof time==='number'?time*1000:typeof time==='string'?Date.parse(time):NaN
    out.push({label,left:+left.toFixed(6),reset:ms>0&&ms<8.64e15?ms:undefined,group})
  }
  if (p==='codex') {
    for(const w of [b?.rate_limit?.primary_window,b?.rate_limit?.secondary_window]) {
      const s=w?.limit_window_seconds
      if(typeof w?.used_percent==='number' && Number.isInteger(s)&&s>0)
        add(s===604800?'7d':s%3600===0?s/3600+'h':s+'s',100-w.used_percent,w.reset_at)
    }
  } else if(p==='claude') {
    for(const [key,label] of [['five_hour','5h'],['seven_day','7d']]) {
      const w=b?.[key]
      if(typeof w?.utilization==='number') add(label,100-w.utilization,w.resets_at)
    }
  } else if(p==='antigravity') {
    for(const [i,g] of (b?.groups||[]).entries()) {
      for(const w of g.buckets||[]) {
        const title=[w.displayName,w.display_name,w.window].join(' ')
        const label=/weekly|7d/i.test(title)?'7d':/five hour|5h|five_hour/i.test(title)?'5h':''
        const fraction=w.remainingFraction??w.remaining_fraction
        const group=String(g.displayName??g.display_name??'').replace(/[^a-z0-9 &-]/gi,'').slice(0,48)
        if(label&&typeof fraction==='number') add(label,fraction*100,w.resetTime??w.reset_time,group||'组'+(i+1))
      }
    }
  }
  if(!out.length) throw new SafeError('未知额度格式')
  return out
}
export function failed(r:Row,e:unknown):Row {return {...r,error:reason(e)}}
export function pct(n:number) {
  return n>0&&n<1?'<1%':Math.floor(n)+'%'
}
function badge(i:number) {
  return i<20?String.fromCodePoint(0x2460+i):'#'+(i+1)
}
export function status(name:string,rows:Row[],warn:number,danger:number,pool=rows):string {
  if(pool.length>1&&pool.some(r=>r.data.length)) {
    const entries=rows.map(r=>badge(pool.indexOf(r))+' '+status('',[r],warn,danger).trim())
    return name+'  '+entries.join('  │  ')+'  ·  可用 '+available(pool)
  }
  const all=rows.flatMap(r=>r.data)
  const labels=[...new Set(['5h','7d',...all.map(w=>w.label)])]
  const low=Math.min(...all.map(w=>w.left))
  const signal=low<danger?'$(error) ':low<warn?'$(warning) ':''
  const flag=rows.some(r=>r.error&&r.at)?' stale':rows.some(r=>r.error)?' !':''
  if(!all.length) return name+' '+(rows.every(r=>r.error==='不支持')?'不支持':'未知 !')
  return signal+(name?name+'  ':'')+labels.map(l=>{
    const values=all.filter(w=>w.label===l).map(w=>w.left)
    return l+' '+(values.length?pct(Math.min(...values)):'?')
  }).join(' · ')+flag
}

function stamp(ms?:number,reference?:number) {
  if(!ms) return '—'
  const d=new Date(ms)
  const pad=(n:number)=>String(n).padStart(2,'0')
  const date=reference && new Date(reference).toDateString()===d.toDateString()
    ? '' : pad(d.getMonth()+1)+'/'+pad(d.getDate())+' '
  return date+pad(d.getHours())+':'+pad(d.getMinutes())
}

export function tooltip(title:string,rows:Row[],checked:number,privacy:boolean,shown=rows,mode='全部账号',showNotes=false) {
  const labels=[...new Set(['5h','7d',...rows.flatMap(r=>r.data.map(w=>w.label))])]
  const lines=['**'+title+'**　'+(rows.some(r=>r.data.length)?'可用账号 '+available(rows):rows.length+' 个账号')+'　·　重置时间（本地）','',
    '| 账号 | '+labels.map(l=>l+' 剩余 | 重置时间').join(' | ')+' | 更新 |',
    '|:---|'+labels.map(()=>'---:|:---:|').join('')+':---:|']
  const notes:string[]=[]
  const clean=(s:string)=>s.replace(/[^\p{L}\p{N} .@+-]/gu,' ')
  for(const [i,r] of rows.entries()) {
    const alias=showNotes?Array.from(r.note||'').slice(0,12).join('').replace(/[\\`*_{}[\]()<>|!~&]/g,'\\$&'):''
    const id=badge(i)+(alias?' '+alias:'')
    if(!privacy&&r.name) notes.push(id+'　'+clean(r.name))
    if(r.error) notes.push(id+'　'+(r.at?'stale · ':'')+clean(r.error))
    const groups=new Set(r.data.map(w=>w.group))
    if(!groups.size) groups.add('')
    for(const group of groups) {
      const cells=labels.flatMap(l=>{
        const w=r.data.find(w=>w.group===group&&w.label===l)
        if(!w) return ['—','—']
        return ['**'+pct(w.left)+'**',stamp(w.reset).replace(' ','\u00a0')]
      })
      lines.push('| '+(shown.includes(r)?'**'+id+'**':id)+(r.error?' ⚠':'')+' '+clean(group)+' | '+cells.join(' | ')+' | '+stamp(r.at,checked)+' |')
    }
  }
  return [...lines,'',...notes.map(n=>n+'  '),'','最近检查 '+stamp(checked)+(shown.length<rows.length?'　·　'+mode:'')].join('\n')
}
export function delay(seconds:number,failures:number) {
  return Math.min(3600,Math.max(60,seconds)*2**Math.min(failures,6))*1000
}
