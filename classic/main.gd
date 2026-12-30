extends Node2D
const Y=Color("#ffdc18")
const R=Color("#ff5249")
const B=Color("#19e3ea")
const W=Color("#fff6e2")
const K=Color("#14121b")
const G=Color("#67f444")
const ART=preload("res://art/lobby.png")
const END=preload("res://art/final.png")
const FONT=preload("res://art/display.ttf")
const PORT=38752
const TITLES=["Quick draw","Odd one out","Dodge!","Number rush","Copy cat","Sky Steps","Chicken Heist","Hoop Rush","Vault Break","Ghost Hunt"]
const HERO=preload("res://art/home.png")
const INK=Color("#35215e")
const VIOLET=Color("#8944e4")
const INFO=["A shuffle of five arcade challenges","Jump across six safe platforms","Catch four runaway chickens","Shoot twice inside the green zone","Crack three number locks","Remember where the ghosts hid"]
var pick=5
var category=1
var library=false
var stage=[]
var ghosts=[]
var caught=[]
var misses=0
var suggestion=-1
var nick=["Mia","Leo"]

var page="home"
var buttons=[]
var clock=0.0
var since=0.0
var mode=""
var code=""
var addr=""
var manual=false
var ips=[]
var note=""
var rooms={}
var server=TCPServer.new()
var udp=PacketPeerUDP.new()
var peer:StreamPeerTCP
var buf=""
var linked=false
var last_rx=0.0
var pulse=0.0
var score=[0,0]
var me=0
var kind=-1
var rng=RandomNumberGenerator.new()
var start=0.0
var delay=0.0
var result=[-1,-1]
var target=0
var winner=-1
var progress=0
var order=[]
var x=240.0
var direction=0
var hazards=[]
var limit=0.0
var bot_time=0
var sound=true
var sfx=[]
var rematch=[false,false]
var round_id=0
var testing=""



func _ready():
	library=false
	get_tree().auto_accept_quit=false
	for ip in IP.get_local_addresses():
		if "." in ip and not ":" in ip and not ip.begins_with("127.") and not ip.begins_with("169."):
			ips.append(ip)
	for hz in [470,790,160]:
		var wav=AudioStreamWAV.new()
		wav.format=AudioStreamWAV.FORMAT_16_BITS
		wav.mix_rate=22050
		var data=PackedByteArray()
		data.resize(4400)
		for i in 2200:
			data.encode_s16(i*2,int(8400*sin(TAU*hz*i/22050.0)*(1-i/2200.0)))
		wav.data=data
		var player=AudioStreamPlayer.new()
		add_child(player)
		player.stream=wav
		sfx.append(player)
	if OS.has_feature("editor"):
		for arg in OS.get_cmdline_user_args():
			if arg.begins_with("test="): testing=arg.substr(5)
		if testing=="host":
			host()
			code="4826"
		elif testing=="join":
			code="4826"
			connect_to("127.0.0.1")
		elif testing=="practice": practice()

func beep(n=0):
	if sound: sfx[n].play()

func _notification(what):
	if what==NOTIFICATION_WM_CLOSE_REQUEST: get_tree().quit()
	if what==NOTIFICATION_WM_GO_BACK_REQUEST: home()

func show_page(p):
	page=p
	since=clock
	direction=0
	buttons.clear()
	queue_redraw()

func home(msg=""):
	if peer: peer.disconnect_from_host()
	peer=null
	server.stop()
	udp.close()
	buf=""
	linked=false
	rooms.clear()
	note=msg
	mode=""
	library=false
	suggestion=-1
	me=0
	code=""
	addr=""
	manual=false
	round_id=0
	show_page("home")

func host():
	home()
	mode="host"
	code=str(randi_range(1000,9999))
	if server.listen(PORT)!=OK:
		home("Room port busy")
		return
	udp.bind(0)
	udp.set_broadcast_enabled(true)
	show_page("room")

