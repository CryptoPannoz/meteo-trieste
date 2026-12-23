(function () {
  var degrees = {N:0,NNE:22.5,NE:45,ENE:67.5,E:90,ESE:112.5,SE:135,SSE:157.5,S:180,SSW:202.5,SW:225,WSW:247.5,W:270,WNW:292.5,NW:315,NNW:337.5};
  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (x) { return ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[x]; }); }
  function fmt(v) { return Number(v).toLocaleString("it-IT", {minimumFractionDigits:1, maximumFractionDigits:1}); }
  window.stationChartHtml = function (rows, color, lang, largo) {
    var data = rows.slice().reverse().map(function (r) { return {time:r.ora||"–",dir:r.direzione||"–",kt:parseFloat(r.kt),gust:parseFloat(r.sunki)}; }).filter(function (r) { return !isNaN(r.kt); });
    if (data.length < 2) return "";
    /* In uno spazio stretto (telefono, scheda «Grado ora» sul computer: ~310 px) le misure sono pixel veri:
       prima il disegno da 600 veniva rimpicciolito a metà e le scritte finivano a 7-9 px (23 dic 2026).
       largo = larghezza del contenitore; se è chiuso o non c'è si guarda la finestra. */
    var stretto=largo?largo<460:window.innerWidth<=700,w=stretto?320:600,h=stretto?184:220,sx=stretto?30:50,dx=stretto?10:14,sy=16,base=stretto?122:153;
    var car=stretto?12:17,carSigla=stretto?11:14,riga=stretto?[143,20,33,31]:[176,19,37,33];
    var max=Math.max.apply(null,data.map(function(r){return isNaN(r.gust)?r.kt:Math.max(r.kt,r.gust);}));
    var yMax=Math.max(10,Math.ceil((max*1.12)/5)*5);
    var x=function(i){return sx+i*(w-sx-dx)/(data.length-1);};
    var y=function(v){return base-Math.max(0,v)/yMax*(base-sy);};
    var points=function(key){return data.map(function(r,i){var v=isNaN(r[key])?r.kt:r[key];return x(i).toFixed(1)+","+y(v).toFixed(1);}).join(" ");};
    var id="vento"+Math.random().toString(36).slice(2);
    var levels=[yMax,yMax/2,0].map(function(v){return '<line x1="'+sx+'" y1="'+y(v)+'" x2="'+(w-dx)+'" y2="'+y(v)+'" stroke="#35404a" stroke-width="1" stroke-dasharray="4 5"/><text x="'+(sx-7)+'" y="'+(y(v)+4)+'" text-anchor="end" font-size="'+car+'" fill="#98a4ad">'+String(v).replace(".",",")+'</text>';}).join("");
    /* un'ora ogni ~80 unità (46 se è stretto), contando dall'ultima; la sigla sotto la freccia solo se c'è
       spazio (la direzione è nel titolo della scheda e nel tocco su un punto). */
    var passo=(w-sx-dx)/(data.length-1),ogniOra=Math.max(1,Math.ceil((stretto?46:80)/passo)),conSigla=passo>=(stretto?36:60);
    var axis=data.map(function(r,i){var deg=degrees[String(r.dir).toUpperCase().trim()];var arrow=deg==null?"":'<g transform="rotate('+deg+')"><path d="M0 -8V7M-4 3L0 7L4 3" fill="none" stroke="#f0f43c" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></g>';var ultimo=i===data.length-1,anc=ultimo?' text-anchor="end" x="'+(stretto?6:8)+'"':' text-anchor="middle" x="0"';var ora=(data.length-1-i)%ogniOra===0?'<text'+anc+' y="'+(conSigla?riga[2]:riga[3])+'" font-size="'+car+'" fill="#98a4ad">'+esc(r.time)+'</text>':"";return '<g transform="translate('+x(i)+','+riga[0]+')">'+arrow+(conSigla?'<text'+anc+' y="'+riga[1]+'" font-size="'+carSigla+'" font-weight="600" fill="#f4f7f8">'+esc(r.dir)+'</text>':"")+ora+'</g>';}).join("");
    var hits=data.map(function(r,i){var gust=isNaN(r.gust)?"–":fmt(r.gust);return '<circle class="chart-hit" tabindex="0" role="button" aria-label="'+esc(r.time)+' · '+esc(r.dir)+' · '+fmt(r.kt)+' kt · '+gust+' kt" data-time="'+esc(r.time)+'" data-dir="'+esc(r.dir)+'" data-kt="'+fmt(r.kt)+'" data-gust="'+gust+'" cx="'+x(i)+'" cy="'+y(r.kt)+'" r="17" fill="transparent"/>';}).join("");
    var area=points("kt")+" "+x(data.length-1).toFixed(1)+","+base+" "+sx+","+base;
    var labels=lang==="sl"?{wind:"veter",gust:"sunek",direction:"puščica = smer vetra"}:{wind:"vento",gust:"raffica",direction:"freccia = verso del vento"};
    return '<div class="wind-chart"><div class="chart-tip" role="status"></div><svg viewBox="0 0 '+w+' '+h+'" role="img"><defs><linearGradient id="'+id+'" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="'+color+'" stop-opacity=".24"/><stop offset="1" stop-color="'+color+'" stop-opacity=".03"/></linearGradient></defs>'+levels+(stretto?'':'<text x="6" y="12" font-size="14" fill="#98a4ad">kt</text>')+'<polygon fill="url(#'+id+')" points="'+area+'"/><polyline fill="none" stroke="#74808a" stroke-width="'+(stretto?2:3.6)+'" stroke-dasharray="7 5" stroke-linejoin="round" stroke-linecap="round" points="'+points("gust")+'"/><polyline fill="none" stroke="'+color+'" stroke-width="'+(stretto?2.8:5.2)+'" stroke-linejoin="round" stroke-linecap="round" points="'+points("kt")+'"/>'+axis+'<g class="chart-cursore" visibility="hidden"><line y1="'+sy+'" y2="'+base+'" stroke="#f0f43c" opacity=".45"/><circle r="'+(stretto?4:6)+'" fill="#0b1014" stroke="'+color+'" stroke-width="'+(stretto?2.5:3.5)+'"/></g>'+hits+'</svg><div class="chart-legend"><span class="key" style="--c:'+color+'">'+labels.wind+(stretto?', kt':'')+'</span><span class="key" style="--c:#74808a">'+labels.gust+'</span><span>'+labels.direction+'</span></div></div>';
  };
  window.activateStationChart = function (container) {
    var chart=container&&container.querySelector(".wind-chart"); if(!chart)return;
    var tip=chart.querySelector(".chart-tip"),cursor=chart.querySelector(".chart-cursore");
    function show(p){var cx=p.getAttribute("cx"),cy=p.getAttribute("cy"),line=cursor.querySelector("line"),dot=cursor.querySelector("circle");cursor.setAttribute("visibility","visible");line.setAttribute("x1",cx);line.setAttribute("x2",cx);dot.setAttribute("cx",cx);dot.setAttribute("cy",cy);tip.innerHTML='<strong>'+esc(p.dataset.time)+' · '+esc(p.dataset.dir)+'</strong><br>'+p.dataset.kt+' kt · '+p.dataset.gust+' kt';chart.classList.add("attivo");}
    chart.querySelectorAll(".chart-hit").forEach(function(p){p.addEventListener("pointerenter",function(){show(p);});p.addEventListener("focus",function(){show(p);});p.addEventListener("click",function(){show(p);});});
    /* Telefono (10 nov 2026): i punti sono larghi 17 px, col dito si mancavano. Un tocco o una
       strisciata in qualsiasi punto del grafico sceglie il punto più vicino in orizzontale
       (touch-action: pan-y in station-chart.css lascia scorrere la pagina in verticale). */
    var svg=chart.querySelector("svg"),hits=Array.prototype.slice.call(chart.querySelectorAll(".chart-hit"));
    function vicino(e){var r=svg.getBoundingClientRect(),vb=svg.viewBox.baseVal;if(!r.width||!hits.length)return;var xs=vb.x+(e.clientX-r.left)*vb.width/r.width,best=null,dist=Infinity;hits.forEach(function(p){var dd=Math.abs(+p.getAttribute("cx")-xs);if(dd<dist){dist=dd;best=p;}});if(best)show(best);}
    if(svg){svg.addEventListener("pointerdown",vicino);svg.addEventListener("pointermove",function(e){if(e.pointerType==="mouse"||e.buttons)vicino(e);});}
    chart.addEventListener("pointerleave",function(e){if(e.pointerType==="mouse")chart.classList.remove("attivo");});
  };
})();
