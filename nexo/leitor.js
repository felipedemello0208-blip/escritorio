// Lê a guia dentro do celular (pdf.js, Mozilla, licença Apache 2.0). Nada é enviado para fora.
let motor;
const MESES=['JAN','FEV','MAR','ABR','MAI','JUN','JUL','AGO','SET','OUT','NOV','DEZ'],VALOR=/(?<![\d.,])\d{1,3}(?:\.\d{3})*,\d{2}(?!\d)/;
const semAc=t=>t.toUpperCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,''),brl=t=>+t.replace(/\./g,'').replace(',','.');
const TIPOS=[['Documento','Relatório de situação fiscal',/INFORMACOES DE APOIO PARA EMISSAO DE CERTIDAO/],['Documento','Recibo do PGDAS-D',/RECIBO DE ENTREGA DA APURACAO NO PGDAS/],['Documento','Declaração do PGDAS-D',/PROGRAMA GERADOR DO DOCUMENTO DE ARRECADACAO.{0,40}DECLARATORIO/],['Documento','Recibo de parcelamento',/RECIBO DA NEGOCIACAO/],['Nota fiscal','NFS-e',/DANFSE|DOCUMENTO AUXILIAR DA NFS|NOTA FISCAL (ELETRONICA )?DE SERVICO/],['Certidão','CNDT',/CERTIDAO (NEGATIVA|POSITIVA).{0,40}DEBITOS TRABALHISTAS/],['Certidão','CRF do FGTS',/CERTIFICADO DE REGULARIDADE DO FGTS/],['Certidão','CND Federal',/CERTIDAO.{0,150}(TRIBUTOS FEDERAIS|DIVIDA ATIVA DA UNIAO)/],['Certidão','CND Estadual',/CERTIDAO.{0,100}(ESTADUAL|ESTADO DO)/],['Certidão','CND Municipal',/CERTIDAO.{0,100}(MUNICIPAL|MUNICIPIO|PREFEITURA)/],
 ['DAS','',/DOCUMENTO DE ARRECADACAO DO (SIMPLES NACIONAL|MEI)|\bDAS[- ]MEI\b|\bPGMEI\b/],['FGTS','',/GUIA (DO|DE RECOLHIMENTO DO) FGTS|FGTS DIGITAL/],['INSS','',/GUIA DA PREVIDENCIA SOCIAL/],['DARF','',/DOCUMENTO DE ARRECADACAO DE RECEITAS FEDERAIS/],['ISS','',/\bISS(QN)?\b|IMPOSTO SOBRE SERVICOS/],['ICMS','',/\bICMS\b/],['Documento','IPTU',/\bIPTU\b|IMPOSTO PREDIAL/],['Documento','Boleto',/\d{5}\.\d{5} \d{5}\.\d{6} \d{5}\.\d{6} \d \d{14}/]];
// Junta as letras da página em quadros com posição, para achar o valor embaixo ou ao lado do título, como na guia.
async function quadros(b){
 motor??=import('./pdf.js').then(m=>{m.GlobalWorkerOptions.workerSrc=new URL('pdf-motor.js',document.baseURI).href;return m});
 const tarefa=(await motor).getDocument({data:new Uint8Array(b.slice(0)),isEvalSupported:false,useSystemFonts:true}),d=await tarefa.promise,out=[];
 try{for(let p=1;p<=Math.min(d.numPages,5);p++){const it=(await(await d.getPage(p)).getTextContent()).items.filter(i=>i.str?.trim()).map(i=>({t:i.str,x:i.transform[4],y:-i.transform[5]+p*5000,w:i.width,h:Math.abs(i.transform[3])||i.height||8}));
  const ls=[];for(const i of it.sort((a,b)=>a.y-b.y)){const l=ls.at(-1);l&&Math.abs(l.y-i.y)<Math.max(2,i.h*.4)?l.i.push(i):ls.push({y:i.y,i:[i]})}
  for(const l of ls){let q;for(const i of l.i.sort((a,b)=>a.x-b.x)){const v=q&&i.x-q.x1;if(q&&v<i.h*1.1){q.t+=(v>i.h*.15&&!q.t.endsWith(' ')&&!i.t.startsWith(' ')?' ':'')+i.t;q.x1=i.x+i.w}else out.push(q={t:i.t,x:i.x,x1:i.x+i.w,y:l.y})}}}}
 finally{tarefa.destroy()}
 return out.map(q=>({...q,t:semAc(q.t).replace(/\s+/g,' ').trim()}))}
function perto(qs,titulo,valor){for(const q of qs){const m=q.t.match(titulo);if(!m)continue;const r=q.t.slice(m.index+m[0].length).match(valor);if(r)return r;
  const dir=qs.filter(o=>o!==q&&Math.abs(o.y-q.y)<7&&o.x>=q.x1-1).sort((a,b)=>a.x-b.x),l=dir[0]?.t.match(valor);if(l)return l;
  // A coluna vai do começo do título até o começo do título seguinte.
  const fim=dir.find(o=>Math.abs(o.y-q.y)<3)?.x??1e9,meio=o=>(o.x+o.x1)/2,baixo=qs.filter(o=>o.y>q.y+2&&o.y<q.y+45&&meio(o)>=q.x-5&&meio(o)<Math.max(fim,q.x1)).sort((a,b)=>a.y-b.y||a.x-b.x);for(const o of baixo){const v=o.t.match(valor);if(v)return v}}}
