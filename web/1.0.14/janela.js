(()=>{var C={lista:"recato-janela:acoes",acao:"recato-janela:acao"};var X=/^[A-Za-z0-9_-]{1,60}$/,Z=3e4;var P=t=>typeof t=="string"&&t.trim()?t.trim():"",m=t=>!!t&&typeof t=="object"&&!Array.isArray(t);function K(t){let e=String(t).replace(/[_-]+/g," ").trim();return e.charAt(0).toUpperCase()+e.slice(1)}function Q(t){if(t==null)return{type:"object",properties:{}};if(!m(t))return null;let e;try{e=JSON.parse(JSON.stringify(t))}catch{return null}return!m(e)||e.type!==void 0&&e.type!=="object"?null:{...e,type:"object",properties:m(e.properties)?e.properties:{}}}function A(t,e=()=>{}){let o=[],s=new Map;if(t==null)return{lista:o,executores:s};if(!m(t))return e("window.RecatoAcoes tem de ser um objeto {nome: a\xE7\xE3o} (window.RecatoActions must be an object {name: action})."),{lista:o,executores:s};for(let[a,r]of Object.entries(t)){if(!X.test(a)){e(`o nome da a\xE7\xE3o \xAB${a}\xBB s\xF3 pode ter letras sem acentos, algarismos, \xAB_\xBB e \xAB-\xBB, at\xE9 60 (the action name \xAB${a}\xBB may only have letters, digits, \xAB_\xBB and \xAB-\xBB, up to 60).`);continue}let n=m(r)?r.executar??r.run:null;if(typeof n!="function"){e(`a a\xE7\xE3o \xAB${a}\xBB precisa de executar, uma fun\xE7\xE3o (the action \xAB${a}\xBB needs run, a function).`);continue}let c=Q(r.parametros??r.parameters);if(!c){e(`os par\xE2metros da a\xE7\xE3o \xAB${a}\xBB t\xEAm de ser um JSON Schema de objeto (the parameters of \xAB${a}\xBB must be an object JSON Schema).`);continue}let p=P(r.titulo??r.title)||K(a);o.push({nome:a,titulo:p,descricao:P(r.descricao??r.description),parametros:c,soLeitura:r.soLeitura===!0||r.readOnly===!0}),s.set(a,n)}return{lista:o,executores:s}}function ee(t){let e;if(typeof t=="string")e=t;else if(t===void 0)e="";else try{e=JSON.stringify(t)??""}catch{e=String(t)}return{resultado:e.slice(0,Z),tamanho:e.length}}async function T(t,e){let o=typeof e?.nome=="string"?e.nome:"",s=t.lista.find(n=>n.nome===o),a=t.executores.get(o);if(!s||typeof a!="function")return{ok:!1,erro:"desconhecida"};if(!s.soLeitura&&e.confirmada!==!0)return{ok:!1,erro:"sem_confirmacao"};let r=m(e.argumentos)?e.argumentos:{};try{return{ok:!0,...ee(await a(r))}}catch(n){return{ok:!1,erro:"falhou",mensagem:String(n?.message??n??"").slice(0,500)}}}var te=/^#[0-9a-f]{6}$/i,ae="#161616",U="#0c0c0c",I="#ffffff",R=t=>typeof t=="string"&&te.test(t)?t:ae;function D(t){let e=[1,3,5].map(o=>Number.parseInt(t.slice(o,o+2),16)/255).map(o=>o<=.03928?o/12.92:((o+.055)/1.055)**2.4);return .2126*e[0]+.7152*e[1]+.0722*e[2]}var J=(t,e)=>(Math.max(t,e)+.05)/(Math.min(t,e)+.05);function B(t){let e=D(R(t));return J(e,D(U))>=J(e,D(I))?U:I}var G="recato-janela:passe",oe="recato-janela:fechar",re={abrir:["Abrir o assistente","Open the assistant"],fechar:["Fechar o assistente","Close the assistant"],titulo:["Assistente","Assistant"],a_abrir:["A abrir o assistente\u2026","Opening the assistant\u2026"],erro:["N\xE3o foi poss\xEDvel abrir o assistente.","Could not open the assistant."]},ne=`
:host {
  --cor: #161616;
  --sobre-cor: #ffffff;
  --recato-topo: 0px;
}

.janela-recato,
.janela-recato * {
  box-sizing: border-box;
}

.janela-recato {
  position: fixed;
  right: 24px;
  bottom: 24px;
  z-index: 2147483647;
  width: 56px;
  height: 56px;
  color: #d0d0cc;
  font: 16px/1.45 system-ui, sans-serif;
  color-scheme: dark;
}

.janela-recato.esquerda {
  right: auto;
  left: 24px;
}

/* Na barra, o elemento de topo \xE9 apenas uma \xE2ncora sem \xE1rea clic\xE1vel.
   O painel \xE9 posicionado em rela\xE7\xE3o ao ecr\xE3, nunca sobre a barra medida. */
.janela-recato.na-barra,
.janela-recato.na-barra.esquerda {
  top: 0;
  right: 0;
  bottom: auto;
  left: auto;
  width: 0;
  height: 0;
}

.botao {
  display: grid;
  place-items: center;
  width: 56px;
  height: 56px;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: var(--cor);
  color: var(--sobre-cor);
  box-shadow: 0 5px 18px rgba(0, 0, 0, .24), 0 1px 4px rgba(0, 0, 0, .18);
  cursor: pointer;
  touch-action: manipulation;
  transition: transform 140ms ease, box-shadow 140ms ease;
}

.botao svg {
  display: block;
}

.botao .fechar,
.botao[aria-expanded="true"] .conversa {
  display: none;
}

.botao[aria-expanded="true"] .fechar {
  display: block;
}

.botao:active {
  transform: scale(.96);
}

.botao:focus-visible {
  outline: 3px solid #ffffff;
  outline-offset: 3px;
  box-shadow: 0 0 0 6px #151515, 0 5px 18px rgba(0, 0, 0, .24);
}

.painel {
  position: absolute;
  right: 0;
  bottom: calc(100% + 12px);
  display: flex;
  width: min(400px, calc(100vw - 32px));
  height: min(640px, calc(100vh - 120px));
  height: min(640px, calc(100dvh - 120px));
  max-height: calc(100vh - 120px);
  max-height: calc(100dvh - 120px);
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, .16);
  border-radius: 18px;
  background: #0c0c0c;
  box-shadow: 0 24px 64px rgba(20, 27, 60, .24),
              0 4px 16px rgba(20, 27, 60, .10);
  transform: translateY(8px) scale(.98);
  transform-origin: bottom right;
  visibility: hidden;
  opacity: 0;
  pointer-events: none;
  transition: opacity 140ms ease-in, transform 140ms ease-in,
              visibility 0s linear 140ms;
}

.esquerda .painel {
  right: auto;
  left: 0;
  transform-origin: bottom left;
}

/* O cart\xE3o da Forsnaps: \xE0 direita, por baixo da barra e sobre a app. */
.janela-recato.na-barra .painel {
  position: fixed;
  top: calc(var(--recato-topo, 0px) + 12px);
  right: 16px;
  bottom: 16px;
  left: auto;
  width: 440px;
  min-width: 360px;
  max-width: min(640px, calc(100vw - 32px));
  height: auto;
  max-height: none;
  border: 1px solid rgba(255, 255, 255, .16);
  border-radius: 18px;
  transform: translateX(12px) scale(.98);
  transform-origin: top right;
}

.botao[aria-expanded="true"] + .painel,
.janela-recato.aberta .painel {
  transform: none;
  visibility: visible;
  opacity: 1;
  pointer-events: auto;
  transition: opacity 180ms ease-out, transform 180ms ease-out,
              visibility 0s;
}

.painel iframe {
  display: block;
  flex: 1;
  width: 100%;
  height: 100%;
  min-height: 0;
  border: 0;
  background: #0c0c0c;
}

.painel iframe:focus-visible {
  outline: 2px solid #f3f3f0;
  outline-offset: -2px;
}

.a-abrir iframe,
.erro iframe {
  display: none;
}

.mensagem-painel {
  width: 100%;
  max-width: 300px;
  margin: auto;
  padding: 24px;
  color: #d0d0cc;
  text-align: center;
  overflow-wrap: anywhere;
}

.mensagem-painel p {
  margin: 12px 0 0;
}

.espera {
  display: block;
  width: 24px;
  height: 24px;
  margin: 0 auto;
  border: 2px solid #3a3a3a;
  border-top-color: #f3f3f0;
  border-radius: 50%;
  animation: recato-girar 700ms linear infinite;
}

.painel.erro {
  border-color: rgba(255, 155, 138, .45);
}

.painel.erro .mensagem-painel {
  color: #ff9b8a;
}

.painel.erro .mensagem-painel p {
  margin-top: 0;
}

@keyframes recato-girar {
  to { transform: rotate(360deg); }
}

@media (max-width: 640px) {
  .janela-recato:not(.na-barra) {
    right: max(16px, env(safe-area-inset-right));
    bottom: max(16px, env(safe-area-inset-bottom));
  }

  .janela-recato:not(.na-barra).esquerda {
    right: auto;
    left: max(16px, env(safe-area-inset-left));
  }

  .janela-recato:not(.na-barra) .botao[aria-expanded="true"] {
    display: none;
  }

  .janela-recato:not(.na-barra) .painel {
    position: fixed;
    inset: 0;
    width: 100vw;
    height: 100vh;
    height: 100dvh;
    max-width: none;
    max-height: none;
    border: 0;
    border-radius: 0;
    box-shadow: none;
    transform: translateY(12px);
  }

  .janela-recato:not(.na-barra).aberta .painel {
    transform: none;
  }

  /* Ecr\xE3 inteiro apenas abaixo da barra: esta continua vis\xEDvel e utiliz\xE1vel. */
  .janela-recato.na-barra .painel {
    top: var(--recato-topo, 0px);
    right: 0;
    bottom: 0;
    left: 0;
    width: auto;
    min-width: 0;
    max-width: none;
    height: auto;
    max-height: none;
    border: 0;
    border-top: 1px solid rgba(127, 127, 127, .35);
    border-radius: 0;
    box-shadow: none;
    transform: translateY(16px);
    transform-origin: bottom center;
  }

  .janela-recato.na-barra.aberta .painel {
    transform: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .botao,
  .painel {
    transition: none;
  }

  .espera {
    animation: none;
  }
}
`,se='<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g class="conversa"><path d="M20 15a3 3 0 0 1-3 3H9l-5 3V6a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3z"/><path d="M8 9h8M8 13h5"/></g><g class="fechar"><path d="M7 7l10 10M17 7 7 17"/></g></svg>';function ie(t,e){let o=t?.dataset||{},s=o.passe||o.pass;if(!t?.src||!s)return null;let a,r;try{if(a=new URL(t.src).origin,r=new URL(s,e.baseURI),r.origin!==new URL(e.baseURI).origin)return null}catch{return null}let n=o.lingua||o.language||e.documentElement?.lang||globalThis.navigator?.language||"pt";return{origem:a,passe:r.href,pt:/^pt\b/i.test(n),cor:R(o.cor||o.color),esquerda:o.posicao==="esquerda"||o.position==="left",botao:String(o.botao||o.button||"").trim()}}function ce(t,e){let o=new URLSearchParams({sessao:e.sessao,carteiro:e.carteiro,prazo:String(e.prazo)});return e.lingua&&o.set("lingua",e.lingua),`${t}/#${o}`}async function F(t,e,o=(...s)=>fetch(...s)){let s=await o(t,{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({lingua:e,language:e})});if(!s.ok)throw new Error(`passe: HTTP ${s.status}`);let a=await s.json()||{},r=a.sessao??a.session,n=a.carteiro??a.server,c=Number(a.prazo??a.expires_in),p=a.lingua??a.language;if(typeof r!="string"||typeof n!="string"||!(c>0))throw new Error("passe: a resposta n\xE3o traz um passe");return{sessao:r,carteiro:n,prazo:c,...typeof p=="string"?{lingua:p}:{}}}async function pe(t,{iframe:e,origem:o,fechar:s,passeNovo:a,acoes:r=()=>A(null)}){if(!e||t.source!==e.contentWindow||t.origin!==o)return!1;let n=t.data||{};if(n.tipo===oe)return s(),!0;let c=()=>{try{return r()}catch{return A(null)}};if(n.tipo===C.lista)return e.contentWindow?.postMessage({tipo:n.tipo,numero:n.numero,acoes:c().lista},o),!0;if(n.tipo===C.acao){let p=await T(c(),n);return e.contentWindow?.postMessage({tipo:n.tipo,numero:n.numero,...p},o),!0}if(n.tipo!==G)return!1;try{let p=await a();e.contentWindow.postMessage({tipo:G,numero:n.numero,...p},o)}catch{}return!0}function le(t){let e=t.closest?.("header, nav")||t;return Math.max(0,Math.ceil(e.getBoundingClientRect().bottom))}function ue(t,e){return(t.composedPath?.()||[]).find(s=>typeof s?.matches=="function"&&s.matches(e))||null}function H({janela:t=globalThis,documento:e=globalThis.document,script:o,pedir:s}={}){let a=ie(o,e);if(!a)return t.console?.warn?.("Recato: o carregador da janela precisa de data-passe, um endere\xE7o da pr\xF3pria app (the widget loader needs data-pass, an address on the same app)."),null;let r=i=>re[i][a.pt?0:1],n=a.pt?"pt-PT":"en-GB",c=e.createElement("div");c.setAttribute("data-recato-janela",""),c.style.setProperty("--cor",a.cor),c.style.setProperty("--sobre-cor",B(a.cor));let p=c.attachShadow({mode:"closed"});p.innerHTML=`<style>${ne}</style><div class="janela-recato${a.esquerda?" esquerda":""}"><button type="button" class="botao" aria-expanded="false" aria-controls="painel-recato">${se}</button><section class="painel" id="painel-recato" role="dialog"></section></div>`;let b=p.querySelector(".janela-recato"),d=p.querySelector(".botao"),f=p.querySelector(".painel");d.setAttribute("aria-label",r("abrir")),f.setAttribute("aria-label",r("titulo"));let l=null,w=!1,u=!1,h=!1,S=null,N=()=>S?.isConnected?S:e.querySelector(a.botao),j=()=>{let i=h?N():null;i&&c.style.setProperty("--recato-topo",`${le(i)}px`)},v=0,k=()=>{!u||v||(v=t.requestAnimationFrame(()=>{v=0,j()}))};function O(i,y){if(f.classList.remove("a-abrir","erro"),f.querySelector(".mensagem-painel")?.remove(),!i)return;f.classList.add(i);let g=e.createElement("div");if(g.className="mensagem-painel",g.setAttribute("role",i==="erro"?"alert":"status"),i==="a-abrir"){let _=e.createElement("span");_.className="espera",_.setAttribute("aria-hidden","true"),g.append(_)}let $=e.createElement("p");$.textContent=y,g.append($),f.prepend(g)}async function W(){w=!0,O("a-abrir",r("a_abrir"));try{let i=await F(a.passe,n,s);l=e.createElement("iframe"),l.title=r("titulo"),l.referrerPolicy="origin",l.addEventListener("load",()=>{O(null),u&&l?.focus({preventScroll:!0})},{once:!0}),l.src=ce(a.origem,i),f.append(l)}catch{l?.remove(),l=null,O("erro",r("erro"))}finally{w=!1}}function E(){if(h){for(let i of e.querySelectorAll(a.botao))i.setAttribute("aria-expanded",String(u));return}d.setAttribute("aria-expanded",String(u)),d.setAttribute("aria-label",r(u?"fechar":"abrir"))}function q(){u||(j(),u=!0,b.classList.add("aberta"),E(),!l&&!w&&W(),l?.focus({preventScroll:!0}))}function x(){u&&(u=!1,b.classList.remove("aberta"),E(),(h?N():d)?.focus({preventScroll:!0}))}let M=()=>u?x():q();d.addEventListener("click",M),t.addEventListener("keydown",i=>{i.key!=="Escape"||!u||(i.preventDefault(),x())},!0);let z=new Set,Y=i=>{z.has(i)||(z.add(i),t.console?.warn?.(`Recato: ${i}`))},V=()=>A(t.RecatoAcoes??t.RecatoActions,Y);t.addEventListener("message",i=>pe(i,{iframe:l,origem:a.origem,fechar:x,passeNovo:()=>F(a.passe,n,s),acoes:V}));let L=()=>{if(a.botao)try{e.querySelector(a.botao),h=!0}catch{t.console?.warn?.(`Recato: o data-botao \xAB${a.botao}\xBB n\xE3o \xE9 um seletor CSS; fica o bot\xE3o no canto (data-button \xAB${a.botao}\xBB is not a CSS selector; using the corner button).`)}h&&(b.classList.add("na-barra"),b.classList.remove("esquerda"),d.remove(),E(),e.addEventListener("click",i=>{let y=ue(i,a.botao);y&&(S=y,M())},!0),t.addEventListener("resize",k),t.addEventListener("scroll",k,{capture:!0,passive:!0})),e.body.append(c)};return e.body?L():e.addEventListener("DOMContentLoaded",L,{once:!0}),{abrir:q,fechar:x}}globalThis.RecatoJanela||(globalThis.RecatoJanela=H({script:document.currentScript})||void 0);})();
