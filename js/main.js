
const DISCORD_URL="https://discord.com/users/1400581855006429358";
const $=s=>document.querySelector(s);
$("#year").textContent=new Date().getFullYear();

// videos load only when played
document.querySelectorAll(".video").forEach(v=>{
  const id=v.dataset.yt,t=v.dataset.title;
  const b=document.createElement("button");
  b.type="button";b.className="play";b.setAttribute("aria-label","Play video: "+t);
  b.innerHTML='<span>▶</span><span class="video-label">Play on YouTube</span>';
  const img=document.createElement("img"); img.src="https://i.ytimg.com/vi/"+id+"/hqdefault.jpg";img.alt="";img.width=480;img.height=360;img.loading=v.closest(".hero")?"eager":"lazy";img.decoding="async";b.prepend(img);
  b.onclick=()=>{
    if(location.protocol==="file:"){window.open("https://www.youtube.com/watch?v="+id,"_blank","noopener");return}
    const f=document.createElement("iframe");
    f.src="https://www.youtube-nocookie.com/embed/"+id+"?autoplay=1&rel=0";
    f.title=t;f.allow="autoplay; encrypted-media; picture-in-picture";f.allowFullscreen=true;f.referrerPolicy="strict-origin-when-cross-origin";
    v.replaceChildren(f);
  };
  v.appendChild(b);
});

// project ctas preselect the relevant commission type
document.querySelectorAll(".project-cta").forEach(link=>{
  link.addEventListener("click",()=>{
    const service=$("#service");
    service.value=link.dataset.projectService;
  });
});

// form requests go through the same origin server endpoint
const msg=$("#msg");
const say=(m,type)=>{msg.hidden=false;msg.className=type;msg.textContent=m};
["#discord","#service","#budget","#description","#agree"].forEach(s=>$(s).addEventListener(s==="#service"||s==="#agree"?"change":"input",()=>$(s).removeAttribute("aria-invalid")));
$("#form").addEventListener("submit",async e=>{
  e.preventDefault();
  const d={
    discord:$("#discord").value.trim(),
    service:$("#service").value,
    budget:$("#budget").value.trim(),
    description:$("#description").value.trim(),
    termsAccepted:$("#agree").checked,
    website:$("#site").value.trim()
  };
  if(d.website)return;
  const invalid=(selector,message)=>{
    const field=$(selector);field.setAttribute("aria-invalid","true");field.focus();say(message,"err");return false;
  };
  if(d.discord.length<2)return invalid("#discord","Enter a Discord username with at least 2 characters.");
  if(!d.service)return invalid("#service","Choose the type of work you need.");
  if(!d.budget)return invalid("#budget","Enter your estimated budget.");
  if(d.description.length<20)return invalid("#description","Please describe your idea in at least 20 characters.");
  if(!d.termsAccepted)return invalid("#agree","Tick the box to confirm you've read the terms.");
  const budgetPattern=/^(?:usd\s*)?\$?\s*\d+(?:[.,]\d{1,2})?\s*k?\s*(?:usd|us\$|robux|r\$)?$/i;
  if(!budgetPattern.test(d.budget)){
    $("#budget").setAttribute("aria-invalid","true");$("#budget").focus();
    return say("Use a clear budget, for example $50 USD or 20k Robux.","err");
  }
  if(!d.termsAccepted)return say("Tick the box to confirm you've read the terms.","err");
  const btn=$("#send");btn.disabled=true;btn.textContent="Sending…";
  try{
    const r=await fetch("/api/contact",{
      method:"POST",
      headers:{"Content-Type":"application/json"},
      credentials:"same-origin",
      body:JSON.stringify(d)
    });
    if(r.status===429)throw new Error("rate");
    if(!r.ok)throw new Error("send");
    say("Request sent. I'll reply within a day.","ok");
    e.target.reset();
  }catch(err){
    if(err.message==="rate")say("Too many requests. Please wait a few minutes before trying again.","err");
    else say("The request couldn't be sent. Try again or message me on Discord.","err");
  }finally{
    btn.disabled=false;btn.textContent="Send request";
  }
});

