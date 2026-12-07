/* Balkan Legends admin panel - isti kod radi na webu i u igri.
   BLAdmin.mount(root, { rpc(action,data)->Promise, me:{name,title,founder,perms[]}, mode:'web'|'game', onClose }) */
(function(){
'use strict';
function h(tag,attrs){
  var el=document.createElement(tag),i,k,c;attrs=attrs||{};
  for(k in attrs){var v=attrs[k];if(v==null||v===false)continue;
    if(k==='class')el.className=String(v).split(/\s+/).filter(Boolean).map(function(x){return 'b-'+x}).join(' ');else if(k.slice(0,2)==='on')el.addEventListener(k.slice(2),v);
    else if(k==='value')el.value=v;else if(k==='checked')el.checked=!!v;else el.setAttribute(k,v===true?'':v)}
  for(i=2;i<arguments.length;i++){c=arguments[i];if(c==null||c===false)continue;
    (Array.isArray(c)?c:[c]).forEach(function(n){if(n==null||n===false)return;el.appendChild(typeof n==='object'?n:document.createTextNode(String(n)))})}
  return el}
function fmtDate(t){if(!t)return '';var d=new Date(t*1000);return d.toLocaleDateString('de-DE')+' '+d.toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'})}
function ytId(u){u=String(u||'').trim();if(/^[\w-]{11}$/.test(u))return u;
  var m=u.match(/youtu\.be\/([\w-]{11})/)||u.match(/[?&]v=([\w-]{11})/)||u.match(/\/(?:shorts|embed|live)\/([\w-]{11})/);return m?m[1]:null}
var ST={pending:'Na čekanju',approved:'Odobreno',rejected:'Odbijeno',completed:'Isporučeno'};
var PERM_LABEL={orders:'Kupovine / zahtjevi',shop:'Shop',news:'Novosti',videos:'Videi',settings:'Postavke sajta',apps:'Vidi prijave + voice',appsdecide:'Odlučuje o prijavama',staff:'Upravljanje staffom'};
var AST={pending:'Na čekanju',interview:'Na razgovoru',accepted:'Prihvaćeno',rejected:'Odbijeno'};
var AKIND={staff:'Staff',org:'Organizacija'};
var TABS=[['overview','Pregled',null],['apps','Prijave','apps'],['orders','Kupovine','orders'],['news','Novosti','news'],['videos','YouTube videi','videos'],['shop','Shop','shop'],['staff','Staff','staff'],['settings','Postavke','settings'],['log','Dnevnik','staff']];

function mount(root,ctx){
  var me=ctx.me||{perms:[]},rpc=ctx.rpc,tab='overview',pendingN=0,appsN=0,timer=null;
  var has=function(p){return !p||me.founder||(me.perms||[]).indexOf(p)>-1};
  root.innerHTML='';root.classList.add('bla');
  var nav=h('nav'),main=h('main');
  var top=h('div',{class:'top'},
    h('div',{class:'brand'},'Balkan Legends',h('small',null,'ROLEPLAY · ADMIN PANEL')),
    h('div',{class:'me'},h('b',null,me.name||'—'),h('span',null,(me.title||'')+(me.roleLabel&&me.roleLabel!==me.title?' · '+me.roleLabel:''))),
    h('button',{class:'x',type:'button','aria-label':'Zatvori',onclick:function(){stop();ctx.onClose&&ctx.onClose()}},'×'));
  root.append(top,nav,main);
  function stop(){if(timer){clearInterval(timer);timer=null}}
  function toast(msg,err){var t=h('div',{class:'toast'+(err?' err':'')},msg);root.appendChild(t);setTimeout(function(){t.remove()},3200)}
  function call(a,d){return rpc(a,d||{}).catch(function(e){toast(e.message||'Greška',true);throw e})}
  function arm(btn,fn,label){ // dvostruki klik za brisanje
    var armed=false,t;btn.addEventListener('click',function(){
      if(!armed){armed=true;btn.classList.add('b-arm');btn.textContent='Sigurno?';t=setTimeout(function(){armed=false;btn.classList.remove('b-arm');btn.textContent=label},3000)}
      else{clearTimeout(t);fn()}});return btn}
  function delBtn(fn,label){label=label||'Obriši';return arm(h('button',{class:'btn bad sm',type:'button'},label),fn,label)}
  function field(label,el){return h('div',null,h('label',null,label),el)}
  function setTab(t){tab=t;stop();draw()}
  function drawNav(){nav.innerHTML='';TABS.forEach(function(t){if(!has(t[2]))return;
    var b=h('button',{type:'button',class:t[0]===tab?'on':'',onclick:function(){setTab(t[0])}},t[1]);
    var bn=t[0]==='orders'?pendingN:t[0]==='apps'?appsN:0;
    if(bn)b.appendChild(h('span',{class:'badge'},bn));nav.appendChild(b)})}
  function draw(){drawNav();main.innerHTML='';main.scrollTop=0;
    ({overview:vOverview,apps:vApps,orders:vOrders,news:vNews,videos:vVideos,shop:vShop,staff:vStaff,settings:vSettings,log:vLog})[tab]()}

  /* ---- pregled ---- */
  function vOverview(){
    main.append(h('h2',null,'Dobrodošao, '+(me.name||'')),h('p',{class:'sub'},'Tvoja grupa: '+(me.roleLabel||me.title||'Staff')+'. Ovdje vidiš samo ono za što imaš pravo.'));
    var box=h('div');main.appendChild(box);
    call('overview').then(function(d){
      pendingN=d.pending||0;appsN=(d.appsPending||0)+(d.appsInterview||0);drawNav();
      var tiles=[['Online igrača',d.online,0]];
      if(d.appsPending!=null)tiles.push(['Prijava na čekanju',d.appsPending,d.appsPending>0],['Na razgovoru',d.appsInterview,0]);
      if(d.pending!=null)tiles.push(['Zahtjeva na čekanju',d.pending,d.pending>0],['Ukupno zahtjeva',d.ordersTotal,0]);
      if(d.items!=null)tiles.push(['Artikala u shopu',d.items,0]);
      if(d.news!=null)tiles.push(['Novosti',d.news,0]);if(d.videos!=null)tiles.push(['Videa',d.videos,0]);if(d.staff!=null)tiles.push(['Staff članova',d.staff,0]);
      box.appendChild(h('div',{class:'tiles'},tiles.map(function(t){return h('div',{class:'tile'+(t[2]?' hot':'')},h('b',null,t[1]),h('span',null,t[0]))})));
      if(d.recent&&d.recent.length){box.appendChild(h('h2',{style:'font-size:17px;margin-top:6px'},'Novi zahtjevi'));
        d.recent.forEach(function(o){box.appendChild(h('div',{class:'card row'},h('b',null,'#'+o.id),h('span',{class:'grow'},o.product+' · '+o.price+' · '+(o.char_name||'?')),h('span',{class:'muted'},fmtDate(o.t))))});
        box.appendChild(h('button',{class:'btn main',type:'button',onclick:function(){setTab('orders')}},'Otvori kupovine'))}
    }).catch(function(){})}

  /* ---- prijave ---- */
  var aKind='',aStatus='',aOpen=null;
  function vApps(){
    var canDecide=has('appsdecide');
    main.append(h('h2',null,'Prijave'),h('p',{class:'sub'},'Prijave za staff i organizacije. '+(canDecide?'Možeš pozvati kandidata na razgovor (voice), prihvatiti ili odbiti.':'Možeš pregledati prijave i ostaviti interne komentare.')));
    var chips=h('div',{class:'chips'}),chips2=h('div',{class:'chips'}),list=h('div');
    [['','Sve vrste'],['staff','Staff'],['org','Organizacije']].forEach(function(f){chips.appendChild(h('button',{type:'button',class:aKind===f[0]?'on':'',onclick:function(){aKind=f[0];aOpen=null;draw()}},f[1]))});
    [['','Svi statusi'],['pending','Na čekanju'],['interview','Na razgovoru'],['accepted','Prihvaćeno'],['rejected','Odbijeno']].forEach(function(f){chips2.appendChild(h('button',{type:'button',class:aStatus===f[0]?'on':'',onclick:function(){aStatus=f[0];aOpen=null;draw()}},f[1]))});
    main.append(chips,chips2,list);
    function stars(n){return n+'/10'}
    function answersView(a){
      var x=a.answers||{},rows=[];
      if(a.kind==='staff'){
        rows=[['Poznavanje pravila',stars(x.rules)],['Aktivnost',x.activity],['Sati u FiveM-u (navodi kandidat)',(x.hours!=null?x.hours:'?')+' h'],['Sati na našem serveru (iz baze)',(a.server_hours||0)+' h'],['Zašto želi u staff',x.why||'—']];
      }else{
        rows=[['Organizacija',x.name],['Vrsta',x.type||'—'],['Poznavanje pravila',stars(x.rules)],['Opis / plan',x.desc||'—']];
      }
      var t=h('div',null,rows.map(function(r){return h('div',{class:'kv'},h('span',null,r[0]),h('b',null,String(r[1]==null?'—':r[1])))}));
      if(a.kind==='org'){
        t.appendChild(h('div',{class:'kv'},h('span',null,'Članovi (2+1)'),h('div',{class:'mem'},h('span',{class:'pill gold'},'Vođa: '+(a.char_name||'?')),(x.members||[]).map(function(m,i){return h('span',{class:'pill'},(i+1)+'. '+m)}))));
      }
      return t}
    function detail(a,box){
      box.innerHTML='';box.appendChild(h('div',{class:'muted'},'Učitavanje…'));
      call('apps.get',{id:a.id}).then(function(r){
        var ap=r.app;box.innerHTML='';
        box.appendChild(answersView(ap));
        var nb=h('div',{class:'notes'});
        (ap.notes||[]).forEach(function(n){nb.appendChild(h('div',{class:'nt'},h('b',null,n.author),' ',h('span',{class:'muted'},fmtDate(n.t)),h('div',null,n.body)))});
        var ci=h('input',{type:'text',maxlength:500,placeholder:'Interni komentar (kandidat ga ne vidi)…'});
        var cb=h('button',{class:'btn sm',type:'button',onclick:function(){if(!ci.value.trim())return;call('apps.comment',{id:ap.id,body:ci.value}).then(function(){detail(a,box)})}},'Dodaj komentar');
        box.append(h('label',null,'Interni komentari staffa'),nb,h('div',{class:'row'},h('div',{class:'grow'},ci),cb));
        var vrow=h('div',{class:'row',style:'margin-top:12px'});
        if(ctx.voice)vrow.appendChild(h('button',{class:'btn main sm',type:'button',onclick:function(){ctx.voice(ap.id,ap.kind==='org'?'Razgovor · '+ap.title:'Razgovor · '+(ap.char_name||'kandidat'))}},'🎙 Uđi u voice razgovor'));
        else vrow.appendChild(h('span',{class:'muted'},'Voice razgovor se vodi na webu (https), ne u igri.'));
        box.appendChild(vrow);
        if(has('appsdecide')){
          var note=h('input',{type:'text',maxlength:250,value:ap.note||'',placeholder:'Poruka kandidatu (vidi je na webu, opciono)'});
          function set(s){call('apps.set',{id:ap.id,status:s,note:note.value}).then(function(){toast('Prijava #'+ap.id+': '+AST[s]);aOpen=null;load()})}
          box.append(h('label',null,'Odluka'),h('div',{class:'row'},h('div',{class:'grow'},note)),
            h('div',{class:'row',style:'margin-top:8px'},
              h('button',{class:'btn sm',type:'button',onclick:function(){set('interview')}},'Pozovi na razgovor'),
              h('button',{class:'btn ok sm',type:'button',onclick:function(){set('accepted')}},'Prihvati'),
              h('button',{class:'btn bad sm',type:'button',onclick:function(){set('rejected')}},'Odbij'),
              ap.status!=='pending'?h('button',{class:'btn sm',type:'button',onclick:function(){set('pending')}},'Vrati na čekanje'):null,
              me.founder?delBtn(function(){call('apps.delete',{id:ap.id}).then(function(){aOpen=null;load()})},'Obriši prijavu'):null))}
      }).catch(function(){box.innerHTML=''})}
    function load(){call('apps.list',{kind:aKind,status:aStatus}).then(function(d){
      list.innerHTML='';
      var np=0;d.apps.forEach(function(a){if(a.status==='pending'||a.status==='interview')np++});
      if(!aKind&&!aStatus){appsN=np;drawNav()}
      if(!d.apps.length){list.appendChild(h('div',{class:'empty'},'Nema prijava.'));return}
      d.apps.forEach(function(a){
        var x=a.answers||{},open=aOpen===a.id,box=h('div',{class:'detail'});
        var head=h('div',{class:'row'},h('b',null,'#'+a.id),h('span',{class:'pill '+(a.kind==='org'?'perm':'gold')},AKIND[a.kind]||a.kind),
          h('span',{class:'grow'},h('b',null,a.kind==='org'?a.title:(a.char_name||'?')),a.kind==='org'?' · vođa '+(a.char_name||'?'):''),
          a.voice>0?h('span',{class:'pill live'},'● u razgovoru ('+a.voice+')'):null,
          h('span',{class:'pill '+a.status},AST[a.status]||a.status));
        var meta=h('div',{class:'muted',style:'margin:4px 0 8px'},'Discord: '+a.discord+' · pravila '+(x.rules||'?')+'/10 · '+(a.kind==='staff'?(x.hours!=null?x.hours:'?')+' h FiveM · ':'članova: '+((x.members||[]).length+1)+' · ')+(a.server_hours||0)+' h na serveru · '+fmtDate(a.t)+(a.handled_by?' · obradio: '+a.handled_by:''));
        var tg=h('button',{class:'btn sm',type:'button',onclick:function(){aOpen=open?null:a.id;load()}},open?'Zatvori':'Otvori');
        list.appendChild(h('div',{class:'card'+(open?' openapp':'')},head,meta,h('div',{class:'row'},tg),box));
        if(open)detail(a,box)})}).catch(function(){})}
    load();timer=setInterval(function(){if(aOpen==null)load()},15000)}

  /* ---- kupovine ---- */
  var oFilter='';
  function vOrders(){
    main.append(h('h2',null,'Kupovine i zahtjevi'),h('p',{class:'sub'},'Provjeri uplatu, pa odobri / odbij / označi kao isporučeno. Igrač dobije obavijest u igri.'));
    var chips=h('div',{class:'chips'}),list=h('div');
    [['','Sve'],['pending','Na čekanju'],['approved','Odobreno'],['completed','Isporučeno'],['rejected','Odbijeno']].forEach(function(f){
      chips.appendChild(h('button',{type:'button',class:oFilter===f[0]?'on':'',onclick:function(){oFilter=f[0];draw()}},f[1]))});
    main.append(chips,list);
    function load(){call('orders.list',{status:oFilter}).then(function(d){
      list.innerHTML='';if(!d.orders.length){list.appendChild(h('div',{class:'empty'},'Nema zahtjeva.'));return}
      var np=0;d.orders.forEach(function(o){if(o.status==='pending')np++;
        var note=h('input',{type:'text',placeholder:'Napomena (opciono)',value:o.note||'',maxlength:250});
        function set(s){call('orders.set',{id:o.id,status:s,note:note.value}).then(function(){toast('Zahtjev #'+o.id+': '+ST[s]);load()})}
        list.appendChild(h('div',{class:'card'},
          h('div',{class:'row'},h('b',null,'#'+o.id),h('span',{class:'grow'},h('b',null,o.product),' · ',o.price),h('span',{class:'pill '+o.status},ST[o.status])),
          h('div',{class:'muted',style:'margin:4px 0 8px'},'Lik: '+(o.char_name||'?')+' · '+fmtDate(o.t)+(o.handled_by?' · obradio: '+o.handled_by:'')),
          h('div',{class:'row'},h('div',{class:'grow'},note),
            h('button',{class:'btn ok sm',type:'button',onclick:function(){set('approved')}},'Odobri'),
            h('button',{class:'btn ok sm',type:'button',onclick:function(){set('completed')}},'Isporučeno'),
            h('button',{class:'btn bad sm',type:'button',onclick:function(){set('rejected')}},'Odbij'),
            o.status!=='pending'?h('button',{class:'btn sm',type:'button',onclick:function(){set('pending')}},'Vrati'):null)))});
      if(!oFilter){pendingN=np;drawNav()}
    }).catch(function(){})}
    load();timer=setInterval(load,15000)}

  /* ---- novosti ---- */
  function vNews(){
    main.append(h('h2',null,'Novosti'),h('p',{class:'sub'},'Objave koje se prikazuju na početnoj stranici weba.'));
    var form=h('div',{class:'card'}),list=h('div'),editId=null;
    var t=h('input',{type:'text',maxlength:120}),b=h('textarea',{maxlength:4000}),im=h('input',{type:'url',placeholder:'https://… (opciono)'}),pin=h('input',{type:'checkbox'});
    var save=h('button',{class:'btn main',type:'button'},'Objavi'),cancel=h('button',{class:'btn',type:'button',style:'display:none'},'Odustani');
    function reset(){editId=null;t.value=b.value=im.value='';pin.checked=false;save.textContent='Objavi';cancel.style.display='none'}
    cancel.onclick=reset;
    save.onclick=function(){call('news.save',{id:editId,title:t.value,body:b.value,image:im.value,pinned:pin.checked}).then(function(){toast('Sačuvano.');reset();load()})};
    form.append(field('Naslov',t),field('Tekst',b),field('Slika (https link, opciono)',im),h('label',{class:'chk'},pin,'Zakači na vrh'),h('div',{class:'row',style:'margin-top:12px'},save,cancel));
    main.append(form,list);
    function load(){call('news.list').then(function(d){list.innerHTML='';if(!d.news.length)list.appendChild(h('div',{class:'empty'},'Još nema novosti.'));
      d.news.forEach(function(n){list.appendChild(h('div',{class:'card'},
        h('div',{class:'row'},h('b',{class:'grow'},n.title),n.pinned?h('span',{class:'pill gold'},'Zakačeno'):null,h('span',{class:'muted'},fmtDate(n.t))),
        h('p',{class:'muted',style:'white-space:pre-wrap;margin:6px 0 10px'},n.body.length>220?n.body.slice(0,220)+'…':n.body),
        h('div',{class:'row'},h('button',{class:'btn sm',type:'button',onclick:function(){editId=n.id;t.value=n.title;b.value=n.body;im.value=n.image||'';pin.checked=!!n.pinned;save.textContent='Sačuvaj izmjene';cancel.style.display='';main.scrollTop=0}},'Uredi'),
          delBtn(function(){call('news.delete',{id:n.id}).then(load)}))))})}).catch(function(){})}
    load()}

  /* ---- videi ---- */
  function vVideos(){
    main.append(h('h2',null,'YouTube videi'),h('p',{class:'sub'},'Zalijepi link s YouTube-a (video, shorts ili youtu.be) i video se odmah pojavi na webu.'));
    var url=h('input',{type:'url',placeholder:'https://www.youtube.com/watch?v=…'}),title=h('input',{type:'text',placeholder:'Naslov (ako ostaviš prazno, uzima se s YouTube-a)',maxlength:150}),
      desc=h('input',{type:'text',placeholder:'Kratki opis (opciono)',maxlength:300}),feat=h('input',{type:'checkbox'}),prev=h('div');
    url.addEventListener('input',function(){var id=ytId(url.value);prev.innerHTML='';
      if(id)prev.appendChild(h('img',{class:'thumb',src:'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg',alt:'Pregled videa'}));
      else if(url.value.trim())prev.appendChild(h('div',{class:'muted',style:'margin-top:6px'},'Link još nije prepoznat.'))});
    var add=h('button',{class:'btn main',type:'button'},'Dodaj video');
    add.onclick=function(){add.disabled=true;call('videos.add',{url:url.value,title:title.value,desc:desc.value,featured:feat.checked})
      .then(function(r){toast('Dodano: '+r.title);url.value=title.value=desc.value='';feat.checked=false;prev.innerHTML='';load()}).catch(function(){}).then(function(){add.disabled=false})};
    var list=h('div');
    main.append(h('div',{class:'card'},field('YouTube link',url),prev,field('Naslov',title),field('Opis',desc),h('label',{class:'chk'},feat,'Istakni na vrhu (veliki video)'),h('div',{style:'margin-top:12px'},add)),list);
    function load(){call('videos.list').then(function(d){list.innerHTML='';if(!d.videos.length)list.appendChild(h('div',{class:'empty'},'Još nema videa.'));
      d.videos.forEach(function(v){var tt=h('input',{type:'text',value:v.title,maxlength:150}),dd=h('input',{type:'text',value:v.descr||'',maxlength:300}),ff=h('input',{type:'checkbox',checked:!!v.featured});
        list.appendChild(h('div',{class:'card vid'},h('img',{src:'https://i.ytimg.com/vi/'+v.yt_id+'/mqdefault.jpg',alt:''}),
          h('div',null,tt,h('div',{style:'height:6px'}),dd,h('div',{class:'row',style:'margin-top:8px'},
            h('label',{class:'chk',style:'margin:0'},ff,'Istaknut'),
            h('button',{class:'btn ok sm',type:'button',onclick:function(){call('videos.save',{id:v.id,title:tt.value,desc:dd.value,featured:ff.checked}).then(function(){toast('Sačuvano.');load()})}},'Sačuvaj'),
            delBtn(function(){call('videos.delete',{id:v.id}).then(load)})))))})}).catch(function(){})}
    load()}

  /* ---- shop ---- */
  function vShop(){
    main.append(h('h2',null,'Shop'),h('p',{class:'sub'},'Kategorije i artikli koje igrači vide na webu. Cijena je slobodan tekst (npr. "10 € / mj").'));
    var wrap=h('div');
    var ct=h('input',{type:'text',placeholder:'Nova kategorija (npr. Oružje)',maxlength:60}),ctag=h('input',{type:'text',placeholder:'Oznaka (npr. Jednokratno)',maxlength:40});
    main.append(h('div',{class:'card'},h('div',{class:'grid2'},ct,ctag),h('div',{style:'margin-top:10px'},h('button',{class:'btn main',type:'button',onclick:function(){call('shop.catSave',{title:ct.value,tag:ctag.value}).then(function(){ct.value=ctag.value='';load()})}},'Dodaj kategoriju'))),wrap);
    function itemForm(cat,it){
      var n=h('input',{type:'text',placeholder:'Naziv',value:it?it.name:'',maxlength:100}),p=h('input',{type:'text',placeholder:'Cijena',value:it?it.price:'',maxlength:40}),
        ds=h('input',{type:'text',placeholder:'Opis',value:it?it.desc:'',maxlength:300}),ac=h('input',{type:'checkbox',checked:it?it.active:true}),so=h('input',{type:'number',value:it?it.sort:100});
      return h('div',{class:'card',style:'background:var(--panel2)'},h('div',{class:'grid2'},field('Naziv',n),field('Cijena',p)),field('Opis',ds),
        h('div',{class:'row'},h('label',{class:'chk'},ac,'Aktivan (vidljiv)'),h('div',{style:'width:110px'},field('Redoslijed',so)),
          h('button',{class:'btn main sm',type:'button',style:'margin-top:18px',onclick:function(){call('shop.itemSave',{id:it&&it.id,cat_id:cat.id,name:n.value,price:p.value,desc:ds.value,active:ac.checked,sort:so.value}).then(function(){toast('Sačuvano.');load()})}},it?'Sačuvaj':'Dodaj artikal')))}
    function load(){call('shop.list').then(function(d){wrap.innerHTML='';
      d.shop.forEach(function(c){var open=h('div');var cn=h('input',{type:'text',value:c.title,maxlength:60}),cg=h('input',{type:'text',value:c.tag||'',maxlength:40}),cs=h('input',{type:'number',value:c.sort});
        var box=h('div',{class:'card shopcat'},h('div',{class:'row'},h('div',{class:'grow'},cn),h('div',{class:'grow'},cg),h('div',{style:'width:90px'},cs),
          h('button',{class:'btn ok sm',type:'button',onclick:function(){call('shop.catSave',{id:c.id,title:cn.value,tag:cg.value,sort:cs.value}).then(function(){toast('Sačuvano.');load()})}},'Sačuvaj'),
          delBtn(function(){call('shop.catDelete',{id:c.id}).then(load)},'Obriši kat.')));
        c.items.forEach(function(it){var line=h('div',{class:'item'+(it.active?'':' off')},h('div',{class:'grow'},h('b',null,it.name),' · ',it.price,h('div',{class:'muted'},it.desc)),
          h('button',{class:'btn sm',type:'button',onclick:function(){var f=itemForm(c,it);line.replaceWith(f)}},'Uredi'),delBtn(function(){call('shop.itemDelete',{id:it.id}).then(load)}));box.appendChild(line)});
        box.appendChild(h('div',{style:'margin-top:10px'},h('button',{class:'btn sm',type:'button',onclick:function(ev){var f=itemForm(c,null);ev.target.replaceWith(f)}},'+ Dodaj artikal')));
        wrap.appendChild(box)});if(!d.shop.length)wrap.appendChild(h('div',{class:'empty'},'Shop je prazan. Dodaj prvu kategoriju.'))}).catch(function(){})}
    load()}

  /* ---- staff (grupe: ko je koji admin) ---- */
  function vStaff(){
    main.append(h('h2',null,'Staff i grupe'),h('p',{class:'sub'},'Evidencija ko je koji admin. Odaberi grupu (Glavni vođa staffa, Uprava servera, Superadmin, Admin, Helper) pa prilagodi prava. Staff sa pravima u panelu treba license igrača.'));
    var wrap=h('div'),formBox=h('div'),sum=h('div',{class:'chips'});main.append(formBox,sum,wrap);
    var data=null;
    function roleOf(k){return (data.roles||[]).filter(function(r){return r.key===k})[0]||{key:k,label:k,color:'#9bd0ff',perms:[]}}
    function form(m){
      var id=m&&m.id;m=m||{perms:[],public:true,rank_type:'helper',sort:100};
      var nm=h('input',{type:'text',value:m.name||'',maxlength:60}),ti=h('input',{type:'text',value:m.title||'',placeholder:'Prazno = naziv grupe',maxlength:40}),
        lic=h('input',{type:'text',value:m.license||'',placeholder:'license:…'}),
        rk=h('select',null,(data.roles||[]).map(function(o){return h('option',{value:o.key,selected:m.rank_type===o.key},o.label)})),
        pub=h('input',{type:'checkbox',checked:m.public}),so=h('input',{type:'number',value:m.sort});
      var pick=h('select',null,h('option',{value:''},'— odaberi online igrača —'),(data.players||[]).map(function(p){return h('option',{value:p.license},'['+p.id+'] '+p.name)}));
      pick.onchange=function(){if(!pick.value)return;lic.value=pick.value;var p=data.players.filter(function(x){return x.license===pick.value})[0];if(p&&!nm.value)nm.value=p.name};
      var boxes={};var pw=h('div');(data.permList||[]).forEach(function(p){
        if(p==='staff'&&!me.founder)return;if(!me.founder&&(me.perms||[]).indexOf(p)<0)return;
        var c=h('input',{type:'checkbox',checked:(m.perms||[]).indexOf(p)>-1});boxes[p]=c;pw.appendChild(h('label',{class:'chk'},c,PERM_LABEL[p]||p))});
      var hint=h('div',{class:'muted',style:'margin-top:6px'});
      function preset(){var r=roleOf(rk.value);Object.keys(boxes).forEach(function(k){boxes[k].checked=(r.perms||[]).indexOf(k)>-1});
        hint.textContent=rk.value==='osnivac'?'Puna prava osnivača dobijaju se preko config.lua / ACE. Ovdje se samo bilježi grupa.':'Prava su postavljena prema grupi „'+r.label+'”. Možeš ih ručno promijeniti.'}
      rk.onchange=preset;
      if(!id)setTimeout(preset,0);
      var save=h('button',{class:'btn main',type:'button',onclick:function(){var perms=Object.keys(boxes).filter(function(k){return boxes[k].checked});
        call('staff.save',{id:id,name:nm.value,title:ti.value,license:lic.value,rank:rk.value,perms:perms,public:pub.checked,sort:so.value}).then(function(){toast('Sačuvano.');load()})}},id?'Sačuvaj izmjene':'Dodaj u staff');
      formBox.innerHTML='';formBox.appendChild(h('div',{class:'card'},h('b',null,id?'Uredi člana':'Dodaj člana'),
        id?null:field('Brzo: odaberi igrača koji je trenutno online',pick),
        h('div',{class:'grid2'},field('Ime (prikazuje se na webu)',nm),field('Grupa',rk)),
        h('div',{class:'grid2'},field('Titula (opciono)',ti),field('Redoslijed',so)),field('License (za pristup panelu)',lic),
        h('label',{class:'chk'},pub,'Prikaži na javnoj stranici Staff'),h('label',null,'Prava u panelu'),pw,hint,
        h('div',{class:'row',style:'margin-top:12px'},save,id?h('button',{class:'btn',type:'button',onclick:function(){form(null)}},'Odustani'):null)))}
    function load(){call('staff.list').then(function(d){data=d;form(null);wrap.innerHTML='';sum.innerHTML='';
      (d.roles||[]).forEach(function(r){var n=d.staff.filter(function(m){return m.rank_type===r.key}).length;
        sum.appendChild(h('span',{class:'rolechip',style:'--rc:'+r.color},r.label+': ',h('b',null,n)))});
      if(d.founders&&d.founders.length)wrap.appendChild(h('div',{class:'card muted'},'Osnivači iz config.lua (puna prava): '+d.founders.map(function(l){return l.slice(0,16)+'…'}).join(', ')));
      (d.roles||[]).forEach(function(r){
        var ms=d.staff.filter(function(m){return m.rank_type===r.key});if(!ms.length)return;
        wrap.appendChild(h('div',{class:'grouphead',style:'--rc:'+r.color},h('i'),r.label,h('span',{class:'muted'},' · '+ms.length)));
        ms.forEach(function(m){wrap.appendChild(h('div',{class:'card rolecard',style:'--rc:'+r.color},h('div',{class:'row'},
          h('div',{class:'grow'},h('b',null,m.name),' ',h('span',{class:'pill gold'},m.title),m.public?null:h('span',{class:'pill'},'skriven'),
            h('div',{class:'muted'},(m.license?m.license.slice(0,22)+'…':'bez license-a (samo prikaz)')+(m.added_by?' · dodao: '+m.added_by:'')+(m.t?' · '+fmtDate(m.t):''))),
          h('div',{class:'row'},(m.perms||[]).map(function(p){return h('span',{class:'pill perm'},PERM_LABEL[p]||p)})),
          h('button',{class:'btn sm',type:'button',onclick:function(){form(m);main.scrollTop=0}},'Uredi'),
          delBtn(function(){call('staff.delete',{id:m.id}).then(load)},'Ukloni'))))})})}).catch(function(){})}
    load()}

  /* ---- postavke ---- */
  function vSettings(){
    main.append(h('h2',null,'Postavke sajta'),h('p',{class:'sub'},'Linkovi i tekstovi na početnoj stranici. Prazna obavijest = nema trake na vrhu.'));
    var box=h('div',{class:'card'});main.appendChild(box);
    call('settings.get').then(function(d){var s=d.settings,f={};
      [['announcement','Obavijest na vrhu sajta (npr. „Sutra restart servera u 20:00”)'],['tagline','Podnaslov na početnoj'],['join','Join link (cfx.re/join/…)'],['discord','Discord link (https://…)'],['tiktok','TikTok link (https://…)'],['youtube','YouTube kanal (https://…)']].forEach(function(k){
        f[k[0]]=h('input',{type:'text',value:s[k[0]]||''});box.appendChild(field(k[1],f[k[0]]))});
      var ps=h('input',{type:'checkbox',checked:s.apps_staff!=='0'}),po=h('input',{type:'checkbox',checked:s.apps_org!=='0'});
      box.append(h('label',null,'Prijave na webu'),h('label',{class:'chk'},ps,'Prijave za STAFF su otvorene'),h('label',{class:'chk'},po,'Prijave za ORGANIZACIJE su otvorene'));
      box.appendChild(h('div',{style:'margin-top:14px'},h('button',{class:'btn main',type:'button',onclick:function(){var o={};Object.keys(f).forEach(function(k){o[k]=f[k].value});
        o.apps_staff=ps.checked?'1':'0';o.apps_org=po.checked?'1':'0';
        call('settings.save',{settings:o}).then(function(){toast('Postavke sačuvane.')})}},'Sačuvaj')))}).catch(function(){})}

  /* ---- dnevnik ---- */
  function vLog(){
    main.append(h('h2',null,'Dnevnik akcija'),h('p',{class:'sub'},'Ko je šta mijenjao u panelu.'));var box=h('div',{class:'card'});main.appendChild(box);
    call('log.list').then(function(d){if(!d.log.length){box.appendChild(h('div',{class:'empty'},'Još nema zapisa.'));return}
      box.appendChild(h('table',null,h('tr',null,h('th',null,'Vrijeme'),h('th',null,'Ko'),h('th',null,'Akcija'),h('th',null,'Detalj')),
        d.log.map(function(r){return h('tr',null,h('td',{class:'muted'},fmtDate(r.t)),h('td',null,r.actor_name),h('td',null,r.action),h('td',{class:'muted'},r.detail))})))}).catch(function(){})}

  draw();
  return {destroy:stop};
}
window.BLAdmin={mount:mount};
})();