func practice():
	home()
	mode="bot"
	begin()

func connect_to(ip):
	peer=StreamPeerTCP.new()
	last_rx=clock
	mode="join"
	me=1
	if peer.connect_to_host(ip,PORT)!=OK:
		home("Check host address")
		return
	show_page("connecting")

func send(a):
	if peer and peer.get_status()==StreamPeerTCP.STATUS_CONNECTED:
		peer.put_data((JSON.stringify(a)+"\n").to_utf8_buffer())

func network():
	if mode=="host" and not peer:
		if clock>=pulse:
			pulse=clock+0.6
			udp.set_dest_address("255.255.255.255",PORT+1)
			udp.put_packet(("DV1:"+code).to_utf8_buffer())
		if server.is_connection_available():
			peer=server.take_connection()
			last_rx=clock
			peer.set_no_delay(true)
	if page=="join":
		for j in mini(udp.get_available_packet_count(),32):
			var msg=udp.get_packet().get_string_from_utf8()
			if msg.begins_with("DV1:") and msg.length()==8:
				rooms[msg.substr(4)]=udp.get_packet_ip()
		return
	if not peer: return
	peer.poll()
	if peer.get_status()==StreamPeerTCP.STATUS_CONNECTING and clock-last_rx<6: return
	if peer.get_status()!=StreamPeerTCP.STATUS_CONNECTED or clock-last_rx>12 or (not linked and clock-last_rx>6):
		if mode=="host" and not linked:
			peer=null
			buf=""
		else: home("Connection lost � Try again")
		return
	if mode=="join" and page=="connecting":
		peer.set_no_delay(true)
		send(["hello",code])
		show_page("checking")
	if linked and clock>=pulse:
		pulse=clock+2
		send(["ping"])
	var size=peer.get_available_bytes()
	if size>0:
		buf+=peer.get_string(mini(size,4096))
		if buf.length()>4096:
			home("Invalid room")
			return
		while "\n" in buf:
			var pos=buf.find("\n")
			var packet=JSON.parse_string(buf.left(pos))
			buf=buf.substr(pos+1)
			if packet is Array and packet.size()>0:
				receive(packet)
			if not peer: return

func receive(a):
	if not linked:
		if mode=="host" and a==["hello",code]:
			send(["ok"])
			server.stop()
			udp.close()
		elif mode=="join" and a==["ok"]: show_page("room")
		else:
			if mode=="host":
				peer.disconnect_from_host()
				peer=null
				buf=""
			else: home("Check room code")
			return
		linked=true
		if me==0: send(["choose",pick])
		beep(1)
	last_rx=clock
	match a[0]:
		"choose":
			if a.size()==2 and a[1] is float and int(a[1]) in [0,5,6,7,8,9]:
				if me==1: pick=int(a[1])
				else: suggestion=int(a[1])
		"library":
			if me==1 and linked:
				library=false
				show_page("room")
		"round":
			if me==1 and page in ["room","result","end"] and a.size()==4 and a[1] is float and a[2] is float and a[3] is float and a[1]>=0 and a[1]<TITLES.size():
				if page!="result": score=[0,0]
				round_id=int(a[3])
				setup(int(a[1]),int(a[2]))
		"time":
			if page=="play" and a.size()==3 and a[1] is float and a[1]==round_id and a[2] is float and result[1-me]<0:
				result[1-me]=clampi(int(a[2]),0,99999)
		"again":
			if page in ["end","result"] and goal() in score: rematch[1-me]=true

func goal():
	return 3 if pick>=5 else 10

func begin():
	library=false
	score=[0,0]
	kind=-1
	next_round()

func next_round():
	var n=randi_range(0,4)
	if n==kind: n=(n+1)%5
	if kind<0: n=0
	if pick>=5: n=pick
	if testing!="": n=round_id%5
	round_id+=1
	var seed_value=randi_range(1,99999999)
	send(["round",n,seed_value,round_id])
	setup(n,seed_value)

