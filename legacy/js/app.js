{
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const RESERVED=['admin','infopad','support','root'];
const users={demo:{p:'demo1234',ph:'9876543210'}};
try{Object.assign(users,JSON.parse(localStorage.getItem('infopad-users')||'{}'))}catch(e){}
const save=()=>{try{localStorage.setItem('infopad-users',JSON.stringify(users))}catch(e){}};
const fails={},locks={};
let mode='login',banner=null,user=null,lockTimer=null;
const eye=id=>`<button type="button" class="eye" data-for="${id}" aria-label="Show password" aria-pressed="false">Show</button>`;
const err=id=>`<p class="ferr" id="${id}-e" aria-live="polite"></p>`;
function card(dir){
const b=banner?`<div class="msg ${banner[0]}" role="${banner[0]==='err'?'alert':'status'}">${esc(banner[1])}</div>`:'';
const c=$('#login');
c.innerHTML=mode==='login'?`
<h2>Log in to InfoPad</h2><p class="sub">Welcome back. Your notes are waiting.</p>${b}
<form id="f" novalidate>
<div class="field"><label for="u">Username</label><input id="u" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" aria-describedby="u-e">${err('u')}</div>
<div class="field"><label for="p">Password</label><div class="pw"><input id="p" name="password" type="password" autocomplete="current-password" aria-describedby="p-e caps">${eye('p')}</div>
<p class="caps" id="caps" hidden>Caps Lock is on</p>${err('p')}
<div class="under"><a href="#login" id="forgot">Forgot password?</a></div></div>
<label class="remember"><input type="checkbox" id="rem">Keep me logged in on this device</label>
<button class="btn full" type="submit" id="go"><span>Log in</span></button>
</form>
<p class="demo">Demo account filled in. Just click Log in.</p>
<div class="or">New to InfoPad?</div>
<a class="btn ghost full" href="#signup">Create an account</a>`:`
<h2>Create your account</h2><p class="sub">It takes less than a minute.</p>${b}
<form id="f" novalidate>
<div class="field"><label for="u">Username</label><input id="u" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" aria-describedby="u-e u-ok"><p class="fok" id="u-ok" aria-live="polite"></p>${err('u')}</div>
<div class="field"><label for="ph">Mobile number</label><div class="pw pre"><span>+91</span><input id="ph" type="tel" inputmode="numeric" autocomplete="tel-national" maxlength="11" placeholder="98765 43210" aria-describedby="ph-e"></div>${err('ph')}</div>
<div class="field"><label for="p">Password</label><div class="pw"><input id="p" type="password" autocomplete="new-password" aria-describedby="rules caps p-e">${eye('p')}</div>
<p class="caps" id="caps" hidden>Caps Lock is on</p>
<ul class="rules" id="rules"><li data-r="len">8 or more characters</li><li data-r="num">At least one number</li><li data-r="let">At least one letter</li></ul>${err('p')}</div>
<div class="field"><label for="p2">Confirm password</label><div class="pw"><input id="p2" type="password" autocomplete="new-password" aria-describedby="p2-e">${eye('p2')}</div>${err('p2')}</div>
<button class="btn full" type="submit" id="go"><span>Create account</span></button>
</form>
<div class="or">Already have an account?</div>
<a class="btn ghost full" href="#login">Log in</a>`;
c.classList.remove('in-l','in-r');void c.offsetWidth;if(dir)c.classList.add(dir);
banner=null;
}
const setErr=(id,t)=>{const e=$('#'+id+'-e'),i=$('#'+id);if(e)e.textContent=t||'';if(i){(i.closest('.pw')||i).classList.toggle('bad',!!t);i.setAttribute('aria-invalid',t?'true':'false')}};
function busy(on,label){const g=$('#go');if(!g)return;g.disabled=on;g.innerHTML=on?`<i class="spin" aria-hidden="true"></i><span>${label}</span>`:`<span>${label}</span>`}
function rules(){const p=$('#p').value,r={len:p.length>=8,num:/\d/.test(p),let:/[a-z]/i.test(p)};document.querySelectorAll('#rules li').forEach(li=>li.classList.toggle('met',r[li.dataset.r]));return r.len&&r.num&&r.let}
function unameCheck(){
const u=$('#u').value.trim().toLowerCase(),ok=$('#u-ok');
if(!u){ok.textContent='';setErr('u','');return false}
if(!/^[a-z0-9_.]{3,20}$/.test(u)){ok.textContent='';setErr('u','Use 3 to 20 letters, numbers, dots or underscores.');return false}
if(users[u]||RESERVED.includes(u)){ok.textContent='';setErr('u','That username is taken. Try another.');return false}
setErr('u','');ok.textContent='Username is available';return true}
function lockLeft(u){return Math.max(0,Math.ceil(((locks[u]||0)-Date.now())/1000))}
function showLock(u){
clearInterval(lockTimer);
const tick=()=>{const s=lockLeft(u);const g=$('#go');if(!g)return clearInterval(lockTimer);
if(!s){clearInterval(lockTimer);setErr('p','');busy(false,'Log in');return}
g.disabled=true;g.innerHTML=`<span>Try again in ${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}</span>`;
setErr('p','Too many wrong passwords. For your safety, this account is paused for a few minutes.')};
tick();lockTimer=setInterval(tick,1000)}
document.addEventListener('input',e=>{
const t=e.target;if(!t.closest('#f'))return;
if(t.id==='ph'){let d=t.value.replace(/\D/g,'').slice(0,10);t.value=d.length>5?d.slice(0,5)+' '+d.slice(5):d;setErr('ph','')}
if(mode==='signup'){if(t.id==='u')unameCheck();if(t.id==='p'){rules();setErr('p','')}if(t.id==='p2'||t.id==='p'){const p2=$('#p2');if(p2.value)setErr('p2',p2.value===$('#p').value?'':'Passwords do not match yet.')}}
else if(t.id==='u'||t.id==='p')setErr(t.id,'');
});
const caps=e=>{if(!e.getModifierState||!e.target.matches('#f input[type=password],#f .pw input'))return;const c=$('#caps');if(c)c.hidden=!e.getModifierState('CapsLock')};
document.addEventListener('keydown',caps);document.addEventListener('keyup',caps);
document.addEventListener('click',e=>{
const b=e.target.closest('.eye');
if(b){const i=$('#'+b.dataset.for),show=i.type==='password';i.type=show?'text':'password';b.textContent=show?'Hide':'Show';b.setAttribute('aria-pressed',String(show));b.setAttribute('aria-label',show?'Hide password':'Show password');i.focus();return}
if(e.target.id==='forgot'){e.preventDefault();const old=$('#login .msg');if(old)old.remove();$('#f').insertAdjacentHTML('beforebegin','<div class="msg ok" role="status">Password reset will come in a later version. For now, contact support.</div>')}
});
document.addEventListener('submit',e=>{
e.preventDefault();
const u=$('#u').value.trim().toLowerCase(),p=$('#p').value;
if(mode==='login'){
let bad=false;
if(!u){setErr('u','Enter your username.');bad=true}
if(!p){setErr('p','Enter your password.');bad=true}
if(bad)return $(u?'#p':'#u').focus();
if(lockLeft(u))return showLock(u);
busy(true,'Logging in');
setTimeout(()=>{
if(!users[u]){busy(false,'Log in');setErr('u','We could not find that username. Check it, or create an account.');return $('#u').focus()}
if(users[u].p!==p){
fails[u]=(fails[u]||0)+1;busy(false,'Log in');
if(fails[u]>=5){fails[u]=0;locks[u]=Date.now()+5*60*1000;return showLock(u)}
const left=5-fails[u];setErr('p',`That password is not right. ${left} ${left===1?'try':'tries'} left before a short pause.`);$('#p').select();return}
fails[u]=0;openApp(u)},700);
}else{
const ph=$('#ph').value.replace(/\D/g,''),p2=$('#p2').value;let first=null;
const fail=(id,t)=>{setErr(id,t);first=first||id};
if(!u)fail('u','Choose a username.');else if(!unameCheck())first=first||'u';
if(ph.length!==10)fail('ph','Enter your 10-digit mobile number.');
if(!rules())fail('p','Your password does not meet the rules above yet.');
if(!p2)fail('p2','Type your password again.');else if(p2!==p)fail('p2','Passwords do not match.');
if(first)return $('#'+first).focus();
busy(true,'Creating account');
setTimeout(()=>{users[u]={p,ph};save();banner=['ok','Account created. Log in with your new username and password.'];pending=u;location.hash='login'},700);
}
});
let pending=null;
const PAL=[['#0a66e8','#dbe7ff'],['#f5a623','#fff3b0'],['#a259e6','#ece3ff'],['#34a853','#d6f3e2'],['#e8467c','#ffe0ea'],['#00a3a3','#d4f4f4'],['#ff7a1a','#ffe4cc']];
const SEP=' / ';
const store={};
try{Object.assign(store,JSON.parse(localStorage.getItem('infopad-data')||'{}'))}catch(e){}
const persist=()=>{try{localStorage.setItem('infopad-data',JSON.stringify(store))}catch(e){}};
const todo=a=>'<ul class="todo">'+a.map(x=>`<li${x[1]?' class="done"':''}>${x[0]}</li>`).join('')+'</ul>';
function data(u){
if(!store[u])store[u]=u==='demo'?{cats:[['Work',0,17],['Personal',1,10],['Ideas',2,8],['Shopping',3,4],['Finance',4,4]],notes:[
{c:'Work',t:'Sprint goals',b:'Finish login flow, fix search bug, demo on Friday.'},{c:'Personal',t:'Weekend plan',b:'Clean the room, visit grandparents, movie night.'},
{c:'Ideas',t:'InfoPad features',b:'Categories, reminders, checklists, colour tags.'},{c:'Shopping',t:'Groceries',b:'Milk, rice, dal, vegetables, tea.'}]}:{cats:[],notes:[]};
const d=store[u];
if(u==='demo'&&!d.v2){d.v2=1;const pc=(d.cats.find(c=>c[0]==='Personal')||[0,1])[1];
['Personal / Marriage','Personal / Marriage / Haldi','Personal / Marriage / Engagement','Personal / Marriage / Sangeet'].forEach(p=>{if(!d.cats.some(c=>c[0]===p))d.cats.push([p,pc,0])});
d.notes.push({c:'Personal / Marriage',t:'Guest list',b:'Draft guest list, about 250 people. Confirm with both families.'},
{c:'Personal / Marriage / Haldi',t:'Haldi checklist',b:'Book marigold decor. Order haldi paste. Yellow outfits for family.',html:todo([['Book marigold decor',1],['Order haldi paste',0],['Yellow outfits for family',0]])},
{c:'Personal / Marriage / Haldi',t:'Music',b:'Dhol player confirmed for 10 AM.'},
{c:'Personal / Marriage / Engagement',t:'Ring ceremony',b:'Ring sizing. Venue booked. Photographer.',html:todo([['Ring sizing',1],['Venue booked',1],['Photographer',0]])},
{c:'Personal / Marriage / Sangeet',t:'Dance practice',b:'Practice every Sunday at 6 PM. Three group songs, two couple songs.'});persist()}
return d}
const D=()=>data(user);
const segs=p=>p.split(SEP);
const last_=p=>segs(p).slice(-1)[0];
const parentOf=p=>segs(p).slice(0,-1).join(SEP);
const depth=p=>segs(p).length;
const show=p=>segs(p).join(' › ');
const catOf=n=>D().cats.find(c=>c[0]===n);
const topOf=p=>catOf(segs(p)[0]);
const colOf=n=>{const c=topOf(n)||catOf(n);return PAL[(c?c[1]:0)%PAL.length]};
const tintOf=p=>{const s=colOf(p)[1],d=depth(p);return `color-mix(in srgb, ${s} ${d===1?62:d===2?48:36}%, transparent)`};
const kids=p=>D().cats.filter(c=>parentOf(c[0])===p).map(c=>c[0]);
const inTree=(n,p)=>n.c===p||n.c.startsWith(p+SEP);
const count=p=>D().cats.filter(c=>c[0]===p||c[0].startsWith(p+SEP)).reduce((a,c)=>a+(c[2]||0),0)+D().notes.filter(n=>inTree(n,p)).length;
const slug=p=>'board-'+p.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const fromSlug=s=>(D().cats.find(c=>slug(c[0])===s)||[])[0];
const crumbs=(p,link)=>segs(p).map((s,i)=>{const q=segs(p).slice(0,i+1).join(SEP);return link?`<a href="#${slug(q)}">${esc(s)}</a>`:esc(s)}).join('<span class="crs" aria-hidden="true">›</span>');
function todos(n){if(!n.html)return[0,0];const doc=new DOMParser().parseFromString(n.html,'text/html');return[doc.querySelectorAll('ul.todo>li.done').length,doc.querySelectorAll('ul.todo>li').length]}
const rems=[['Today, 6 PM','Team call follow-up','Work'],['Tomorrow','Pay electricity bill','Finance'],['Wed','Mom’s birthday gift','Personal'],['Fri','Review app idea list','Ideas']];
const checks=[['Buy groceries',true],['Send invoice to client',false],['Book train tickets',false],['Pay electricity bill',true],['Call the bank',false]];
const card_=n=>{const t=todos(n);return `<article class="nc" style="background:${tintOf(n.c)}"><small>${crumbs(n.c)}</small><b>${esc(n.t||'Untitled')}</b><div class="nb">${esc(n.b)}</div><div class="badges">${t[1]?`<span class="tdone">${t[0]}/${t[1]} done</span>`:''}${n.voices&&n.voices.length?`<span class="tdone"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/></svg> ${n.voices.length} voice</span>`:''}${n.collab&&n.collab.length?`<span class="avs sm">${n.collab.slice(0,3).map(c=>av(c.m,22)).join('')}</span>`:''}</div></article>`};
function drawApp(){
const d=D(),tops=d.cats.filter(c=>depth(c[0])===1);
const total=tops.reduce((a,c)=>a+count(c[0]),0),open=checks.filter(c=>!c[1]).length,subs=d.cats.length-tops.length;
$('#stats').innerHTML=[['Total notes',total,d.notes.filter(n=>n.mine).length+' written by you'],['Categories',tops.length,subs?`plus ${subs} sub-categories`:(tops.length?'Ready to use':'Create one from New note')],['Upcoming reminders',4,'Sample'],['Open checklist points',open,'of '+checks.length+' total']].map(s=>`<div class="stat"><div class="l">${s[0]}</div><div class="v">${s[1]}</div><div class="s">${esc(s[2])}</div></div>`).join('');
const max=Math.max(1,...tops.map(c=>count(c[0])));
$('#cats').innerHTML=tops.length?tops.map(c=>`<a class="row catrow" href="#${slug(c[0])}"><span>${esc(c[0])}${kids(c[0]).length?` <span class="sample">· ${kids(c[0]).length} sub</span>`:''}</span><span class="sample">${count(c[0])} notes</span></a><div class="bar"><i style="width:${count(c[0])/max*100}%;background:${PAL[c[1]%PAL.length][0]}"></i></div>`).join(''):`<p class="sample">No categories yet. Click New note and type one.</p>`;
$('#rems').innerHTML=rems.map(r=>`<div class="rem"><time>${r[0]}</time><div>${r[1]}<small>${r[2]}</small></div></div>`).join('');
$('#checks').innerHTML=checks.map((c,i)=>`<label class="ck ${c[1]?'done':''}"><input type="checkbox" data-i="${i}" ${c[1]?'checked':''}><span>${c[0]}</span></label>`).join('');
$('#recent').innerHTML=d.notes.length?d.notes.slice(0,8).map(card_).join(''):`<p class="sample">No notes yet. Click New note to write your first one.</p>`;
}
$('#checks').addEventListener('change',e=>{const i=e.target.dataset.i;if(i!=null){checks[i][1]=e.target.checked;drawApp()}});
function openApp(u){user=u;$('#hi').textContent=`Hi ${u}, here's your overview`;location.hash='overview'}
$('#logout').addEventListener('click',()=>{user=null;location.hash='login'});
let preset=null;
$('#newNote').addEventListener('click',()=>{preset=null;location.hash='new-note'});

/* ---------- names, similarity, creating ---------- */
const capSeg=s=>s.replace(/\s{2,}/g,' ').replace(/^(\s*)(\S)(.*)$/s,(m,a,b,c)=>a+b.toUpperCase()+c.toLowerCase());
const cap=v=>v.replace(/^\s+/,'').split('/').map(capSeg).join('/');
const clean=v=>cap(v).split('/').map(s=>s.trim()).filter(Boolean).join(SEP);
const norm=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
function lev(a,b){const m=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){let p=m[0];m[0]=i;for(let j=1;j<=b.length;j++){const t=m[j];m[j]=Math.min(m[j]+1,m[j-1]+1,p+(a[i-1]===b[j-1]?0:1));p=t}}return m[b.length]}
function similar(a,b){a=norm(a);b=norm(b);if(!a||!b||a===b)return false;if(Math.min(a.length,b.length)>=2&&(a.startsWith(b)||b.startsWith(a)))return true;if(Math.min(a.length,b.length)<3)return false;return lev(a,b)<=(Math.max(a.length,b.length)<=5?1:2)}
const findPath=p=>D().cats.find(c=>segs(c[0]).length===segs(p).length&&segs(c[0]).every((s,i)=>norm(s)===norm(segs(p)[i])));
function resolve(p){/* match existing levels case-insensitively */const out=[];for(const s of segs(p)){const q=[...out,s].join(SEP);const ex=findPath(q);out.push(ex?last_(ex[0]):s)}return out.join(SEP)}
function similarSibling(p){const par=parentOf(p),nm=last_(p);return D().cats.find(c=>parentOf(c[0])===par&&similar(last_(c[0]),nm))}
function ensure(p){const d=D(),made=[];segs(p).forEach((s,i)=>{const q=segs(p).slice(0,i+1).join(SEP);if(!catOf(q)){const top=i?catOf(segs(p)[0]):null;d.cats.push([q,top?top[1]:d.cats.filter(c=>depth(c[0])===1).length%PAL.length,0]);made.push(q)}});if(made.length)persist();return made}
const TPL={};
[[['marriage','wedding','shaadi','shadi','vivah'],['Haldi','Mehendi','Sangeet','Engagement','Wedding day','Reception']],
[['trip','travel','vacation','holiday','goa'],['Tickets','Hotel','Packing','Itinerary','Budget']],
[['college','school','university','studies'],['Assignments','Exams','Projects','Timetable']],
[['birthday','party'],['Guest list','Cake','Decor','Gifts']],
[['home','house'],['Groceries','Bills','Repairs','Cleaning']],
[['fitness','gym','health'],['Workout plan','Diet','Progress']],
[['job','jobhunt','career'],['Applications','Interviews','Resume']],
[['work','office'],['Meetings','Projects','Ideas']]].forEach(([ks,v])=>ks.forEach(k=>TPL[k]=v));
function smart(p){if(!p||depth(p)>=3)return'';const t=TPL[norm(last_(p))];if(!t)return'';const have=kids(p).map(k=>norm(last_(k)));const left=t.filter(x=>!have.includes(norm(x)));if(!left.length)return'';
return `<div class="smart"><p><b>Planning ${esc(last_(p))}?</b> Add sub-categories in one tap.</p><div>${left.map(x=>`<button type="button" class="chip2 add" data-sub="${esc(x)}" data-parent="${esc(p)}"><span class="plus">+</span>${esc(x)}</button>`).join('')}</div></div>`}
document.addEventListener('click',e=>{const b=e.target.closest('[data-sub]');if(!b)return;const p=b.dataset.parent+SEP+b.dataset.sub;ensure(p);openParent(b.dataset.parent);b.classList.add('added');b.disabled=true;b.innerHTML='✓ '+esc(b.dataset.sub);burstAt(b,10);toast(`Added ${show(p)}`);drawSide();if(!$('#board').hidden)setTimeout(()=>drawBoard(curBoard),350)});
function burstAt(el,n){const r=el.getBoundingClientRect();burst(r.left+r.width/2,r.top+r.height/2,n)}

