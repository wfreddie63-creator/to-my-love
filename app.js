(() => {
const $ = id => document.getElementById(id);
const status = (id,msg) => $(id).textContent=msg;
if(!window.supabase || SUPABASE_URL.startsWith("YOUR_") || SUPABASE_ANON_KEY.startsWith("YOUR_")){
  status("authStatus","请先在 config.js 填入 Supabase Project URL 和 anon/publishable key。");
  $("authForm").addEventListener("submit",e=>e.preventDefault());
  $("signupBtn").disabled=true; $("loginBtn").disabled=true; return;
}
const db=window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
let user=null,couple=null,channel=null;
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const say=(msg)=>status("appStatus",msg);
$("authForm").addEventListener("submit",async e=>{e.preventDefault();const {error}=await db.auth.signInWithPassword({email:$("email").value,password:$("password").value});status("authStatus",error?error.message:"登录成功");});
$("signupBtn").addEventListener("click",async()=>{const {data,error}=await db.auth.signUp({email:$("email").value,password:$("password").value});status("authStatus",error?error.message:(data.session?"注册成功！":"请检查邮箱并点击确认链接，再回来登录。"));});
$("logoutBtn").addEventListener("click",()=>db.auth.signOut());
db.auth.onAuthStateChange((_event,session)=>{user=session?.user||null;renderAuth();if(user)loadCouple();});
async function renderAuth(){ $("authPanel").hidden=!!user;$("appPanel").hidden=!user; }
async function loadCouple(){
  const {data,error}=await db.from("couple_members").select("couple_id,couples(id,invite_code,created_at)").eq("user_id",user.id).maybeSingle();
  if(error){say(error.message);return;}
  couple=data?.couples||null;renderCouple();
}
function renderCouple(){
  $("notPaired").hidden=!!couple;$("paired").hidden=!couple;$("features").hidden=!couple;
  $("coupleStatus").textContent=couple?"你们已经拥有一个专属空间啦。":"还没有连接另一半。";
  if(couple){$("inviteDisplay").textContent=couple.invite_code;loadAll();}
  if(channel){db.removeChannel(channel);channel=null;}
  if(couple){channel=db.channel("couple-"+couple.id).on("postgres_changes",{event:"INSERT",schema:"public",table:"messages",filter:"couple_id=eq."+couple.id},payload=>appendMessage(payload.new)).subscribe();}
}
$("createCouple").addEventListener("click",async()=>{const code=Math.random().toString(36).slice(2,10).toUpperCase();const {data,error}=await db.from("couples").insert({invite_code:code,created_by:user.id}).select().single();if(error){say(error.message);return;}const {error:e2}=await db.from("couple_members").insert({couple_id:data.id,user_id:user.id});if(e2){say(e2.message);return;}await loadCouple();say("你们的恋爱空间创建好了！");});
$("joinForm").addEventListener("submit",async e=>{e.preventDefault();const {data,error}=await db.rpc("join_couple",{invite:$("inviteCode").value.trim().toUpperCase()});if(error){say(error.message);return;}await loadCouple();say("成功加入你们的恋爱空间！❤️");});
$("copyInvite").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(couple.invite_code);say("邀请码已复制！");}catch{say("请手动复制邀请码："+couple.invite_code);}});
$("refreshCouple").addEventListener("click",loadCouple);
rootTabs();
function rootTabs(){document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active",x===b));document.querySelectorAll(".tabpage").forEach(x=>x.classList.toggle("active",x.id===b.dataset.tab));}));}
async function loadAll(){await Promise.all([loadMessages(),loadMoods(),loadPhotos(),loadLetters()]);}
async function loadMessages(){const {data,error}=await db.from("messages").select("*").eq("couple_id",couple.id).order("created_at");if(error){say(error.message);return;} $("messages").innerHTML="";(data||[]).forEach(appendMessage);}
function appendMessage(m){if(m.couple_id!==couple?.id)return;const p=document.createElement("div");p.className="bubble "+(m.sender_id===user.id?"mine":"");p.innerHTML=esc(m.content)+"<small>"+(m.sender_id===user.id?"我":"宝贝")+" · "+new Date(m.created_at).toLocaleString()+"</small>";$("messages").append(p);$("messages").scrollTop=$("messages").scrollHeight;}
$("messageForm").addEventListener("submit",async e=>{e.preventDefault();const content=$("messageInput").value.trim();if(!content)return;const {error}=await db.from("messages").insert({couple_id:couple.id,sender_id:user.id,content});if(error)say(error.message);else $("messageInput").value="";});
$("moodForm").addEventListener("submit",async e=>{e.preventDefault();const {error}=await db.from("moods").insert({couple_id:couple.id,user_id:user.id,mood:$("moodSelect").value,note:$("moodNote").value.trim()});if(error)say(error.message);else{$("moodNote").value="";say("心情分享成功 💗");loadMoods();}});
async function loadMoods(){const {data,error}=await db.from("moods").select("*").eq("couple_id",couple.id).order("created_at",{ascending:false}).limit(30);if(error){say(error.message);return;} $("moodFeed").innerHTML=(data||[]).map(x=>`<div class="feeditem">${esc(x.mood)} · ${x.user_id===user.id?"我":"宝贝"}<p>${esc(x.note)}</p><small>${new Date(x.created_at).toLocaleString()}</small></div>`).join("");}
$("letterForm").addEventListener("submit",async e=>{e.preventDefault();const {error}=await db.from("love_letters").insert({couple_id:couple.id,sender_id:user.id,content:$("letterText").value.trim()});if(error)say(error.message);else{$("letterText").value="";say("情书已经送出 💌");loadLetters();}});
async function loadLetters(){const {data,error}=await db.from("love_letters").select("*").eq("couple_id",couple.id).order("created_at",{ascending:false}).limit(30);if(error){say(error.message);return;} $("letterFeed").innerHTML=(data||[]).map(x=>`<div class="feeditem"><b>${x.sender_id===user.id?"我写给宝贝":"宝贝写给我"} 💗</b><p>${esc(x.content).replace(/\n/g,"<br>")}</p><small>${new Date(x.created_at).toLocaleString()}</small></div>`).join("");}
$("photoForm").addEventListener("submit",async e=>{e.preventDefault();const file=$("photoFile").files[0];if(!file)return;if(file.size>8*1024*1024){say("照片请小于 8MB。");return;}const path=`${couple.id}/${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g,"_")}`;const up=await db.storage.from("couple-photos").upload(path,file);if(up.error){say(up.error.message);return;}const {error}=await db.from("photos").insert({couple_id:couple.id,user_id:user.id,path,caption:$("photoCaption").value.trim()});if(error){say(error.message);return;}$("photoForm").reset();say("照片上传成功！");loadPhotos();});
async function loadPhotos(){const {data,error}=await db.from("photos").select("*").eq("couple_id",couple.id).order("created_at",{ascending:false});if(error){say(error.message);return;}const grid=$("photoGrid");grid.innerHTML="";for(const x of data||[]){const {data:urlData,error:e}=await db.storage.from("couple-photos").createSignedUrl(x.path,3600);if(e)continue;const card=document.createElement("div");card.innerHTML=`<img src="${urlData.signedUrl}" alt="你们的回忆"><p>${esc(x.caption)}</p>`;grid.append(card);}}
renderAuth();
})();