func setup(n,s):
	library=false
	kind=n
	rng.seed=s
	result=[-1,-1]
	rematch=[false,false]
	progress=0
	delay=rng.randf_range(1.1,3.5) if n==0 else 0.0
	target=rng.randi_range(0,8)
	order=[]
	hazards=[]
	x=240
	for i in 6: order.insert(rng.randi_range(0,i),i)
	for i in 5: order.append(rng.randi_range(0,3))
	for i in 21: hazards.append([rng.randf_range(28,452),i*0.32])
	limit=[2.0,4.0,7.0,6.0,5.0,9.0,10.0,10.0,12.0,7.0][kind]
	start=clock+2.1+delay
	bot_time=[randi_range(260,510),randi_range(720,1600),randi_range(2300,6900),randi_range(2300,4200),randi_range(1500,3300),rng.randi_range(2700,4900),rng.randi_range(3200,5600),rng.randi_range(2200,4400),rng.randi_range(3800,6400),rng.randi_range(2600,4900)][kind]
	stage=[]
	caught=[]
	misses=0
	for i in 6: stage.append(rng.randi_range(0,2))
	ghosts=order.slice(0,6)
	for i in 3: ghosts.insert(rng.randi_range(0,ghosts.size()),6+i)
	ghosts=ghosts.slice(0,3)
	for i in 3: stage.append([rng.randi_range(3,15),rng.randi_range(2,9),rng.randi_range(0,2)])
	show_page("play")
	beep()

func finish(value):
	if result[me]>=0: return
	result[me]=value
	send(["time",round_id,value])
	beep(2 if value==99999 else 1)
	if OS.has_feature("mobile") and sound: Input.vibrate_handheld(35)

func resolve():
	winner=-1
	if result[0]!=result[1]:
		winner=0 if (result[0]<result[1])!=(kind==2) else 1
		score[winner]+=1
	show_page("result")
	beep(1 if winner==me else 2)
	if testing!="": print("ROUND ",round_id," ",kind," ",result," ",score)

func _process(dt):
	clock=Time.get_ticks_msec()/1000.0
	network()
	var e=clock-start
	if page=="play":
		if e>=0 and result[me]<0:
			if e-dt<0: beep(1)
			if kind==2:
				var axis=Input.get_axis("ui_left","ui_right")
				x=clampf(x+(axis if axis else direction)*dt*370,30,450)
				for h in hazards:
					if Vector2(x,735).distance_to(Vector2(h[0],(e-h[1])*455-30))<46:
						finish(int(e*1000))
			if e>=limit: finish(7000 if kind==2 else 99999)
		if mode=="bot" and e*1000>=bot_time: result[1]=bot_time
		if testing!="" and e>0.1:
			if result[me]<0: finish(250+me*120)
			if mode=="bot": result[1]=450
		if not -1 in result: resolve()
		elif e>limit+5: home("Round timed out")
	elif page=="result" and clock-since>1.9:
		if goal() in score: show_page("end")
		elif me==0: next_round()
	elif page=="end" and me==0 and not false in rematch: begin()
	if testing!="":
		if linked and me==0 and page=="room": begin()
		if page=="end" and clock-since>0.4:
			print("MATCH COMPLETE ",score)
			if clock-since>0.4: get_tree().quit()
		if clock>110 or page=="home":
			print("FAILED ",note)
			get_tree().quit(1)
	queue_redraw()