/* ---------- New note: category picker ---------- */
let sel=null,active=-1,opts=[],draftT=null;
const cat=()=>$('#cat');
function resetEditor(){voices=[];collab=[];if(player){player.pause();player=null}playing=-1;if(typeof drawVoices==='function'){drawVoices();drawAvs()}$('#share').hidden=true;sel=null;cat().value='';$('#ntitle').value='';ed().innerHTML='<p><br></p>';ed().classList.add('empty');$('#wc').textContent='0 words';$('#todoc').textContent='';allDone=false;$('#saved').textContent='';hideSuggest();closeList();setCatErr('');$('#smart').innerHTML='';drawChips();tint();if(preset){select(preset);preset=null}}
function setCatErr(t){$('#cat-e').textContent=t;cat().classList.toggle('bad',!!t)}
function tint(){const e=$('#editor');if(sel){e.style.setProperty('--cat',colOf(sel)[0]);e.style.setProperty('--catSoft',tintOf(sel))}else{e.style.removeProperty('--cat');e.style.removeProperty('--catSoft')}$('#selcat').innerHTML=sel?`<i class="dot" style="background:${colOf(sel)[0]}"></i>${crumbs(sel,true)}`:'No category yet'}
function drawChips(){
const cs=D().cats.filter(c=>depth(c[0])===1);
$('#chips').innerHTML=cs.length?cs.map(c=>{const sub=D().cats.filter(x=>x[0].startsWith(c[0]+SEP));return `<div class="cgroup"><button type="button" class="chip2${c[0]===sel?' on':''}" data-cat="${esc(c[0])}" aria-pressed="${c[0]===sel}"><i class="dot" style="background:${PAL[c[1]%PAL.length][0]}"></i>${esc(c[0])}</button>${sub.map(x=>`<button type="button" class="chip2 sub${x[0]===sel?' on':''}" data-cat="${esc(x[0])}" aria-pressed="${x[0]===sel}">${esc(segs(x[0]).slice(1).join(' › '))}</button>`).join('')}</div>`}).join(''):`<p class="sample" style="margin:0">No categories yet. Type a name above, like Work, and press Enter to create your first one.</p>`}
function select(n,made){sel=n;cat().value=n;closeList();hideSuggest();setCatErr('');openParent(n);drawChips();tint();drawSide();$('#smart').innerHTML=smart(n);
if(made&&made.length)toast(made.length>1?`Created ${show(n)}`:`Category “${show(n)}” created and saved`);$('#ntitle').focus()}
function create(n){const made=ensure(n);select(n,made)}
function hideSuggest(){$('#suggest').hidden=true}
function commit(){
let v=clean(cat().value);if(!v)return;
if(depth(v)>3)return setCatErr('Up to 3 levels, like Personal / Marriage / Haldi.');
v=resolve(v);
if(sel===v)return closeList();
if(catOf(v))return select(v);
const sim=similarSibling(v);
if(sim){closeList();$('#suggest').innerHTML=`<p>You already have <b>${esc(show(sim[0]))}</b>. Did you mean that?</p><div><button type="button" class="btn sm" data-use="${esc(sim[0])}">Use ${esc(last_(sim[0]))}</button><button type="button" class="btn ghost sm" data-make="${esc(v)}">Create “${esc(last_(v))}” anyway</button></div>`;$('#suggest').hidden=false;return}
create(v)}
function closeList(){$('#catlist').hidden=true;cat().setAttribute('aria-expanded','false');active=-1;cat().removeAttribute('aria-activedescendant')}
function drawList(){
const raw=clean(cat().value),cs=D().cats;let v=raw?resolve(raw):'';
const lv=v?last_(v):'';
const match=v?cs.filter(c=>norm(c[0]).includes(norm(v))||norm(last_(c[0])).includes(norm(lv))||similar(last_(c[0]),lv)):cs;
opts=match.slice(0,8).map(c=>({k:'use',n:c[0],c:colOf(c[0])[0],sim:v&&!norm(c[0]).includes(norm(v))&&!norm(last_(c[0])).includes(norm(lv))}));
if(v&&!catOf(v)&&depth(v)<=3)opts.push({k:'new',n:v});
if(!opts.length)return closeList();
$('#catlist').innerHTML=opts.map((o,i)=>`<li role="option" id="opt${i}" data-i="${i}" class="${i===active?'act':''}" aria-selected="${i===active}">${o.k==='new'?`<span class="plus">+</span><span>Create “<b>${esc(show(o.n))}</b>”${depth(o.n)>1&&ensureCount(o.n)>1?` <small class="sample">(${ensureCount(o.n)} new levels)</small>`:''}</span>`:`<i class="dot" style="background:${o.c}"></i><span>${esc(show(o.n))}</span><em>${o.sim?'Similar, already created':'Already created'}</em>`}</li>`).join('');
$('#catlist').hidden=false;cat().setAttribute('aria-expanded','true');
if(active>=0)cat().setAttribute('aria-activedescendant','opt'+active)}
const ensureCount=p=>segs(p).filter((s,i)=>!catOf(segs(p).slice(0,i+1).join(SEP))).length;
function pick(i){const o=opts[i];if(!o)return;if(o.k==='new'){const sim=similarSibling(o.n);if(sim){cat().value=o.n;return commit()}create(o.n)}else select(o.n)}
document.addEventListener('input',e=>{
if(e.target.id==='cat'){const t=e.target,pos=t.selectionStart,v=cap(t.value);if(v!==t.value){const diff=t.value.length-v.length;t.value=v;t.setSelectionRange(Math.max(0,pos-diff),Math.max(0,pos-diff))}
if(sel&&clean(v)!==sel){sel=null;drawChips();tint();$('#smart').innerHTML=''}hideSuggest();setCatErr('');active=-1;drawList()}
if(e.target.id==='ntitle'){clearTimeout(draftT);$('#saved').textContent='Saving…';draftT=setTimeout(()=>{$('#saved').textContent='Draft saved'},600)}
});
document.addEventListener('focusin',e=>{if(e.target.id==='cat')drawList()});
document.addEventListener('focusout',e=>{if(e.target.id==='cat')setTimeout(()=>{if(document.activeElement!==cat()&&!$('#editor').hidden){closeList();if(cat().value.trim()&&resolve(clean(cat().value))!==sel&&$('#suggest').hidden)commit()}},120)});
document.addEventListener('keydown',e=>{
if(e.target.id!=='cat')return;
if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if($('#catlist').hidden)drawList();if(!opts.length)return;active=(active+(e.key==='ArrowDown'?1:-1)+opts.length)%opts.length;drawList()}
else if(e.key==='Enter'){e.preventDefault();active>=0&&!$('#catlist').hidden?pick(active):commit()}
else if(e.key==='Escape'){closeList();hideSuggest()}
});
$('#catlist').addEventListener('mousedown',e=>e.preventDefault());
$('#catlist').addEventListener('click',e=>{const li=e.target.closest('li');if(li)pick(+li.dataset.i)});
$('#editor').addEventListener('click',e=>{
const c=e.target.closest('[data-cat]');if(c)return select(c.dataset.cat);
const u=e.target.closest('[data-use]');if(u)return select(u.dataset.use);
const m=e.target.closest('[data-make]');if(m)return create(m.dataset.make);
});

