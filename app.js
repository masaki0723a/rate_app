(() => {

const ENDPOINT = "https://open.er-api.com/v6/latest/USD";
const LS_KEY = "fx_app_state_v6";

const DEFAULT_ROWS = [
 {code:"USD",value:""},
 {code:"THB",value:""},
 {code:"VND",value:""},
 {code:"JPY",value:""}
];

const dn = new Intl.DisplayNames(["ja"],{type:"currency"});

function currencyName(code){
 return dn.of(code) || code;
}

function formatAmount(code,x){

 if(!isFinite(x) || x===0) return "";

 if(code==="JPY"||code==="VND") return Math.round(x).toString();

 if(x>=100) return x.toFixed(2);
 if(x>=1) return x.toFixed(4);

 return x.toPrecision(6);
}

function parseNumber(v){
 const n = Number((v||"").replace(/[,\s]/g,""));
 return Number.isFinite(n) ? n : NaN;
}

function load(){
 try{
  return JSON.parse(localStorage.getItem(LS_KEY));
 }catch{
  return null;
 }
}

function save(){
 localStorage.setItem(LS_KEY,JSON.stringify(state));
}

async function fetchRates(){
 const r = await fetch(ENDPOINT);
 const j = await r.json();

 return {
  fetched:new Date().toISOString(),
  rates:j.rates
 };
}

const $rows = document.getElementById("rows");
const $status = document.getElementById("status");
const $refresh = document.getElementById("btnRefresh");

const $modal = document.getElementById("curModal");
const $curList = document.getElementById("curList");
const $curSearch = document.getElementById("curSearch");
const $btnModalClose = document.getElementById("btnModalClose");

let state = load() || {rows:DEFAULT_ROWS,cache:null,favorites:[]};
if(!state.favorites) state.favorites = [];

let active = 0;
let modalTarget = 0;
let isProgram = false;

function setStatus(t){
 $status.textContent = t;
}

function getCodes(){

 const rates = state.cache?.rates;

 if(!rates) return ["USD","JPY","THB","VND","EUR"];

 return Object.keys(rates).sort();
}

function render(){

 $rows.innerHTML="";

 state.rows.forEach((r,i)=>{

  const row=document.createElement("div");
  row.className="row";

  const left=document.createElement("div");
  left.className="box";

  const btn=document.createElement("button");
  btn.className="currencyBtn";

  const name=document.createElement("div");
  name.className="name";
  name.textContent=currencyName(r.code);

  const code=document.createElement("div");
  code.className="code";
  code.textContent=r.code;

  btn.appendChild(name);
  btn.appendChild(code);

  btn.addEventListener("click",()=>{
   modalTarget=i;
   openModal();
  });

  left.appendChild(btn);

  const right=document.createElement("div");
  right.className="box";

  const input=document.createElement("input");
  input.inputMode="decimal";
  input.placeholder="0";
  input.value=r.value || "";

  input.addEventListener("focus",()=>{
   active=i;
  });
  input.addEventListener("click",()=>{
input.select();
});

  input.addEventListener("input",()=>{

   if(isProgram) return;

   active=i;

   state.rows[i].value=input.value;

   save();

   sync();
  });

  right.appendChild(input);

  row.appendChild(left);
  row.appendChild(right);

  $rows.appendChild(row);

 });
}

function sync(){

 if(!state.cache) return;

 const rates = state.cache.rates;

 const base = state.rows[active];

 const v = parseNumber(base.value);

 if(!Number.isFinite(v)) return;

 const usd = v / rates[base.code];

 const inputs=$rows.querySelectorAll("input");

 isProgram=true;

 for(let i=0;i<state.rows.length;i++){

  if(i===active) continue;

  const row = state.rows[i];

  const val = usd * rates[row.code];

  const out = formatAmount(row.code,val);

  row.value = out;
  inputs[i].value = out;
 }

 save();

 isProgram=false;
}

async function refresh(){

 setStatus("取得中…");

 try{

  state.cache = await fetchRates();

  save();

  sync();

  setStatus("レート更新");

 }
 catch{

  setStatus("取得失敗");
 }
}

function openModal(){

 $curSearch.value="";
 buildList("");

 $modal.style.display="flex";

 setTimeout(()=> $curSearch.focus(),0);
}

function closeModal(){

 $modal.style.display="none";

 $curSearch.value="";
 buildList("");
}

function buildList(query){

 const q=(query||"").toLowerCase();
 const codes=getCodes();

 const fav = state.favorites || [];

 const favCodes = codes.filter(c=>fav.includes(c));
 const otherCodes = codes.filter(c=>!fav.includes(c));

 const ordered = [...favCodes, ...otherCodes];

 $curList.innerHTML="";

 ordered.forEach(code=>{

  if(q && !code.toLowerCase().includes(q) &&
     !currencyName(code).toLowerCase().includes(q)) return;

  const item=document.createElement("div");
  item.className="item";

  const left=document.createElement("div");
  left.className="itemLeft";

  const nm=document.createElement("div");
  nm.className="itemName";
  nm.textContent=currencyName(code);

  const cd=document.createElement("div");
  cd.className="itemCode";
  cd.textContent=code;

  left.appendChild(nm);
  left.appendChild(cd);

  const star=document.createElement("button");
  star.className="star";
  star.textContent = fav.includes(code) ? "★" : "☆";

  star.addEventListener("click",(e)=>{
   e.stopPropagation();
   toggleFavorite(code);
  });

  item.appendChild(left);
  item.appendChild(star);

  item.addEventListener("click",()=>{

   state.rows[modalTarget].code=code;
   active=modalTarget;

   save();
   closeModal();
   render();
   sync();

  });

  $curList.appendChild(item);

 });

}

function toggleFavorite(code){

 const i = state.favorites.indexOf(code);

 if(i>=0){
  state.favorites.splice(i,1);
 }else{
  state.favorites.push(code);
 }

 save();
 buildList($curSearch.value);

}

$curSearch.addEventListener("input",()=>{
 buildList($curSearch.value);
});

$btnModalClose.addEventListener("click",closeModal);

$modal.addEventListener("click",(e)=>{
 if(e.target===$modal) closeModal();
});

$refresh.addEventListener("click",refresh);

render();

if(!state.cache) refresh();

})();

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js");
}