func _input(ev):
	if ev is InputEventMouseButton and ev.button_index==MOUSE_BUTTON_LEFT:
		if not ev.pressed:
			direction=0
			return
		var p=get_local_mouse_position()
		for item in buttons:
			if item[0].has_point(p):
				act(item[1])
				return
		if page=="play" and kind==2 and p.y>150:
			direction=-1 if p.x<240 else 1
	if ev is InputEventKey and ev.pressed and not ev.echo:
		if ev.keycode==KEY_ESCAPE: home()
		elif page=="join":
			if ev.keycode==KEY_BACKSPACE: act("del")
			elif ev.keycode==KEY_ENTER: act("go")
			elif ev.unicode>=48 and ev.unicode<=57 or ev.unicode==46: act(char(ev.unicode))
		elif page=="play" and kind==0 and ev.keycode==KEY_SPACE: act("tap")

func act(id):
	if id is String:
		if id=="browse":
			library=true
			buttons.clear()
			return
		if id=="close":
			library=false
			buttons.clear()
			return
		if id=="swap":
			send(["library"])
			show_page("room" if linked else "home")
			library=true
			return
		if id.begins_with("tab"):
			category=int(id.right(1))
			return
		if id.begins_with("pick"):
			var choice=int(id.substr(4))
			send(["choose",choice])
			if me==0: pick=choice
			else: suggestion=choice
			library=false
			buttons.clear()
			beep(1)
			return
	if id is String and id=="exit":
		home()
		return
	if page=="play":
		if result[me]>=0: return
		var ms=int(Time.get_ticks_msec()-start*1000)
		if ms<0:
			if kind==0 and ms>=-delay*1000: finish(99999)
			return
		if ms>=limit*1000: return
		if kind>=5:
			var ok=false
			match kind:
				5: ok=id==stage[progress]
				6: ok=id==chicken(ms/1000.0)
				7: ok=absf(aim(ms/1000.0)-240)<60
				8: ok=id==stage[6+progress][2]
				9:
					if ms<1450 or id in caught: return
					ok=id in ghosts
					if ok: caught.append(id)
			if ok:
				progress+=1
				beep()
				if progress==[6,4,2,3,3][kind-5]: finish(ms+misses*700)
			else:
				misses+=1
				beep(2)
				if misses>=3: finish(99999)
			return
		if kind==0 and id=="tap": finish(ms)
		elif kind==1: finish(ms if id==target else 99999)
		elif kind in [3,4]:
			if id!=(progress if kind==3 else order[6+progress]):
				finish(99999)
				return
			progress+=1
			beep()
			if progress==(6 if kind==3 else 5): finish(ms)
		return
	beep()
	match id:
		"sound": sound=not sound
		"bot": practice()
		"host": host()
		"join":
			home()
			udp.bind(PORT+1)
			show_page("join")
		"manual":
			manual=not manual
			note=""
		"del":
			if manual: addr=addr.left(-1)
			else: code=code.left(-1)
		"go":
			if code.length()!=4: note="Enter the four digits first"
			elif manual and addr.is_valid_ip_address(): connect_to(addr)
			elif manual: note="Check the IP address"
			elif rooms.has(code): connect_to(rooms[code])
			else:
				manual=true
				note="Enter the IP shown by the host"
		"start": begin()
		"again":
			rematch[me]=true
			send(["again"])
			if mode=="bot": begin()
		_:
			note=""
			if manual and addr.length()<15: addr+=id
			elif not manual and code.length()<4 and id!=".": code+=id

func label(s,cx,cy,sz,col=K,edge=0,maxw=448):
	var size=sz
	while FONT.get_string_size(s,HORIZONTAL_ALIGNMENT_LEFT,-1,size).x>maxw and size>10: size-=1
	var w=FONT.get_string_size(s,HORIZONTAL_ALIGNMENT_LEFT,-1,size).x
	var pt=Vector2(round(cx-w/2),round(cy+(FONT.get_ascent(size)-FONT.get_descent(size))*0.5))
	if edge:
		draw_string_outline(FONT,pt+Vector2(0,edge),s,HORIZONTAL_ALIGNMENT_LEFT,-1,size,edge+2,K)
		draw_string_outline(FONT,pt,s,HORIZONTAL_ALIGNMENT_LEFT,-1,size,edge,K)
	draw_string(FONT,pt,s,HORIZONTAL_ALIGNMENT_LEFT,-1,size,col)