/* ---------- Sidebar tree ---------- */
const openSet=new Set();
function openParent(p){segs(p).forEach((s,i)=>{if(i<depth(p)-1)openSet.add(segs(p).slice(0,i+1).join(SEP))})}
let adding=null,confirmSim=null;
function adderRow(parent){return `<li class="adder"><input id="adder" data-parent="${esc(parent)}" placeholder="${parent?'Sub-category name':'Category name'}" aria-label="${parent?'New sub-category in '+esc(parent):'New category'}" autocomplete="off"><p class="sample" id="adder-m" aria-live="polite"></p></li>`}
function treeHTML(parent){
const items=D().cats.filter(c=>parentOf(c[0])===parent);
let h=parent===''&&adding===''?adderRow(''):'';
h+=items.map(c=>{const p=c[0],k=kids(p).length,open=openSet.has(p),cur=location.hash.slice(1)===slug(p);
return `<li data-path="${esc(p)}" draggable="true" class="${cur?'cur':''}"><div class="ti" style="--lv:${depth(p)-1}">${k?`<button type="button" class="car${open?' open':''}" data-tog="${esc(p)}" aria-expanded="${open}" aria-label="${open?'Collapse':'Expand'} ${esc(last_(p))}"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button>`:'<span class="car"></span>'}<a href="#${slug(p)}"${cur?' aria-current="page"':''}><i class="dot" style="background:${colOf(p)[0]};opacity:${depth(p)===1?1:depth(p)===2?.7:.45}"></i><span class="nm">${esc(last_(p))}</span><em>${count(p)}</em></a>${depth(p)<3?`<button type="button" class="addsub" data-addsub="${esc(p)}" aria-label="Add sub-category to ${esc(last_(p))}" title="Add sub-category">+</button>`:''}</div>${(k&&open)||adding===p?`<ul>${adding===p?adderRow(p):''}${k&&open?treeHTML(p):''}</ul>`:''}</li>`}).join('');
return h}
function drawSide(){if(!user)return;$('#tree').innerHTML=treeHTML('')||'<li class="sample" style="padding:8px 10px">No categories yet.</li>';const a=$('#adder');if(a)a.focus()}
$('#side').addEventListener('click',e=>{
const t=e.target.closest('[data-tog]');if(t){const p=t.dataset.tog;openSet.has(p)?openSet.delete(p):openSet.add(p);return drawSide()}
const a=e.target.closest('[data-addsub]');if(a){adding=a.dataset.addsub;openSet.add(adding);confirmSim=null;return drawSide()}
if(e.target.closest('#addTop')){adding='';confirmSim=null;return drawSide()}
});
$('#side').addEventListener('keydown',e=>{
if(e.target.id!=='adder')return;
if(e.key==='Escape'){adding=null;return drawSide()}
if(e.key!=='Enter')return;e.preventDefault();
const par=e.target.dataset.parent,nm=clean(e.target.value).replace(/\s\/\s/g,' ');if(!nm){adding=null;return drawSide()}
const p=par?par+SEP+nm:nm,ex=findPath(p);
if(ex){adding=null;drawSide();toast(`${show(ex[0])} already exists`);location.hash=slug(ex[0]);return}
const sim=similarSibling(p);
if(sim&&confirmSim!==p){confirmSim=p;$('#adder-m').innerHTML=`Similar to <b>${esc(last_(sim[0]))}</b>. Press Enter again to create anyway.`;return}
ensure(p);adding=null;confirmSim=null;if(par)openSet.add(par);drawSide();toast(`Created ${show(p)}`);if(!$('#board').hidden)drawBoard(curBoard);if(!$('#ov').hidden)drawApp();if(!$('#editor').hidden)drawChips()});
$('#side').addEventListener('input',e=>{if(e.target.id==='adder'){const t=e.target,pos=t.selectionStart;t.value=capSeg(t.value.replace(/^\s+/,''));t.setSelectionRange(pos,pos);confirmSim=null;$('#adder-m').textContent=''}});
$('#side').addEventListener('focusout',e=>{if(e.target.id==='adder'&&!e.target.value.trim())setTimeout(()=>{if(adding!==null&&document.activeElement?.id!=='adder'){adding=null;drawSide()}},150)});
/* drag a category onto another to nest it */
let dragP=null;
const maxDepthUnder=p=>Math.max(0,...D().cats.filter(c=>c[0].startsWith(p+SEP)).map(c=>depth(c[0])-depth(p)));
function move(src,dst){
const nm=last_(src),np=dst?dst+SEP+nm:nm;
if(np===src)return;
if(dst&&(dst===src||dst.startsWith(src+SEP)))return toast('A category cannot go inside itself');
if(depth(np)+maxDepthUnder(src)>3)return toast('That would go deeper than 3 levels');
if(findPath(np))return toast(`${show(np)} already exists`);
const d=D(),top=dst?catOf(segs(dst)[0]):null;
d.cats.forEach(c=>{if(c[0]===src||c[0].startsWith(src+SEP)){c[0]=np+c[0].slice(src.length);if(top)c[1]=top[1]}});
d.notes.forEach(n=>{if(inTree(n,src))n.c=np+n.c.slice(src.length)});
if(sel&&(sel===src||sel.startsWith(src+SEP)))sel=np+sel.slice(src.length);
persist();if(dst)openSet.add(dst);drawSide();toast(dst?`Moved ${nm} into ${last_(dst)}`:`${nm} is now a main category`);
const h=location.hash.slice(1);if(h.startsWith('board-')&&!fromSlug(h))location.hash=slug(np);else route()}
$('#side').addEventListener('dragstart',e=>{const li=e.target.closest('li[data-path]');if(!li)return;dragP=li.dataset.path;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',dragP);li.classList.add('dragging');if(depth(dragP)>1)document.body.classList.add('dnd')});
document.addEventListener('dragend',()=>{dragP=null;document.body.classList.remove('dnd');document.querySelectorAll('.dragging,.over').forEach(x=>x.classList.remove('dragging','over'))});
document.addEventListener('dragover',e=>{if(!dragP)return;const li=e.target.closest('#side li[data-path]');const t=li&&li.dataset.path!==dragP?li.querySelector('.ti'):(depth(dragP)>1?$('#outZone'):null);document.querySelectorAll('.over').forEach(x=>x.classList.remove('over'));if(!t)return;e.preventDefault();e.dataTransfer.dropEffect='move';t.classList.add('over')});
document.addEventListener('drop',e=>{if(!dragP)return;e.preventDefault();const li=e.target.closest('#side li[data-path]');const src=dragP;dragP=null;document.body.classList.remove('dnd');document.querySelectorAll('.over').forEach(x=>x.classList.remove('over'));if(li&&li.dataset.path!==src)return move(src,li.dataset.path);if(!li&&depth(src)>1)move(src,'')});

/* ---------- Board view ---------- */
let curBoard=null;
const ring=(a,b)=>{const r=13,C=2*Math.PI*r,f=b?a/b:0;return `<span class="ring" title="${a} of ${b} checklist points done"><svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true"><circle cx="17" cy="17" r="${r}" fill="none" stroke="var(--line)" stroke-width="4"/><circle cx="17" cy="17" r="${r}" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C*(1-f)}" transform="rotate(-90 17 17)"/></svg><b>${b?Math.round(f*100)+'%':'–'}</b></span>`};
const tsum=ns=>ns.reduce((a,n)=>{const t=todos(n);return[a[0]+t[0],a[1]+t[1]]},[0,0]);
function drawBoard(p){
curBoard=p;const d=D(),ks=kids(p),notesIn=d.notes.filter(n=>inTree(n,p)),direct=d.notes.filter(n=>n.c===p),col=colOf(p)[0];
const T=tsum(notesIn);
let cols='';
if(ks.length){
if(direct.length)cols+=colHTML(p,'General',direct,true);
cols+=ks.map(k=>colHTML(k,last_(k),d.notes.filter(n=>inTree(n,k)),false)).join('');
if(depth(p)<3)cols+=`<div class="col ghost"><button type="button" class="btn ghost sm" data-addsub="${esc(p)}" data-board="1">+ Sub-category</button></div>`}
$('#board').innerHTML=`
<nav class="bc" aria-label="Breadcrumb"><a href="#overview">Overview</a><span class="crs" aria-hidden="true">›</span>${crumbs(p,true)}</nav>
<div class="bhead" style="--cat:${col}">
<div><h1>${esc(last_(p))}</h1><p class="sample">${count(p)} notes${ks.length?` · ${ks.length} sub-categories`:''}${T[1]?` · ${T[0]}/${T[1]} checklist points done`:''}</p></div>
<div class="bact">${T[1]?ring(T[0],T[1]):''}${depth(p)>1?`<button type="button" class="btn ghost sm" data-moveout="${esc(p)}">Move out of ${esc(last_(parentOf(p)))}</button>`:''}${depth(p)<3?`<button type="button" class="btn ghost sm" data-addsub="${esc(p)}" data-board="1">+ Sub-category</button>`:''}<button type="button" class="btn sm" data-newin="${esc(p)}">+ New note here</button></div>
</div>
${smart(p)}
<div id="badder"></div>
${ks.length?`<div class="cols">${cols}</div>`:notesIn.length?`<div class="recent">${notesIn.map(card_).join('')}</div>`:`<div class="empty-b"><b>Nothing here yet.</b><p class="sample">Write a note in ${esc(last_(p))}, or split it into sub-categories.</p></div>`}`}
function colHTML(p,name,ns,general){const T=tsum(ns),g=kids(p).length&&!general?kids(p).map(k=>`<a class="mini" href="#${slug(k)}">${esc(last_(k))}</a>`).join(''):'';
return `<section class="col" style="--cat:${colOf(p)[0]}"><header>${general?`<span class="cn">${name}</span>`:`<a class="cn" href="#${slug(p)}">${esc(name)}</a>`}<span class="sample">${ns.length}</span>${ring(T[0],T[1])}</header>${g?`<div class="minis">${g}</div>`:''}
<div class="cards">${ns.map(card_).join('')||'<p class="sample" style="margin:4px 2px">No notes yet.</p>'}</div>
<button type="button" class="addn" data-newin="${esc(p)}">+ Add note</button></section>`}
$('#board').addEventListener('click',e=>{
const n=e.target.closest('[data-newin]');if(n){preset=n.dataset.newin;location.hash='new-note';return}
const mo=e.target.closest('[data-moveout]');if(mo){const p=mo.dataset.moveout;move(p,parentOf(parentOf(p)));return}
const a=e.target.closest('[data-addsub][data-board]');if(a){adding=a.dataset.addsub;openSet.add(adding);confirmSim=null;drawSide()}
});

/* ---------- Rich editor ---------- */
const ed=()=>$('#nbody');
const ICON={
b:'<path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z"/>',
i:'<path d="M14 5h-4M14 19h-4M14 5l-4 14"/>',
u:'<path d="M7 4v7a5 5 0 0 0 10 0V4M5 20h14"/>',
s:'<path d="M5 12h14M16 6.5C15 5 13.6 4.5 12 4.5c-2.5 0-4 1.3-4 3 0 4 8 2.5 8 7 0 1.8-1.7 3-4 3-1.8 0-3.3-.6-4.3-2"/>',
hl:'<path d="m9 15 6-6 3 3-6 6H9zM15 9l2-2 3 3-2 2M4 20h8"/>',
ul:'<circle cx="5" cy="7" r="1.3"/><circle cx="5" cy="12" r="1.3"/><circle cx="5" cy="17" r="1.3"/><path d="M10 7h10M10 12h10M10 17h10"/>',
ol:'<path d="M4 5h2v4M4 9h3M4 14h3l-3 4h3M10 7h10M10 12h10M10 17h10"/>',
todo:'<rect x="3.5" y="4.5" width="6" height="6" rx="1.5"/><path d="m4.8 15.5 1.4 1.4 2.6-2.8M13 7.5h7M13 16h7"/>',
q:'<path d="M5 6v12M9 9h10M9 14h7"/>',
hr:'<path d="M4 12h16"/><path d="M8 7h8M8 17h8" opacity=".4"/>',
h:'<path d="M5 5v14M14 5v14M5 12h9M18 10l2-1v10"/>',
mic:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
undo:'<path d="M9 7 5 11l4 4"/><path d="M5 11h9a5 5 0 0 1 0 10h-2"/>',
redo:'<path d="m15 7 4 4-4 4"/><path d="M19 11h-9a5 5 0 0 0 0 10h2"/>'};
const svg=k=>`<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;
const TOOLS=[['h','Heading','h2'],['b','Bold','bold'],['i','Italic','italic'],['u','Underline','underline'],['s','Strikethrough','strikeThrough'],['hl','Highlighter','hl'],'|',['todo','Checklist','todo'],['ul','Bullet points','insertUnorderedList'],['ol','Numbered list','insertOrderedList'],['q','Quote','quote'],['hr','Divider','hr'],'|',['mic','Voice note','voice'],'|',['undo','Undo','undo'],['redo','Redo','redo']];
const MARKERS=[['Lemon','#fff27a'],['Mint','#b8f5d4'],['Bubblegum','#ffc4e1'],['Sky','#bfe3ff'],['Grape','#e0ccff']];
$('#dock').innerHTML=TOOLS.map(t=>t==='|'?'<span class="sep" aria-hidden="true"></span>':`<button type="button" class="tb" data-cmd="${t[2]}" aria-label="${t[1]}" title="${t[1]}" aria-pressed="false">${svg(t[0])}</button>`).join('')+
`<div class="marks" id="marks" hidden>${MARKERS.map(m=>`<button type="button" class="mk" data-mark="${m[1]}" style="background:${m[1]}" aria-label="${m[0]} highlighter" title="${m[0]}"></button>`).join('')}<button type="button" class="mk none" data-mark="transparent" aria-label="Remove highlight" title="Remove highlight"></button></div>`;
$('#bubble').innerHTML=[['b','Bold','bold'],['i','Italic','italic'],['u','Underline','underline'],['s','Strikethrough','strikeThrough']].map(t=>`<button type="button" class="tb" data-cmd="${t[2]}" aria-label="${t[1]}">${svg(t[0])}</button>`).join('')+MARKERS.slice(0,3).map(m=>`<button type="button" class="mk" data-mark="${m[1]}" style="background:${m[1]}" aria-label="${m[0]} highlighter"></button>`).join('');
const SLASH=[['Heading','Big bold title','h','h2'],['Checklist','Tick things off','todo','todo'],['Bullet points','Simple list','ul','insertUnorderedList'],['Numbered list','Step by step','ol','insertOrderedList'],['Quote','Make it stand out','q','quote'],['Highlight','Lemon marker','hl','mark:#fff27a'],['Divider','Split sections','hr','hr']];
let savedRange=null,slashOn=false,slashSel=0,slashItems=[];
function keepSel(){const s=getSelection();if(s.rangeCount&&ed().contains(s.anchorNode))savedRange=s.getRangeAt(0).cloneRange()}
function restoreSel(){ed().focus();if(savedRange){const s=getSelection();s.removeAllRanges();s.addRange(savedRange)}}
function blockOf(n){while(n&&n!==ed()){if(n.nodeType===1&&/^(P|DIV|H2|LI|BLOCKQUOTE)$/.test(n.tagName))return n;n=n.parentNode}return null}
function curList(){const s=getSelection();let n=s.anchorNode;while(n&&n!==ed()){if(n.nodeName==='UL'||n.nodeName==='OL')return n;n=n.parentNode}return null}
function run(cmd,arg){
if(cmd==='voice')return startVoice();
restoreSel();
if(cmd==='hl'){$('#marks').hidden=!$('#marks').hidden;return}
if(cmd.startsWith('mark:'))return mark(cmd.slice(5));
if(cmd==='h2'||cmd==='quote'){const tag=cmd==='h2'?'H2':'BLOCKQUOTE';const cur=(document.queryCommandValue('formatBlock')||'').toUpperCase();document.execCommand('formatBlock',false,cur===tag?'P':tag)}
else if(cmd==='todo'){const l=curList();if(l&&l.classList.contains('todo')){document.execCommand('insertUnorderedList')}else{if(!l||l.nodeName!=='UL')document.execCommand('insertUnorderedList');const n=curList();if(n)n.classList.add('todo')}}
else if(cmd==='hr'){document.execCommand('insertHTML',false,'<hr><p><br></p>')}
else document.execCommand(cmd,false,arg);
keepSel();sync();changed()}
function mark(c){restoreSel();document.execCommand('styleWithCSS',false,true);document.execCommand('hiliteColor',false,c);document.execCommand('styleWithCSS',false,false);$('#marks').hidden=true;keepSel();changed()}
function sync(){
if($('#editor').hidden)return;
const inEd=ed().contains(getSelection().anchorNode);
document.querySelectorAll('#dock .tb,#bubble .tb').forEach(b=>{const c=b.dataset.cmd;let on=false;
if(inEd){if(['bold','italic','underline','strikeThrough','insertOrderedList'].includes(c))on=document.queryCommandState(c);
else if(c==='insertUnorderedList'){const l=curList();on=!!l&&l.nodeName==='UL'&&!l.classList.contains('todo')}
else if(c==='todo'){const l=curList();on=!!l&&l.classList.contains('todo')}
else if(c==='h2')on=/h2/i.test(document.queryCommandValue('formatBlock'));
else if(c==='quote')on=/blockquote/i.test(document.queryCommandValue('formatBlock'))}
b.setAttribute('aria-pressed',String(on));b.classList.toggle('on',on)});
const s=getSelection(),bb=$('#bubble');
if(inEd&&s.rangeCount&&!s.isCollapsed&&s.toString().trim()){const r=s.getRangeAt(0).getBoundingClientRect();bb.hidden=false;const w=bb.offsetWidth;bb.style.left=Math.max(8,Math.min(innerWidth-w-8,r.left+r.width/2-w/2))+'px';bb.style.top=Math.max(8,r.top-bb.offsetHeight-10)+'px'}else bb.hidden=true}
document.addEventListener('selectionchange',()=>{keepSel();sync()});
['#dock','#bubble','#slash'].forEach(id=>$(id).addEventListener('mousedown',e=>{if(e.target.closest('button,li'))e.preventDefault()}));
$('#dock').addEventListener('click',e=>{const m=e.target.closest('[data-mark]');if(m)return mark(m.dataset.mark);const b=e.target.closest('[data-cmd]');if(b){pop(b);run(b.dataset.cmd)}});
$('#bubble').addEventListener('click',e=>{const m=e.target.closest('[data-mark]');if(m)return mark(m.dataset.mark);const b=e.target.closest('[data-cmd]');if(b){pop(b);run(b.dataset.cmd)}});
function pop(b){b.classList.remove('pop');void b.offsetWidth;b.classList.add('pop')}
/* markdown-style shortcuts + slash menu */
function changed(){
clearTimeout(draftT);$('#saved').textContent='Saving…';draftT=setTimeout(()=>{$('#saved').textContent='Draft saved'},600);
const t=(ed().innerText??ed().textContent).trim(),w=t?t.split(/\s+/).length:0;$('#wc').textContent=`${w} ${w===1?'word':'words'} · ${Math.max(1,Math.round(w/200))} min read`;
ed().classList.toggle('empty',!t&&!ed().querySelector('li,hr,h2,blockquote'));checkTodos()}
ed().addEventListener('input',()=>{
const s=getSelection(),blk=blockOf(s.anchorNode)||ed();const txt=(s.anchorNode&&s.anchorNode.nodeType===3?s.anchorNode.textContent:'').replace(/ /g,' ');
const short={'- ':'insertUnorderedList','* ':'insertUnorderedList','1. ':'insertOrderedList','[] ':'todo','[ ] ':'todo','# ':'h2','> ':'quote'};
if(short[txt]&&blk.tagName!=='LI'){s.anchorNode.textContent='';run(short[txt]);return}
if(txt==='---'){s.anchorNode.textContent='';run('hr');return}
const m=txt.match(/^\/(\w*)$/);
if(m){slashItems=SLASH.filter(o=>o[0].toLowerCase().includes(m[1].toLowerCase()));if(slashItems.length){slashSel=0;showSlash()}else hideSlash()}else hideSlash();
changed()});
function showSlash(){slashOn=true;const r=getSelection().getRangeAt(0).getBoundingClientRect(),el=$('#slash');
el.innerHTML=slashItems.map((o,i)=>`<li role="option" data-i="${i}" class="${i===slashSel?'act':''}" aria-selected="${i===slashSel}"><span class="si">${svg(o[2])}</span><span><b>${o[0]}</b><small>${o[1]}</small></span></li>`).join('');
el.hidden=false;el.style.left=Math.min(innerWidth-270,r.left)+'px';el.style.top=(r.bottom+8+260>innerHeight?r.top-el.offsetHeight-8:r.bottom+8)+'px'}
function hideSlash(){slashOn=false;$('#slash').hidden=true}
function doSlash(i){const o=slashItems[i];const s=getSelection();if(s.anchorNode&&s.anchorNode.nodeType===3)s.anchorNode.textContent=s.anchorNode.textContent.replace(/\/\w*$/,'');hideSlash();keepSel();run(o[3])}
$('#slash').addEventListener('click',e=>{const li=e.target.closest('li');if(li)doSlash(+li.dataset.i)});
ed().addEventListener('keydown',e=>{
if(slashOn){if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();slashSel=(slashSel+(e.key==='ArrowDown'?1:-1)+slashItems.length)%slashItems.length;showSlash();return}
if(e.key==='Enter'){e.preventDefault();doSlash(slashSel);return}if(e.key==='Escape'){hideSlash();return}}
if((e.ctrlKey||e.metaKey)&&e.shiftKey&&(e.key==='h'||e.key==='H')){e.preventDefault();mark('#fff27a')}
});
/* checklist ticking with a little celebration */
ed().addEventListener('click',e=>{const li=e.target.closest('ul.todo>li');if(!li)return;const r=li.getBoundingClientRect();if(e.clientX-r.left<30){li.classList.toggle('done');if(li.classList.contains('done'))burst(r.left+11,r.top+14,8);changed()}});
let allDone=false;
function checkTodos(){const items=ed().querySelectorAll('ul.todo>li');const done=ed().querySelectorAll('ul.todo>li.done').length;const all=items.length>1&&done===items.length;
if(all&&!allDone){const r=items[items.length-1].getBoundingClientRect();burst(r.left+20,r.top,26);toast('Checklist cleared. Main character energy.')}allDone=all;
$('#todoc').textContent=items.length?`${done}/${items.length} done`:''}
function burst(x,y,n){if(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)return;const cs=['#0a66e8','#f5a623','#e8467c','#34a853','#a259e6','#fff27a'];
for(let i=0;i<n;i++){const p=document.createElement('i');p.className='bit';const a=Math.random()*Math.PI*2,d=30+Math.random()*60;p.style.cssText=`left:${x}px;top:${y}px;background:${cs[i%cs.length]};--x:${Math.cos(a)*d}px;--y:${Math.sin(a)*d-20}px;--r:${Math.random()*360}deg`;document.body.appendChild(p);setTimeout(()=>p.remove(),900)}}
document.addEventListener('mousedown',e=>{if(!e.target.closest('#marks,[data-cmd=hl]'))$('#marks').hidden=true;if(!e.target.closest('#slash,#nbody'))hideSlash()});


/* ---------- Voice notes ---------- */
let voices=[],rec=null,recT=null,recStart=0,an=null,raf=0,player=null,playing=-1;
const fmt=s=>`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;
const toData=b=>new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(b)});
async function peaksOf(blob){try{const ac=new (window.AudioContext||window.webkitAudioContext)();const buf=await ac.decodeAudioData(await blob.arrayBuffer());const ch=buf.getChannelData(0),n=40,step=Math.floor(ch.length/n)||1,out=[];
for(let i=0;i<n;i++){let m=0;for(let j=i*step;j<(i+1)*step&&j<ch.length;j+=16)m=Math.max(m,Math.abs(ch[j]));out.push(m)}const mx=Math.max(...out)||1;ac.close&&ac.close();return{peaks:out.map(v=>Math.max(.08,v/mx)),dur:buf.duration}}
catch(e){return{peaks:Array.from({length:40},(_,i)=>.25+.6*Math.abs(Math.sin(i*1.7))),dur:0}}}
async function addClip(blob){if(blob.size>2.5e6)toast('Long clip: it may not stay after a refresh in this preview.');const [src,pk]=await Promise.all([toData(blob),peaksOf(blob)]);voices.push({src,dur:pk.dur,peaks:pk.peaks,at:Date.now()});drawVoices();changed();burstAt($('#voices .vc:last-child')||$('#pad'),12);toast('Voice note added')}
function drawVoices(){const box=$('#voices');box.innerHTML=voices.map((v,i)=>`<div class="vc${playing===i?' play':''}" data-v="${i}"><button type="button" class="vplay" data-vplay="${i}" aria-label="${playing===i?'Pause':'Play'} voice note ${i+1}">${playing===i?'<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>':'<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5v14l12-7z"/></svg>'}</button><div class="wave" aria-hidden="true">${v.peaks.map(p=>`<i style="height:${Math.round(p*100)}%"></i>`).join('')}</div><span class="vt">${v.dur?fmt(v.dur):'Voice'}</span><button type="button" class="vdel" data-vdel="${i}" aria-label="Delete voice note ${i+1}">×</button></div>`).join('');box.hidden=!voices.length}
$('#voices').addEventListener('click',e=>{
const d=e.target.closest('[data-vdel]');if(d){if(player){player.pause();player=null;playing=-1}voices.splice(+d.dataset.vdel,1);drawVoices();changed();return}
const p=e.target.closest('[data-vplay]');if(!p)return;const i=+p.dataset.vplay;
if(playing===i&&player){player.pause();playing=-1;drawVoices();return}
if(player)player.pause();player=new Audio(voices[i].src);playing=i;drawVoices();
const bars=()=>[...document.querySelectorAll(`#voices .vc[data-v="${i}"] .wave i`)];
player.ontimeupdate=()=>{const f=player.duration?player.currentTime/player.duration:0;bars().forEach((b,k,a)=>b.classList.toggle('on',k/a.length<=f))};
player.onended=()=>{playing=-1;drawVoices()};player.play().catch(()=>{playing=-1;drawVoices();toast('This browser blocked playback.')})});
async function startVoice(){
if(rec)return stopVoice();
try{const st=await navigator.mediaDevices.getUserMedia({audio:true});
rec=new MediaRecorder(st);const parts=[];rec.ondataavailable=e=>parts.push(e.data);
rec.onstop=()=>{st.getTracks().forEach(t=>t.stop());cancelAnimationFrame(raf);clearInterval(recT);$('#recbar').hidden=true;$('#dock [data-cmd=voice]').classList.remove('rec');rec=null;addClip(new Blob(parts,{type:parts[0]?.type||'audio/webm'}))};
rec.start();recStart=Date.now();$('#recbar').hidden=false;$('#dock [data-cmd=voice]').classList.add('rec');
recT=setInterval(()=>$('#rectime').textContent=fmt((Date.now()-recStart)/1000),250);$('#rectime').textContent='0:00';
try{const ac=new AudioContext(),src=ac.createMediaStreamSource(st);an=ac.createAnalyser();an.fftSize=64;src.connect(an);const arr=new Uint8Array(an.frequencyBinCount),bars=[...document.querySelectorAll('#recwave i')];
const loop=()=>{an.getByteFrequencyData(arr);bars.forEach((b,k)=>b.style.height=Math.max(8,arr[k%arr.length]/255*100)+'%');raf=requestAnimationFrame(loop)};loop()}catch(e){}}
catch(e){toast('The microphone is blocked in this preview, so pick an audio file instead.');$('#vfile').click()}}
function stopVoice(){if(rec&&rec.state!=='inactive')rec.stop()}
$('#recstop').addEventListener('click',stopVoice);
$('#vfile').addEventListener('change',e=>{const f=e.target.files[0];e.target.value='';if(f&&/^audio\//.test(f.type))addClip(f);else if(f)toast('Choose an audio file, like .mp3 or .m4a')});

/* ---------- Share by Gmail + collaborators ---------- */
let collab=[];
const okMail=m=>/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(m);
const initials=m=>m.split('@')[0].replace(/[^a-z]/gi,' ').trim().split(/\s+/).map(x=>x[0]).join('').slice(0,2).toUpperCase()||'?';
const hue=m=>[...m].reduce((a,c)=>a+c.charCodeAt(0),0)%360;
const av=(m,sz)=>`<span class="av" style="--h:${hue(m)};${sz?`width:${sz}px;height:${sz}px;font-size:${sz*.4}px`:''}" title="${esc(m)}">${esc(initials(m))}</span>`;
function drawAvs(){$('#avs').innerHTML=collab.slice(0,4).map(c=>av(c.m)).join('')+(collab.length>4?`<span class="av more">+${collab.length-4}</span>`:'')}
function drawCollab(){$('#clist').innerHTML=`<li><span class="av me">You</span><span class="cm">${esc(user||'you')}<small>Owner</small></span></li>`+collab.map((c,i)=>`<li>${av(c.m)}<span class="cm">${esc(c.m)}<small>Invited</small></span><select data-crole="${i}" aria-label="Access for ${esc(c.m)}"><option value="edit"${c.r==='edit'?' selected':''}>Can edit</option><option value="view"${c.r==='view'?' selected':''}>Can view</option></select><button type="button" class="vdel" data-cdel="${i}" aria-label="Remove ${esc(c.m)}">×</button></li>`).join('');drawAvs()}
function noteText(){const t=$('#ntitle').value.trim()||'Untitled note',b=(ed().innerText??ed().textContent).trim();return{t,b}}
function gmailHref(){const to=$('#sto').value.trim(),{t,b}=noteText(),msg=$('#smsg').value.trim();
const body=(msg?msg+'\n\n':'')+t+'\n'+(sel?'Category: '+show(sel)+'\n':'')+'\n'+b+(voices.length?`\n\n(${voices.length} voice note${voices.length>1?'s':''} in InfoPad)`:'')+'\n\nSent from InfoPad';
return 'https://mail.google.com/mail/?view=cm&fs=1&to='+encodeURIComponent(to)+'&su='+encodeURIComponent('InfoPad note: '+t)+'&body='+encodeURIComponent(body)}
function openShare(){$('#share').hidden=false;$('#serr').textContent='';drawCollab();$('#gm').href=gmailHref();setTimeout(()=>$('#sto').focus(),50)}
function closeShare(){$('#share').hidden=true;$('#shareBtn').focus()}
$('#shareBtn').addEventListener('click',openShare);
$('#share').addEventListener('click',e=>{if(e.target.id==='share'||e.target.closest('[data-sclose]'))return closeShare();
const d=e.target.closest('[data-cdel]');if(d){collab.splice(+d.dataset.cdel,1);drawCollab();return}
if(e.target.closest('#gm')){const to=$('#sto').value.trim();if(!okMail(to)){e.preventDefault();$('#serr').textContent='Enter a valid email, like name@gmail.com';$('#sto').focus();return}
toast(`Gmail draft opened for ${to}`);if(!collab.some(c=>c.m===to)){}}
if(e.target.closest('#copyTxt')){const{t,b}=noteText();navigator.clipboard?.writeText(t+'\n\n'+b).then(()=>toast('Note text copied'),()=>toast('Copy was blocked here'))}
});
$('#share').addEventListener('input',e=>{if(e.target.id==='sto'||e.target.id==='smsg'){$('#gm').href=gmailHref();$('#serr').textContent=''}});
$('#share').addEventListener('change',e=>{const r=e.target.closest('[data-crole]');if(r)collab[+r.dataset.crole].r=r.value});
$('#share').addEventListener('keydown',e=>{if(e.key==='Escape')closeShare();if(e.key==='Enter'&&e.target.id==='cmail'){e.preventDefault();addCollab()}});
function addCollab(){const m=$('#cmail').value.trim().toLowerCase();if(!okMail(m)){$('#cerr').textContent='Enter a valid email to invite.';return}
if(collab.some(c=>c.m===m)){$('#cerr').textContent='Already a collaborator.';return}collab.push({m,r:$('#crole').value});$('#cmail').value='';$('#cerr').textContent='';drawCollab();burstAt($('#clist li:last-child'),10);toast(`${m} added as collaborator`)}
$('#cadd').addEventListener('click',addCollab);

let toastT;function toast(t){const el=$('#toast');el.textContent=t;el.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>el.hidden=true,2600)}
$('#saveNote').addEventListener('click',()=>{
if(!sel){if(cat().value.trim()){commit();if(!sel)return}else{setCatErr('Choose or create a category first.');return cat().focus()}}
const t=$('#ntitle').value.trim(),b=(ed().innerText??ed().textContent).trim(),html=ed().innerHTML;
if(!t&&!b&&!voices.length){$('#saved').textContent='Write something or add a voice note before saving.';return ed().focus()}
D().notes.unshift({c:sel,t,b,html,mine:true,at:Date.now(),voices:voices.map(v=>({src:v.src,dur:v.dur,peaks:v.peaks})),collab:collab.slice()});try{localStorage.setItem('infopad-data',JSON.stringify(store))}catch(e){toast('Saved for now, but voice notes are too big to keep after a refresh here.')}
const n=sel;location.hash='overview';setTimeout(()=>toast(`Saved in ${n}. Future you says thanks.`),50)});

let last='';
function route(){
const h=location.hash.slice(1);
const inApp=h==='overview'||h==='new-note'||h.startsWith('board-');const app=inApp&&user,auth=h==='login'||h==='signup'||(inApp&&!user);
$('#app').hidden=!app;$('#site').hidden=!!app;
$('[data-view=home]').hidden=auth||app;$('[data-view=auth]').hidden=!auth;
$('.gnav').hidden=auth;$('.ahead').hidden=!auth;
if(auth){const m=h==='signup'?'signup':'login';const dir=last==='login'&&m==='signup'?'in-r':last==='signup'&&m==='login'?'in-l':'';mode=m;card(dir);last=m;clearInterval(lockTimer);window.scrollTo(0,0);
setTimeout(()=>{const u=$('#u');if(pending&&u){u.value=pending;pending=null;$('#p').focus({preventScroll:true})}else if(u&&m==='login'){u.value='demo';$('#p').value='demo1234';$('#go').focus({preventScroll:true})}else if(u)u.focus({preventScroll:true})},60)}
else{last='';if(app){let bp=h.startsWith('board-')?fromSlug(h):null;if(h.startsWith('board-')&&!bp){location.hash='overview';return}$('#ov').hidden=h!=='overview';$('#editor').hidden=h!=='new-note';$('#board').hidden=!bp;$('#newNote').hidden=h==='new-note';if(bp){openParent(bp+SEP+'x');drawBoard(bp)}else if(h==='overview')drawApp();else{resetEditor();if(!sel)setTimeout(()=>cat().focus(),60)}drawSide();window.scrollTo(0,0)}else{const t=h&&document.getElementById(h);if(t)t.scrollIntoView();else window.scrollTo(0,0)}}
}
window.addEventListener('hashchange',route);
route();
}

/* header pill: follows hover and the section you're reading */
{const nav=document.querySelector('.gnav .links'),pill=nav.querySelector('.pill'),links=[...nav.querySelectorAll('a')];let cur=null;
const put=a=>{if(!a){pill.style.opacity=0;return}pill.style.left=a.offsetLeft+'px';pill.style.width=a.offsetWidth+'px';pill.style.opacity=1};
links.forEach(a=>{a.addEventListener('mouseenter',()=>put(a));a.addEventListener('focus',()=>put(a))});
nav.addEventListener('mouseleave',()=>put(cur));
if('IntersectionObserver' in window){const io=new IntersectionObserver(es=>{es.forEach(e=>{if(e.isIntersecting){cur=links.find(a=>a.getAttribute('href')==='#'+e.target.id)||null;links.forEach(a=>a.classList.toggle('on',a===cur));put(cur)}})},{rootMargin:'-45% 0px -50% 0px'});
['categories','reminders','checklists','how'].forEach(id=>{const el=document.getElementById(id);if(el)io.observe(el)})}
addEventListener('resize',()=>put(cur))}