const dataBr=m=>{if(!m)return'';const[d,k,a]=m[0].split('/').map(Number),x=new Date(a,k-1,d,12);return x.getMonth()===k-1&&x.getDate()===d?`${a}-${String(k).padStart(2,'0')}-${String(d).padStart(2,'0')}`:''};
// Valor pelo código de barras de arrecadação; só vale se o mesmo número também estiver escrito na guia.
function barras(t){for(const m of t.matchAll(/(?<!\d)8\d{10}[- ]?\d(?:\s*\d{11}[- ]?\d){3}(?!\d)/g)){const n=m[0].replace(/\D/g,'');if('68'.includes(n[2])){const v=(+(n.slice(4,11)+n.slice(12,16)))/100;if(v>0&&t.includes(v.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})))return v}}return 0}
export async function lerGuia(b,nome=''){
 const qs=await quadros(b),t=qs.map(q=>q.t).join(' ').replace(/\s+/g,' '),r={ids:[],raiz:[],tipo:'',desc:'',comp:'',venc:'',valor:0,texto:t.length>30};if(!r.texto)return r;
 const sem=t.replace(/(?<!\d)8\d{10}[- ]?\d(?:\s*\d{11}[- ]?\d){3}(?!\d)|\d{5}\.\d{5} \d{5}\.\d{6} \d{5}\.\d{6} \d \d{14}/g,' ');
 r.ids=[...new Set((sem.match(/(?<![\dA-Z])[\dA-Z]{2}\.[\dA-Z]{3}\.[\dA-Z]{3}\/[\dA-Z]{4}-\d{2}|(?<!\d)\d{3}\.\d{3}\.\d{3}-\d{2}(?!\d)|(?<!\d)(?:\d{14}|\d{11})(?!\d)/g)||[]).map(x=>x.replace(/[^\dA-Z]/g,'')))];
 r.raiz=(t.match(/(?<![\d.])\d{2}\.\d{3}\.\d{3}(?![\d/.])/g)||[]).map(x=>x.replace(/\D/g,''));
 const arq=nome.match(/PGDASD-DAS-(\d{8})(20\d\d)(0[1-9]|1[0-2])/i);if(arq)r.raiz.push(arq[1]);
 const cab=t.slice(0,1500),k=TIPOS.find(x=>x[2].test(cab))||TIPOS.slice(0,14).find(x=>x[2].test(t));if(k)[r.tipo,r.desc]=k;else if(arq)r.tipo='DAS';
 if(/COMPROVANTE DE (PAGAMENTO|ARRECADACAO|TRANSFERENCIA)|RECIBO DE PAGAMENTO/.test(cab)){r.tipo='Documento';r.desc='Comprovante';r.recibo=1}
 if(r.tipo==='Documento'&&!['IPTU','Boleto'].includes(r.desc))r.recibo=1;
 if(['DAS','DARF'].includes(r.tipo)&&/PARCELAMENTO|\bPARCELA (N|\d)|PARCSN|PARCMEI|NUMERO DO PARCELAMENTO|\bPERT\b|RELP/.test(t)){r.desc='Parcelamento '+(r.tipo==='DAS'?'do Simples':'federal');r.tipo='Parcelamento'}
 const mes=perto(qs,/PERIODO DE APURACAO|COMPETENCIA|MES DE (APURACAO|REFERENCIA)|\bREFERENCIA\b|\bPA\b/,/\b(JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ)[A-Z]*(?: DE |[/ .-]+)(20\d\d)\b|(?:\b\d{2}\/)?\b(0[1-9]|1[0-2])\/(20\d\d)\b/);
 if(mes)r.comp=mes[1]?`${mes[2]}-${String(MESES.indexOf(mes[1])+1).padStart(2,'0')}`:`${mes[4]}-${mes[3]}`;else if(arq)r.comp=`${arq[2]}-${arq[3]}`;
 const dt=/\b\d{2}\/\d{2}\/20\d\d\b/;if(r.tipo!=='Certidão'&&r.tipo!=='Nota fiscal'&&!r.recibo)r.venc=dataBr(perto(qs,/PAGAR (ESTE DOCUMENTO |ESTA GUIA )?ATE|DATA LIMITE (PARA|DE) (ACOLHIMENTO|PAGAMENTO|RECOLHIMENTO)/,dt)||perto(qs,/VENCIMENTO/,dt));
 if(r.tipo!=='Certidão'&&!r.recibo){r.valor=barras(t);const bol=t.match(/\d{5}\.\d{5} \d{5}\.\d{6} \d{5}\.\d{6} \d \d{4}(\d{10})/);if(!r.valor&&bol&&+bol[1])r.valor=+bol[1]/100;if(!r.valor){const v=perto(qs,r.tipo==='Nota fiscal'?/VALOR LIQUIDO/:/VALOR TOTAL|TOTAL A (RECOLHER|PAGAR)|VALOR A (RECOLHER|PAGAR)|TOTAL DA GUIA|VALOR DO DOCUMENTO/,VALOR)||(r.tipo==='Nota fiscal'?perto(qs,/VALOR (DO|TOTAL DO|DA OPERACAO).{0,4}SERVICO|VALOR TOTAL/,VALOR):0);if(v)r.valor=brl(v[0])}}
 return r}