func box(rect,color,rad=20,shadow=5):
	var st=StyleBoxFlat.new()
	st.bg_color=color
	st.set_corner_radius_all(rad)
	st.set_border_width_all(4)
	st.border_color=K
	st.shadow_color=K
	st.shadow_size=1
	st.shadow_offset=Vector2(0,shadow)
	draw_style_box(st,rect)

func btn(id,s,cx,cy,w,h,col,sz=40):
	var rect=Rect2(cx-w/2.0,cy-h/2.0,w,h)
	box(rect,col,mini(25,int(h/3)))
	label(s,cx,cy,sz,W if col==K else K,0,w-22)
	if id!=null: buttons.append([rect,id])

func bg(color):
	draw_rect(Rect2(0,0,480,960),color)
	for j in 17:
		for i in 11:
			var r=4.0-i*0.25-j*0.16
			if r>0.4:
				var p=Vector2(i*15+(j%2)*7,j*15)
				draw_circle(p,r,Color(0,0,0,0.16))
				draw_circle(Vector2(480,960)-p,r,Color(0,0,0,0.16))

func face(pos,scale_factor,who,happy=true):
	draw_set_transform(pos,0,Vector2.ONE*scale_factor)
	if who==0:
		draw_arc(Vector2(0,-35),9,0,5.4,20,K,5,true)
		draw_circle(Vector2.ZERO,34,K)
		draw_circle(Vector2.ZERO,30,R)
	else:
		for side in [-1,1]:
			var xx=side*22
			draw_colored_polygon(PackedVector2Array([Vector2(xx,-44),Vector2(xx-13,-18),Vector2(xx+13,-18)]),K)
			draw_colored_polygon(PackedVector2Array([Vector2(xx,-35),Vector2(xx-8,-19),Vector2(xx+8,-19)]),B)
		box(Rect2(-32,-30,64,60),B,12,1)
	for side in [-1,1]:
		draw_line(Vector2(10*side,-11),Vector2(10*side,0),K,6,true)
		draw_circle(Vector2(10*side,-11),3,K)
		draw_circle(Vector2(10*side,0),3,K)
		draw_circle(Vector2(17*side,6),3,Color(0.92,0.15,0.13,0.42))
	draw_arc(Vector2(0,6 if happy else 18),9,0 if happy else PI,PI if happy else TAU,15,K,4,true)
	draw_set_transform(Vector2.ZERO,0,Vector2.ONE)

func hud():
	box(Rect2(18,38,372,68),K,32,0)
	for i in 2:
		face(Vector2(54+i*180,74),0.65,i)
		label(("Mia  " if i==0 else "Leo  ")+str(score[i]),130+i*180,73,36,W)
	btn("exit","X",433,71,58,58,W,30)

