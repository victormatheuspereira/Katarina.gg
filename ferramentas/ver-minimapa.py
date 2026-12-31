# monta casos a partir de telas reais e confere a posição achada: python3 ver-minimapa.py <pasta com images/map1..4.png e layout.jpg>
import sys,subprocess,json,os
from PIL import Image,ImageDraw,ImageEnhance
P=sys.argv[1]; O=P+'/casos'; os.makedirs(O,exist_ok=True); r=[Image.open(f'{P}/league-of-legends-opencv/images/map{k}.png').convert('RGB') for k in (1,2,3,4)]
c={}
for k,i in enumerate(r): c[f'real{k+1}']=i
c['campeonato']=Image.open(P+'/lck-vision/docs/img/layout.jpg').convert('RGB')
W,H=r[1].size
for nome,q in (('pequeno',.75),('grande',1.6)):
    i=r[1].copy(); m=r[1].crop((1640,800,1920,1080)); n=int(280*q); i.paste(m.resize((n,n),Image.LANCZOS),(W-n,H-n)); c[nome]=i
i=r[2].copy(); m=r[2].crop((1640,800,1920,1080)); i.paste(r[2].crop((1000,300,1280,580)),(1640,800)); i.paste(m,(0,800)); c['esquerda']=i
c['mac1440']=r[1].crop((192,0,1920,1080)).resize((1440,900),Image.LANCZOS)
i=Image.new('RGB',(1470,956)); i.paste(r[3].resize((1470,827),Image.LANCZOS),(0,64)); c['faixa_preta']=i
c['escuro']=ImageEnhance.Brightness(r[0]).enhance(.55); c['colorido']=ImageEnhance.Color(r[3]).enhance(1.7)
for k,i in enumerate(r):
    j=i.copy(); j.paste(i.crop((900,200,1200,500)),(1620,780)); c[f'SEM{k+1}']=j
c['SEM_desktop']=Image.open('/home/user/arauto/prints/5-partida.png').convert('RGB'); c['SEM_menu']=Image.open('/home/user/arauto/prints/8-selecao.png').convert('RGB')
for n,i in c.items(): open(f'{O}/{n}.bgra','wb').write(i.convert('RGBA').tobytes('raw','BGRA')); i.save(f'{O}/{n}.png')
js="const {achar}=require('/home/user/arauto/src/minimapa');const fs=require('fs');const c=JSON.parse(process.argv[1]);const o={};for(const [n,w,h] of c){const b=fs.readFileSync(process.argv[2]+'/'+n+'.bgra');const t=Date.now();const r=achar(b,w,h,-1);o[n]={...r,ms:Date.now()-t}}console.log(JSON.stringify(o))"
o=json.loads(subprocess.check_output(['node','-e',js,json.dumps([[n,*i.size] for n,i in c.items()]),O]))
f=Image.new('RGB',(6*300,3*330)); k=0
for n,i in c.items():
    a=o[n]; x,y,s=a['x'],a['y'],a['lado']; print(f"{n:12} nota {a['nota']:.2f} pos {x},{y} lado {s} ({s/i.size[1]:.3f} da altura) {a['ms']} ms")
    j=i.copy(); d=ImageDraw.Draw(j); d.rectangle((x,y,x+s-1,y+s-1),outline='magenta',width=2); m=int(s*.12); z=j.crop((x-m,y-m,x+s+m,y+s+m)).resize((295,295)); ImageDraw.Draw(z).text((6,4),n,fill='yellow'); f.paste(z,((k%6)*300,(k//6)*330)); k+=1
f.save(P+'/folha.png')
