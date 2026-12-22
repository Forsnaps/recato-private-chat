(()=>{var R={lista:"recato-janela:acoes",acao:"recato-janela:acao"};var K=/^[A-Za-z0-9_-]{1,60}$/;var U=2;var T=a=>typeof a=="string"&&a.trim()?a.trim():"",h=a=>!!a&&typeof a=="object"&&!Array.isArray(a);function Q(a){let e=String(a).replace(/[_-]+/g," ").trim();return e.charAt(0).toUpperCase()+e.slice(1)}function ee(a){if(a==null)return{type:"object",properties:{}};if(!h(a))return null;let e;try{e=JSON.parse(JSON.stringify(a))}catch{return null}return!h(e)||e.type!==void 0&&e.type!=="object"?null:{...e,type:"object",properties:h(e.properties)?e.properties:{}}}function A(a,e=()=>{}){let o=[],s=new Map;if(a==null)return{lista:o,executores:s};if(!h(a))return e("window.RecatoAcoes tem de ser um objeto {nome: a\xE7\xE3o} (window.RecatoActions must be an object {name: action})."),{lista:o,executores:s};for(let[t,r]of Object.entries(a)){if(!K.test(t)){e(`o nome da a\xE7\xE3o \xAB${t}\xBB s\xF3 pode ter letras sem acentos, algarismos, \xAB_\xBB e \xAB-\xBB, at\xE9 60 (the action name \xAB${t}\xBB may only have letters, digits, \xAB_\xBB and \xAB-\xBB, up to 60).`);continue}let i=h(r)?r.executar??r.run:null;if(typeof i!="function"){e(`a a\xE7\xE3o \xAB${t}\xBB precisa de executar, uma fun\xE7\xE3o (the action \xAB${t}\xBB needs run, a function).`);continue}let d=ee(r.parametros??r.parameters);if(!d){e(`os par\xE2metros da a\xE7\xE3o \xAB${t}\xBB t\xEAm de ser um JSON Schema de objeto (the parameters of \xAB${t}\xBB must be an object JSON Schema).`);continue}let p=T(r.titulo??r.title)||Q(t);o.push({nome:t,titulo:p,descricao:T(r.descricao??r.description),parametros:d,soLeitura:r.soLeitura===!0||r.readOnly===!0}),s.set(t,i)}return{lista:o,executores:s}}var he=new RegExp("\\b(?:mud|alter|cri[aeo]|apag|elimin|marc|regist|adicion|acrescent|atualiz|actualiz|ponh|p[o\xF5]e\\b|coloc|troc|defin|grav|renome|change|create|update|add|delete|remove|set|mark|put|rename|save|register|book|schedule)","i"),ge=new RegExp("\\b(?:feit[oa]s?|fiz|criei|alterei|mudei|a(?:c)?tualizei|apaguei|eliminei|marquei|gravei|registei|adicionei|acrescentei|coloquei|troquei|defini|passou (?:de|a|para)|passa(?:m)? a ser|(?:foi|foram|est\xE1|est\xE3o|ficou|ficaram) (?:criad|alterad|a(?:c)?tualizad|mudad|gravad|registad|apagad|eliminad|marcad|adicionad|acrescentad|trocad|definid|feit)\\w*|done|i(?: have|'ve)? (?:created|changed|updated|added|deleted|removed|saved|set|marked|renamed|registered|booked|scheduled)|(?:has|have) been (?:created|changed|updated|added|deleted|removed|saved|set|marked|renamed|registered|booked|scheduled))\\b","i");function ae(a){let e;if(typeof a=="string")e=a;else if(a===void 0)e="";else try{e=JSON.stringify(a)??""}catch{e=String(a)}return{resultado:e,tamanho:e.length}}async function I(a,e){let o=typeof e?.nome=="string"?e.nome:"",s=a.lista.find(i=>i.nome===o),t=a.executores.get(o);if(!s||typeof t!="function")return{ok:!1,erro:"desconhecida"};if(!s.soLeitura&&e.confirmada!==!0)return{ok:!1,erro:"sem_confirmacao"};let r=h(e.argumentos)?e.argumentos:{};try{return{ok:!0,...ae(await t(r))}}catch(i){return{ok:!1,erro:"falhou",mensagem:String(i?.message??i??"")}}}var te=/^#[0-9a-f]{6}$/i,oe="#161616",J="#0c0c0c",B="#ffffff",$=a=>typeof a=="string"&&te.test(a)?a:oe;function N(a){let e=[1,3,5].map(o=>Number.parseInt(a.slice(o,o+2),16)/255).map(o=>o<=.03928?o/12.92:((o+.055)/1.055)**2.4);return .2126*e[0]+.7152*e[1]+.0722*e[2]}var G=(a,e)=>(Math.max(a,e)+.05)/(Math.min(a,e)+.05);function F(a){let e=N($(a));return G(e,N(J))>=G(e,N(B))?J:B}var re=a=>a?.status===402?"sem_saldo":a?.status===403&&(a?.motivo==="setor"||a?.motivo==="sector")?"sem_setor":"erro",V="recato-janela:passe",ne="recato-janela:fechar",se={abrir:["Abrir o assistente","Open the assistant"],fechar:["Fechar o assistente","Close the assistant"],titulo:["Assistente","Assistant"],a_abrir:["A abrir o assistente\u2026","Opening the assistant\u2026"],erro:["N\xE3o foi poss\xEDvel abrir o assistente.","Could not open the assistant."],sem_saldo:["O assistente n\xE3o est\xE1 dispon\xEDvel: a\xA0conta n\xE3o tem saldo.","The assistant isn't available: the account has no balance left."],sem_setor:["O assistente n\xE3o est\xE1 dispon\xEDvel: o Recato completo s\xF3 existe nas contas dos particulares e nas do setor Programa\xE7\xE3o.","The assistant isn't available: the full Recato only exists in individuals' accounts and in accounts in the Programming sector."]},ie=`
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
`,ce='<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g class="conversa"><path d="M20 15a3 3 0 0 1-3 3H9l-5 3V6a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3z"/><path d="M8 9h8M8 13h5"/></g><g class="fechar"><path d="M7 7l10 10M17 7 7 17"/></g></svg>';function de(a,e){let o=a?.dataset||{},s=o.passe||o.pass;if(!a?.src||!s)return null;let t,r;try{if(t=new URL(a.src).origin,r=new URL(s,e.baseURI),r.origin!==new URL(e.baseURI).origin)return null}catch{return null}let i=o.lingua||o.language||e.documentElement?.lang||globalThis.navigator?.language||"pt";return{origem:t,passe:r.href,pt:/^pt\b/i.test(i),cor:$(o.cor||o.color),esquerda:o.posicao==="esquerda"||o.position==="left",botao:String(o.botao||o.button||"").trim()}}function pe(a,e){let o=new URLSearchParams({sessao:e.sessao,carteiro:e.carteiro,prazo:String(e.prazo)});return e.lingua&&o.set("lingua",e.lingua),o.set("carregador",String(U)),`${a}/#${o}`}function le(a){if(typeof a!="string")return"";try{let e=new URL(a),o=["localhost","127.0.0.1"].includes(e.hostname);return e.protocol==="https:"||e.protocol==="http:"&&o?e.href:""}catch{return""}}async function W(a,e,o=(...s)=>fetch(...s)){let s=await o(a,{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({lingua:e,language:e})});if(!s.ok){let l;try{let c=await s.json();l=c?.erro??c?.error}catch{l=void 0}throw Object.assign(new Error(`passe: HTTP ${s.status}`),{status:s.status,...typeof l=="string"?{motivo:l}:{}})}let t=await s.json()||{},r=le(t.entrada??t.entry),i=t.lingua??t.language;if(r)return{entrada:r,...typeof i=="string"?{lingua:i}:{}};let d=t.sessao??t.session,p=t.carteiro??t.server,m=Number(t.prazo??t.expires_in),f=t.lingua??t.language;if(typeof d!="string"||typeof p!="string"||!(m>0))throw new Error("passe: a resposta n\xE3o traz um passe");return{sessao:d,carteiro:p,prazo:m,...typeof f=="string"?{lingua:f}:{}}}async function ue(a,{iframe:e,origem:o,fechar:s,passeNovo:t,acoes:r=()=>A(null)}){if(!e||a.source!==e.contentWindow||a.origin!==o)return!1;let i=a.data||{};if(i.tipo===ne)return s(),!0;let d=()=>{try{return r()}catch{return A(null)}};if(i.tipo===R.lista)return e.contentWindow?.postMessage({tipo:i.tipo,numero:i.numero,acoes:d().lista},o),!0;if(i.tipo===R.acao){let p=await I(d(),i);return e.contentWindow?.postMessage({tipo:i.tipo,numero:i.numero,...p},o),!0}if(i.tipo!==V)return!1;try{let p=await t();e.contentWindow.postMessage({tipo:V,numero:i.numero,...p},o)}catch{}return!0}function fe(a){let e=a.closest?.("header, nav")||a;return Math.max(0,Math.ceil(e.getBoundingClientRect().bottom))}function me(a,e){return(a.composedPath?.()||[]).find(s=>typeof s?.matches=="function"&&s.matches(e))||null}function H({janela:a=globalThis,documento:e=globalThis.document,script:o,pedir:s}={}){let t=de(o,e);if(!t)return a.console?.warn?.("Recato: o carregador da janela precisa de data-passe, um endere\xE7o da pr\xF3pria app (the widget loader needs data-pass, an address on the same app)."),null;let r=n=>se[n][t.pt?0:1],i=t.pt?"pt-PT":"en-GB",d=e.createElement("div");d.setAttribute("data-recato-janela",""),d.style.setProperty("--cor",t.cor),d.style.setProperty("--sobre-cor",F(t.cor));let p=d.attachShadow({mode:"closed"});p.innerHTML=`<style>${ie}</style><div class="janela-recato${t.esquerda?" esquerda":""}"><button type="button" class="botao" aria-expanded="false" aria-controls="painel-recato">${ce}</button><section class="painel" id="painel-recato" role="dialog"></section></div>`;let m=p.querySelector(".janela-recato"),f=p.querySelector(".botao"),l=p.querySelector(".painel");f.setAttribute("aria-label",r("abrir")),l.setAttribute("aria-label",r("titulo"));let c=null,w=t.origem,v=!1,u=!1,g=!1,S=null,C=()=>S?.isConnected?S:e.querySelector(t.botao),z=()=>{let n=g?C():null;n&&d.style.setProperty("--recato-topo",`${fe(n)}px`)},O=0,k=()=>{!u||O||(O=a.requestAnimationFrame(()=>{O=0,z()}))};function _(n,y){if(l.classList.remove("a-abrir","erro"),l.querySelector(".mensagem-painel")?.remove(),!n)return;l.classList.add(n);let b=e.createElement("div");if(b.className="mensagem-painel",b.setAttribute("role",n==="erro"?"alert":"status"),n==="a-abrir"){let D=e.createElement("span");D.className="espera",D.setAttribute("aria-hidden","true"),b.append(D)}let P=e.createElement("p");P.textContent=y,b.append(P),l.prepend(b)}async function Y(){v=!0,_("a-abrir",r("a_abrir"));try{let n=await W(t.passe,i,s);c=e.createElement("iframe"),c.title=r("titulo"),c.referrerPolicy="origin",c.addEventListener("load",()=>{_(null),u&&c?.focus({preventScroll:!0})},{once:!0}),n.entrada?(w=new URL(n.entrada).origin,c.allow="microphone; clipboard-write",c.src=n.entrada):(w=t.origem,c.src=pe(t.origem,n)),l.append(c)}catch(n){c?.remove(),c=null,_("erro",r(re(n)))}finally{v=!1}}function E(){if(g){for(let n of e.querySelectorAll(t.botao))n.setAttribute("aria-expanded",String(u));return}f.setAttribute("aria-expanded",String(u)),f.setAttribute("aria-label",r(u?"fechar":"abrir"))}function q(){u||(z(),u=!0,m.classList.add("aberta"),E(),!c&&!v&&Y(),c?.focus({preventScroll:!0}))}function x(){u&&(u=!1,m.classList.remove("aberta"),E(),(g?C():f)?.focus({preventScroll:!0}))}let j=()=>u?x():q();f.addEventListener("click",j),a.addEventListener("keydown",n=>{n.key!=="Escape"||!u||(n.preventDefault(),x())},!0);let M=new Set,X=n=>{M.has(n)||(M.add(n),a.console?.warn?.(`Recato: ${n}`))},Z=()=>A(a.RecatoAcoes??a.RecatoActions,X);a.addEventListener("message",n=>ue(n,{iframe:c,origem:w,fechar:x,passeNovo:()=>W(t.passe,i,s),acoes:Z}));let L=()=>{if(t.botao)try{e.querySelector(t.botao),g=!0}catch{a.console?.warn?.(`Recato: o data-botao \xAB${t.botao}\xBB n\xE3o \xE9 um seletor CSS; fica o bot\xE3o no canto (data-button \xAB${t.botao}\xBB is not a CSS selector; using the corner button).`)}g&&(m.classList.add("na-barra"),m.classList.remove("esquerda"),f.remove(),E(),e.addEventListener("click",n=>{let y=me(n,t.botao);y&&(S=y,j())},!0),a.addEventListener("resize",k),a.addEventListener("scroll",k,{capture:!0,passive:!0})),e.body.append(d)};return e.body?L():e.addEventListener("DOMContentLoaded",L,{once:!0}),{abrir:q,fechar:x}}globalThis.RecatoJanela||(globalThis.RecatoJanela=H({script:document.currentScript})||void 0);})();