// show aggregate visits to everyone record only after consent
let visitCounted=false;
async function refreshVisits(record=false){
  const el=$("#visit-count");
  try{
    const response=await fetch("/api/visits",{method:record&&!visitCounted?"POST":"GET",cache:"no-store"});
    if(!response.ok)throw Error("Visit count unavailable");
    const data=await response.json();
    if(typeof data.count==="number"){el.textContent=data.count.toLocaleString("en-US");if(record)visitCounted=true;}
  }catch(_){el.textContent="—";}
}
let consent=false;
try{consent=localStorage.getItem("angus_analytics")==="yes";}catch(_){}
refreshVisits(consent);
const choice=$("#analytics-choice");
$("#analytics-settings").addEventListener("click",()=>{choice.hidden=!choice.hidden;});
try{if(!localStorage.getItem("angus_analytics"))choice.hidden=false;}catch(_){}
for(const [id,value] of [["#analytics-yes","yes"],["#analytics-no","no"]])$(id).addEventListener("click",()=>{try{localStorage.setItem("angus_analytics",value);}catch(_){}choice.hidden=true;if(value==="yes")refreshVisits(true);});
// theme motion
(()=>{
const root=document.documentElement;
if(!matchMedia("(prefers-reduced-motion: reduce)").matches && "IntersectionObserver" in window)root.classList.add("anim");
const th=$("#theme"),ic=th.querySelector(".ic");let rot=0;
th.addEventListener("click",()=>{
  const dark=root.dataset.theme?root.dataset.theme==="dark":!matchMedia("(prefers-color-scheme: light)").matches;
  root.dataset.theme=dark?"light":"dark";
  try{localStorage.setItem("theme",root.dataset.theme)}catch(_){}
  root.classList.add("tt");setTimeout(()=>root.classList.remove("tt"),500);
  rot+=180;ic.style.transform="rotate("+rot+"deg)";
});

const prog=$("#prog"),hd=$("header");let tick=false;
const onScroll=()=>{if(tick)return;tick=true;requestAnimationFrame(()=>{const m=root.scrollHeight-innerHeight;prog.style.transform="scaleX("+(m>0?Math.min(scrollY/m,1):0)+")";hd.classList.toggle("sc",scrollY>20);tick=false})};
addEventListener("scroll",onScroll,{passive:true});onScroll();

// Keep the skills ticker to two identical groups for a seamless loop.
{
  const ticker=$(".skills-strip .track"),first=ticker&&ticker.querySelector("ul");
  if(ticker&&first){
    const build=()=>{
      ticker.querySelectorAll("ul+ul").forEach(u=>u.remove());
      const width=first.getBoundingClientRect().width;
      if(!width)return;
      const clone=first.cloneNode(true);
      clone.setAttribute("aria-hidden","true");
      clone.querySelectorAll("a,button,[tabindex]").forEach(el=>el.setAttribute("tabindex","-1"));
      ticker.appendChild(clone);
      ticker.style.setProperty("--ticker-duration",Math.max(28,width/42)+"s");
    };
    build();
    if(document.fonts&&document.fonts.ready)document.fonts.ready.then(build);
    let resizeTimer;
    addEventListener("resize",()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(build,180)});
  }
}

if(!("IntersectionObserver" in window))return;

// active link in the menu
const nav=$("nav"),links=[...nav.querySelectorAll("a")];
const map=new Map(links.map(a=>[a.getAttribute("href").slice(1),a]));
const so=new IntersectionObserver(es=>es.forEach(e=>{
  if(!e.isIntersecting)return;
  links.forEach(a=>{a.classList.remove("act");a.removeAttribute("aria-current")});
  const a=map.get(e.target.dataset.nav||e.target.id);if(!a)return;
  a.classList.add("act");a.setAttribute("aria-current","location");
  if(nav.scrollWidth>nav.clientWidth)nav.scrollTo({left:a.offsetLeft-(nav.clientWidth-a.offsetWidth)/2,behavior:"smooth"});
}),{rootMargin:"-40% 0px -55% 0px"});
map.forEach((a,id)=>{const sec=id==="top"?$(".hero"):document.getElementById(id);if(sec){if(id==="top")sec.dataset.nav="top";so.observe(sec)}});

if(!root.classList.contains("anim"))return;

// headline word by word
const h1=$(".hero h1"),words=h1.textContent.trim().split(/\s+/);
h1.setAttribute("aria-label",words.join(" "));
h1.innerHTML=words.map((w,i)=>'<span class="w" aria-hidden="true"><span style="--i:'+i+'">'+w+'</span></span>').join(" ");
document.querySelectorAll(".hero .wrap>div:first-child>*").forEach((el,i)=>el.style.setProperty("--n",i));

// reveal on scroll
const sel=".head,.row,.r,.plan,.cert,.how,.codewrap>div,.about>*,.contact>*,.note,.sub2";
const seen=new Map();
document.querySelectorAll(sel).forEach(el=>{
  const p=el.parentElement,i=seen.get(p)||0;seen.set(p,i+1);
  el.classList.add("rv");el.style.setProperty("--d",Math.min(i,6)*90+"ms");
});
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add("on");io.unobserve(e.target)}}),{threshold:.15,rootMargin:"0px 0px -6% 0px"});
document.querySelectorAll(".rv").forEach(el=>io.observe(el));

// code block watch its container because the block itself starts fully clipped
const pre=$("pre");pre.style.setProperty("--n",pre.textContent.split("\n").length);
new IntersectionObserver((es,o)=>{if(es[0].isIntersecting){pre.classList.add("on");o.disconnect()}},{threshold:.2}).observe(pre.parentElement);
})();