func _draw():
	if library:
		draw_library()
		return
	var bob=sin(clock*4)*5
	match page:
		"home":
			bg(Color("#e8dbff"))
			draw_texture_rect_region(HERO,Rect2(0,0,480,400),Rect2(610,125,925,675))
			label("DuoVerse",240,391,93,W,7)
			btn("browse",title_for(pick)+"   >",240,506,425,85,Y,43)
			label("Tap above to browse games",240,574,25,INK)
			btn("host","Host game",240,651,425,80,B,48)
			btn("join","Join game",240,747,425,80,R,48)
			btn("bot","Practice vs CPU",166,844,277,70,W,32)
			btn("sound","FX on" if sound else "FX off",390,844,119,70,K,24)
			label(note if note else "Local play   /   Two players",240,914,25,INK)
		"join":
			bg(Y)
			btn("exit","Back",67,64,100,53,W,25)
			label("Host IP" if manual else "Join game",240,150,82,R,5)
			label("Room "+code if manual else "Same Wi-Fi or hotspot",240,222,31)
			box(Rect2(28,260,424,92),W)
			label((addr+"_" if addr.length()<15 else addr) if manual else code.rpad(4,"-"),240,306,60,K,0,399)
			label(note if note else ("Enter host IP" if manual else "Enter room code"),240,394,27)
			for i in 12:
				var d=["1","2","3","4","5","6","7","8","9",".","0","del"][i]
				btn(d,d,100+(i%3)*140,470+int(i/3)*87,125,73,W,42)
			btn("go","Connect" if manual else "Join",240,830,410,82,B,51)
			btn("manual","Edit code" if manual else "Enter IP manually",240,914,274,45,K,23)
		"connecting","checking":
			bg(Y)
			label("Connecting...",240,440,66,W,5)
			btn("exit","Cancel",240,610,270,75,R)
		"room":
			bg(Y)
			btn("exit","Leave",75,62,115,52,W,25)
			label("You are "+("Mia" if me==0 else "Leo"),345,63,30)
			label("Room "+code,240,166,90,R,6)
			draw_texture_rect_region(ART,Rect2(0,243+bob,480,276),Rect2(1029,257,503,289))
			for i in 2:
				var cx=125+i*230
				btn(null,["Mia","Leo"][i],cx,572,200,65,W)
				label("Ready" if linked or i==0 else "Waiting...",cx,651,33)
			if linked:
				btn("browse",title_for(pick)+"  >",240,735,420,66,B,34)
				label(("Vote: "+title_for(suggestion)) if suggestion>=0 else ("First to "+str(goal()) if me==0 else "Tap to suggest a game"),240,804,25)
			else:
				label("Share the code � Same Wi-Fi",240,718,29)
				for i in mini(3,ips.size()): label("IP  "+ips[i],240,763+i*28,25)
			if mode=="host" and linked: btn("start","Start!",240,892,423,84,G,60)
			else: label("Waiting for host" if me else "Waiting for Leo...",240,892,43,W,4)
		"play": draw_play()
		"result","end":
			bg(Y)
			var final=page=="end"
			var win=score.find(goal()) if final else winner
			var name_tag=["Mia","Leo","Tie"][win]
			label(("You win!" if win==me else name_tag+" wins!") if final else ("Draw!" if win<0 else name_tag+" +1"),240,140,100,R,6)
			if final:
				for i in 48:
					draw_rect(Rect2((i*77)%480,fmod(i*141+clock*100,600),8,13),[R,B,W][i%3])
				face(Vector2(239,420+bob),3.25,win)
				label("Champion",240,239,49,W,4)
				label("Mia  "+str(score[0])+"  -  "+str(score[1])+"  Leo",240,595,60)
				if rematch[1-me]: label("Rival wants a rematch!",240,684,32)
				btn(null if rematch[me] else "again","Waiting..." if rematch[me] else "Rematch!",240,788,422,98,R,63)
				btn("exit","Home",354,900,152,58,W,32)
				if me==0: btn("swap","Change game",140,900,215,58,B,29)
			else:
				if kind==0:
					draw_texture_rect_region(END,Rect2(18,230,444,259),Rect2(6,275,500,292))
				else:
					for i in 2: face(Vector2(130+i*220,349+bob),2.35,i,i==win)
					label("Time survived" if kind==2 else TITLES[kind],240,484,38)
				for i in 2:
					btn(null,["Mia     ","Leo     "][i]+("Miss" if result[i]==99999 else str(result[i])+" ms"),240,570+i*108,424,86,[R,B][i],48)
				label(str(score[0])+"  -  "+str(score[1]),240,807,83,W,5)
				label("Match over" if goal() in score else ("Match point!" if (goal()-1) in score else "Next round..."),240,903,34)

