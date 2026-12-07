/* Balkan Legends - voice razgovor (ispitivanje) preko WebRTC-a.
   Zvuk ide direktno izmedju preglednika (mesh), server samo prenosi signalizaciju (kratki polling).
   BLVoice.open({ room:<id prijave>, post:function(path,body)->Promise, onClose }) */
(function(){
'use strict';
function esc(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
var active=null;

function open(opt){
  if(active){return}
  var post=opt.post,room=opt.room;
  var root=document.createElement('div');root.className='vc';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','Voice razgovor');
  document.body.appendChild(root);document.body.style.overflow='hidden';
  var st={peer:null,pcs:{},people:{},local:null,muted:false,timer:null,fails:0,out:[],ice:[],ctx:null,meter:null,left:false,listenOnly:false,kickT:null,syncing:false};
  active=st;

  function q(s){return root.querySelector(s)}
  function note(msg,err){var n=q('.vc-note');if(n){n.textContent=msg||'';n.className='vc-note'+(err?' err':'')}}

  /* ---------- 1. ekran prije ulaska ---------- */
  function lobby(){
    var secure=window.isSecureContext&&navigator.mediaDevices&&navigator.mediaDevices.getUserMedia;
    root.innerHTML='<div class="vc-box"><button class="vc-x" type="button" aria-label="Zatvori">×</button>'+
     '<div class="vc-ico">🎙</div><h2>'+esc(opt.title||'Voice razgovor')+'</h2>'+
     '<p class="vc-sub">Razgovor se vodi glasom direktno u pregledniku. Kad klikneš „Uđi”, preglednik će tražiti dozvolu za mikrofon.</p>'+
     (secure?'':'<div class="vc-warn"><b>Mikrofon nije dostupan.</b> Preglednik dozvoljava mikrofon samo na <b>https://</b> adresi (ili localhost). Otvori sajt preko https:// ili uđi bez mikrofona (samo slušaš i pišeš u chat).</div>')+
     '<div class="vc-actions">'+(secure?'<button class="vc-btn main" type="button" id="vcGo">Uđi sa mikrofonom</button>':'')+
     '<button class="vc-btn" type="button" id="vcListen">Uđi bez mikrofona</button></div>'+
     '<p class="vc-tip">Preporuka: koristi slušalice da se ne čuje jeka.</p><div class="vc-note" role="status"></div></div>';
    q('.vc-x').onclick=close;
    if(secure)q('#vcGo').onclick=function(){join(true)};
    q('#vcListen').onclick=function(){join(false)};
    var f=q('.vc-btn');if(f)f.focus();
  }

  /* ---------- 2. ulazak ---------- */
  function join(withMic){
    note('Povezivanje…');
    var btns=root.querySelectorAll('.vc-btn');[].forEach.call(btns,function(b){b.disabled=true});
    var micP=withMic?navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false}):Promise.resolve(null);
    micP.then(function(stream){
      st.local=stream;st.listenOnly=!stream;
      try{var AC=window.AudioContext||window.webkitAudioContext;st.ctx=new AC();if(st.ctx.resume)st.ctx.resume()}catch(e){}
      return post('voice/join',{room:room})
    }).then(function(r){
      st.peer=r.peer;st.ice=r.ice||[];st.me=r.you||{};
      room_ui(r);
      addPerson('me',(r.you&&r.you.name)||'Ti',(r.you&&r.you.role)||'',!!(r.you&&r.you.staff),true);
      (r.peers||[]).forEach(function(p){addPerson(p.id,p.name,p.role,p.staff);callPeer(p.id)});
      if(st.local)meter('me',st.local);
      st.meter=setInterval(tickMeter,120);
      tick();
    }).catch(function(e){
      if(st.local){st.local.getTracks().forEach(function(t){t.stop()});st.local=null}
      lobby();
      var m=e&&e.name==='NotAllowedError'?'Mikrofon je blokiran. Dozvoli ga u postavkama preglednika (ikona lokota pored adrese) ili uđi bez mikrofona.'
        :e&&e.name==='NotFoundError'?'Nije pronađen mikrofon. Možeš ući bez mikrofona.':(e&&e.message)||'Veza nije uspjela.';
      note(m,true)});
  }

  /* ---------- 3. glavni ekran sobe ---------- */
  function room_ui(r){
    root.innerHTML='<div class="vc-box big"><div class="vc-head"><div><h2>'+esc(r.title||opt.title||'Razgovor')+'</h2><small id="vcState">Povezano</small></div>'+
      '<button class="vc-btn bad" type="button" id="vcLeave">Napusti</button></div>'+
      '<div class="vc-main"><div class="vc-people" id="vcPeople"></div>'+
      '<div class="vc-chat"><div class="vc-log" id="vcLog" aria-live="polite"></div>'+
      '<form class="vc-send" id="vcSend"><input type="text" id="vcMsg" maxlength="300" placeholder="Poruka…" autocomplete="off" aria-label="Poruka"><button class="vc-btn" type="submit">Pošalji</button></form></div></div>'+
      '<div class="vc-bar">'+(st.listenOnly?'<span class="vc-muted">Slušaš bez mikrofona</span>':'<button class="vc-btn main" type="button" id="vcMute">🎙 Isključi mikrofon</button>')+
      '<span class="vc-wait" id="vcWait"></span></div><div class="vc-note" role="status"></div></div>';
    q('#vcLeave').onclick=close;
    if(!st.listenOnly)q('#vcMute').onclick=toggleMute;
    q('#vcSend').onsubmit=function(e){e.preventDefault();var i=q('#vcMsg'),t=i.value.trim();if(!t)return;i.value='';send({t:'chat',d:t})};
    q('#vcMsg').focus();
  }

  function addPerson(id,name,role,staff,me){
    st.people[id]={name:name,role:role,staff:staff,me:me,muted:false,state:me?'ok':'connecting'};drawPeople()}
  function drawPeople(){
    var box=q('#vcPeople');if(!box)return;
    var ids=Object.keys(st.people),hasStaff=false,hasOther=false;
    box.innerHTML=ids.map(function(id){var p=st.people[id];
      return '<div class="vc-p'+(p.staff?' staff':'')+'" data-id="'+esc(id)+'"><div class="vc-av">'+esc((p.name||'?').charAt(0).toUpperCase())+'</div>'+
       '<div class="vc-pn"><b>'+esc(p.name)+(p.me?' (ti)':'')+'</b><small>'+esc(p.role||'')+'</small></div>'+
       '<span class="vc-pill '+(p.me?'ok':p.state)+'">'+(p.muted?'🔇 ':'')+(p.me?'na vezi':p.state==='ok'?'povezan':p.state==='connecting'?'povezivanje…':'problem sa vezom')+'</span></div>'}).join('');
    ids.forEach(function(id){if(id!=='me')hasOther=true});
    var w=q('#vcWait');if(w)w.textContent=hasOther?'':'Čekaš da se drugi učesnik pridruži…';
  }
  function setState(id,s){if(st.people[id]){st.people[id].state=s;drawPeople()}}

  /* ---------- 4. WebRTC ---------- */
  function newPc(id){
    var pc=new RTCPeerConnection({iceServers:st.ice});
    var audio=document.createElement('audio');audio.autoplay=true;audio.setAttribute('playsinline','');audio.style.display='none';root.appendChild(audio);
    st.pcs[id]={pc:pc,audio:audio,pend:[],ready:false};
    if(st.local)st.local.getTracks().forEach(function(t){pc.addTrack(t,st.local)});
    else try{pc.addTransceiver('audio',{direction:'recvonly'})}catch(e){}
    pc.onicecandidate=function(e){if(e.candidate)send({t:'ice',to:id,d:JSON.stringify(e.candidate)})};
    pc.ontrack=function(e){var s=e.streams&&e.streams[0]||new MediaStream([e.track]);audio.srcObject=s;var p=audio.play();if(p&&p.catch)p.catch(function(){});meter(id,s)};
    pc.onconnectionstatechange=function(){var c=pc.connectionState;
      if(c==='connected')setState(id,'ok');else if(c==='failed'||c==='disconnected')setState(id,'bad');else if(c==='connecting')setState(id,'connecting');
      if(c==='failed')note('Veza sa jednim učesnikom nije uspjela (stroga mreža). Admin treba podesiti TURN server u config.lua.',true)};
    return st.pcs[id]}
  function callPeer(id){
    var e=newPc(id),pc=e.pc;
    pc.createOffer().then(function(o){return pc.setLocalDescription(o)}).then(function(){send({t:'offer',to:id,d:JSON.stringify(pc.localDescription)})}).catch(function(){setState(id,'bad')})}
  function onOffer(from,d){
    var e=st.pcs[from]||newPc(from),pc=e.pc;
    pc.setRemoteDescription(JSON.parse(d)).then(function(){e.ready=true;flushIce(e);return pc.createAnswer()})
      .then(function(a){return pc.setLocalDescription(a)}).then(function(){send({t:'answer',to:from,d:JSON.stringify(pc.localDescription)})}).catch(function(){setState(from,'bad')})}
  function onAnswer(from,d){var e=st.pcs[from];if(!e)return;e.pc.setRemoteDescription(JSON.parse(d)).then(function(){e.ready=true;flushIce(e)}).catch(function(){})}
  function onIce(from,d){var e=st.pcs[from];if(!e)e=newPc(from);var c;try{c=JSON.parse(d)}catch(x){return}
    if(e.ready)e.pc.addIceCandidate(c).catch(function(){});else e.pend.push(c)}
  function flushIce(e){e.pend.splice(0).forEach(function(c){e.pc.addIceCandidate(c).catch(function(){})})}
  function dropPc(id){var e=st.pcs[id];if(!e)return;try{e.pc.close()}catch(x){}if(e.audio)e.audio.remove();delete st.pcs[id];if(st.meters)delete st.meters[id]}

  /* ---------- 5. mjerenje glasnoce (ko prica) ---------- */
  function meter(id,stream){
    if(!st.ctx)return;st.meters=st.meters||{};
    try{var src=st.ctx.createMediaStreamSource(stream),an=st.ctx.createAnalyser();an.fftSize=256;src.connect(an);st.meters[id]={an:an,buf:new Uint8Array(an.frequencyBinCount)}}catch(e){}}
  function tickMeter(){
    if(!st.meters)return;
    Object.keys(st.meters).forEach(function(id){var m=st.meters[id];m.an.getByteFrequencyData(m.buf);var s=0;for(var i=0;i<m.buf.length;i++)s+=m.buf[i];
      var on=(s/m.buf.length)>14&&!(id==='me'&&st.muted),el=root.querySelector('.vc-p[data-id="'+id+'"]');if(el)el.classList.toggle('talk',on)})}

  function toggleMute(){
    st.muted=!st.muted;if(st.local)st.local.getAudioTracks().forEach(function(t){t.enabled=!st.muted});
    st.people.me.muted=st.muted;drawPeople();
    var b=q('#vcMute');b.textContent=st.muted?'🔇 Uključi mikrofon':'🎙 Isključi mikrofon';b.classList.toggle('on',st.muted);
    send({t:'state',d:st.muted?'muted':'live'})}

  /* ---------- 6. signalizacija (kratki polling) ---------- */
  function send(m){st.out.push(m);kick()}
  function kick(){if(st.kickT)return;st.kickT=setTimeout(function(){st.kickT=null;sync()},70)}
  function tick(){if(st.left)return;st.timer=setTimeout(function(){sync().then(tick)},650)}
  function sync(){
    if(st.left||st.syncing||!st.peer)return Promise.resolve();
    st.syncing=true;var out=st.out.splice(0,40);
    return post('voice/sync',{room:room,peer:st.peer,out:out}).then(function(r){
      st.fails=0;st.syncing=false;(r.msgs||[]).forEach(handle)
    }).catch(function(e){
      st.syncing=false;st.out=out.concat(st.out);
      if(e&&(e.status===410||e.status===401)){end(e.status===401?'Prijava je istekla.':'Razgovor je završen ili si izbačen/a iz sobe.');return}
      if(++st.fails>=6)end('Veza sa serverom je prekinuta.')})}
  function handle(m){
    switch(m.t){
      case 'join':addPerson(m.from,m.name,m.role,m.staff);sysMsg((m.name||'Netko')+' je ušao/la.');break;
      case 'leave':var p=st.people[m.from];if(p)sysMsg(p.name+' je izašao/la.');delete st.people[m.from];dropPc(m.from);drawPeople();break;
      case 'offer':onOffer(m.from,m.d);break;
      case 'answer':onAnswer(m.from,m.d);break;
      case 'ice':onIce(m.from,m.d);break;
      case 'state':if(st.people[m.from]){st.people[m.from].muted=m.d==='muted';drawPeople()}break;
      case 'chat':chatMsg(m);break;
      case 'closed':end('Razgovor je završen. Staff će ti javiti odluku.');break}}
  function chatMsg(m){var l=q('#vcLog');if(!l)return;var d=document.createElement('div');d.className='vc-m'+(m.from===st.peer?' me':'');
    d.innerHTML='<b>'+esc(m.name||'?')+'</b> '+esc(m.d);l.appendChild(d);l.scrollTop=l.scrollHeight}
  function sysMsg(t){var l=q('#vcLog');if(!l)return;var d=document.createElement('div');d.className='vc-m sys';d.textContent=t;l.appendChild(d);l.scrollTop=l.scrollHeight}

  /* ---------- 7. izlaz ---------- */
  function cleanup(){
    st.left=true;clearTimeout(st.timer);clearTimeout(st.kickT);clearInterval(st.meter);
    Object.keys(st.pcs).forEach(dropPc);
    if(st.local)st.local.getTracks().forEach(function(t){t.stop()});
    if(st.ctx&&st.ctx.close)try{st.ctx.close()}catch(e){}
    if(st.peer)post('voice/leave',{room:room,peer:st.peer}).catch(function(){})}
  function end(msg){
    cleanup();
    root.innerHTML='<div class="vc-box"><div class="vc-ico">✓</div><h2>Razgovor završen</h2><p class="vc-sub">'+esc(msg||'')+'</p><div class="vc-actions"><button class="vc-btn main" type="button" id="vcOk">Zatvori</button></div></div>';
    q('#vcOk').onclick=function(){shut()};q('#vcOk').focus()}
  function close(){cleanup();shut()}
  function shut(){root.remove();document.body.style.overflow=opt.keepScroll?'hidden':'';active=null;if(opt.onClose)opt.onClose()}
  root.addEventListener('keydown',function(e){if(e.key==='Escape'&&!st.peer){close()}});

  lobby();
}
window.BLVoice={open:open,active:function(){return !!active}};
})();