func draw_play():
	var e=clock-start
	bg([G if e>=0 else R,Color("#c395ff"),Color("#62ceff"),Y,B,Color("#86daff"),Color("#99e98c"),Color("#ffa967"),Y,Color("#bda6ff")][kind])
	hud()
	if e < -delay:
		label(TITLES[kind],240,244,86,W,5)
		label(["Tap on green only!","Tap the sad star","Hold left or right","Tap 1 through 6","Repeat the row"] [kind] if kind<5 else INFO[kind-4],240,344,39)
		face(Vector2(240,538+sin(clock*6)*9),3,me)
		label(str(ceili(-e-delay)),240,780,158,W,7)
		return
	if result[me]>=0:
		label("Miss!" if result[me]==99999 else "Locked in!",240,290,83,W,6)
		face(Vector2(240,505),3.5,me,result[me]!=99999)
		label("Waiting for rival...",240,764,43)
		return
	if kind>=5:
		draw_bros(e)
		return
	if kind!=0:
		label(TITLES[kind],240,202,77,W,5)
		label("%.1f s"%maxf(0,limit-e),240,293,45)
	match kind:
		0:
			label("Wait..." if e<0 else "Tap now!",240,260,113,W,7)
			for i in 2: face(Vector2(142+196*i,463+sin(clock*8+i)*8),1.9,i,e>=0)
			draw_circle(Vector2(240,753),174,K)
			draw_circle(Vector2(240,723),168,W)
			draw_circle(Vector2(240,717),160,K)
			draw_circle(Vector2(240,712),151,Color("#188c46") if e>=0 else Color("#af2636"))
			draw_circle(Vector2(240,691),145,K)
			draw_circle(Vector2(240,691),138,Color("#9cff36") if e>=0 else Color("#ff7460"))
			draw_arc(Vector2(240,691),117,3.6,4.55,24,W,10,true)
			label("GO!" if e>=0 else "Wait",240,690,99,W,5)
			buttons.append([Rect2(0,125,480,835),"tap"])
		1:
			for i in 9:
				var p=Vector2(91+(i%3)*149,438+int(i/3)*165)
				var poly=PackedVector2Array()
				for j in 10:
					poly.append(p+Vector2.UP.rotated(j*PI/5)*(69 if j%2==0 else 43))
				poly.append(poly[0])
				draw_colored_polygon(poly,Y)
				draw_polyline(poly,K,6,true)
				for side in [-1,1]: draw_circle(p+Vector2(side*15,-6),6,K)
				draw_arc(p+Vector2(0,24 if i==target else 6),13,PI if i==target else 0,TAU if i==target else PI,20,K,6,true)
				buttons.append([Rect2(p-Vector2(73,78),Vector2(146,156)),i])
		2:
			for h in hazards:
				var p=Vector2(h[0],(e-h[1])*455-30)
				if p.y<200 or p.y>795: continue
				draw_line(p,p-Vector2(0,61),W,5,true)
				draw_circle(p,23,K)
				for j in 8: draw_line(p,p+Vector2.UP.rotated(j*PI/4)*29,K,5,true)
				draw_circle(p-Vector2(7,7),6,W)
			face(Vector2(x,735),0.86,me)
			draw_line(Vector2(0,773),Vector2(480,773),K,8)
			for i in 2: btn(null,["Left","Right"][i],124+i*232,866,211,112,Y if direction==2*i-1 else W,52)
		3:
			label("Next  "+str(progress+1),240,370,43)
			for i in 6:
				var k=order[i]
				btn(null if k<progress else k,str(k+1),103+i%3*137,550+int(i/3)*192,124,162,G if k<progress else W,86)
		4:
			var colors=[R,Y,G,Color("#c395ff")]
			var symbols=["A","B","C","D"]
			for i in 5:
				var k=order[6+i]
				btn(null,symbols[k],64+88*i,402,76,84,K if i<progress else colors[k],44)
			for k in 4:
				btn(k,symbols[k],137+206*(k%2),604+int(k/2)*190,182,162,colors[k],84)


func title_for(k):
	return "Panic Button" if k==0 else TITLES[k]

func draw_library():
	bg(Color("#e7dbff"))
	btn("close","Back",78,63,110,56,W,26)
	label("Pick a game",270,132,66,INK)
	for i in 3:
		btn("tab"+str(i),["All","Bros","Arcade"][i],91+149*i,222,133,58,K if category==i else W,28)
	var entries=[[0,5,6,7,8,9],[5,6,7,8,9],[0]][category]
	for i in entries.size():
		var k=entries[i]
		var r=Rect2(22,283+102*i,436,87)
		box(r,W if pick!=k else Y)
		face(Vector2(69,r.position.y+47),0.77,i%2)
		label(title_for(k),252,r.position.y+30,32,INK)
		label(INFO[maxi(0,k-4)],252,r.position.y+63,20,INK,0,307)
		label(">",428,r.position.y+43,30,INK)
		buttons.append([r,"pick"+str(k)])
	label("Vote for your favorite" if me else "Tap a game to select",240,920,28,INK)

func chicken(e):
	return (int(e/0.85)*5+target+progress*2)%9

func aim(e):
	return 240+163*sin(e*3.7+target+progress*2.5)

func draw_bros(e):
	label(TITLES[kind],240,184,68,W,5)
	label(INFO[kind-4],240,260,30,INK)
	label("%.1fs   /   %d of %d   /   %d misses"%[maxf(0,limit-e),progress,[6,4,2,3,3][kind-5],misses],240,318,27)
	match kind:
		5:
			for row in mini(4,6-progress):
				var cy=685-row*86
				for j in 3:
					var cx=95+j*145
					if stage[progress+row]==j:
						box(Rect2(cx-58,cy-15,116,41),G if row==0 else W)
						label(str(progress+row+1),cx,cy+5,24)
					else: draw_circle(Vector2(cx,cy),8,Color(0,0,0,0.2))
			for j in 3: btn(j,["Left","Mid","Right"][j],95+j*145,837,130,110,Y,32)
		6,9:
			for j in 9:
				var p=Vector2(92+j%3*148,464+int(j/3)*164)
				var hit=j in caught
				btn(j,"",p.x,p.y,132,138,G if hit else W)
				if kind==6 and j==chicken(e):
					draw_circle(p+Vector2(0,-38),16,R)
					draw_circle(p,43,K)
					draw_circle(p,39,Y)
					for side in [-1,1]: draw_circle(p+Vector2(side*16,-6),6,K)
					draw_colored_polygon([p+Vector2(-14,9),p+Vector2(14,9),p+Vector2(0,26)],R)
				elif kind==9 and ((e<1.45 and j in ghosts) or hit):
					draw_circle(p,42,VIOLET)
					for side in [-1,1]: draw_circle(p+Vector2(side*13,-5),6,W)
					draw_circle(p+Vector2(0,14),7,W)
				elif kind==9: label("?",p.x,p.y,50,VIOLET)
		7:
			draw_circle(Vector2(240,488),77,K)
			draw_circle(Vector2(240,488),70,Color("#ff703e"))
			draw_arc(Vector2(240,488),60,0,TAU,64,K,4)
			draw_line(Vector2(170,488),Vector2(310,488),K,5)
			draw_line(Vector2(240,418),Vector2(240,558),K,5)
			box(Rect2(32,625,416,64),W)
			draw_rect(Rect2(180,629,120,56),G)
			draw_circle(Vector2(aim(e),657),19,K)
			btn(0,"Shoot!",240,810,408,126,Y,67)
		8:
			var q=stage[6+progress]
			box(Rect2(42,420,396,167),INK)
			label("%d + %d"%[q[0],q[1]],240,504,84,W)
			for j in 3: btn(j,str(q[0]+q[1]+[0,stage[progress]+1,-stage[progress+3]-1][(j-q[2]+3)%3]),96+j*144,762,130,133,W,57)
