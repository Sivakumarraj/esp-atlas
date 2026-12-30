let terrainCache
export function makeTerrain(canvas,anchors,w,h,light){
 const key=[w,h,light].join(':'),ctx=canvas.getContext('2d')
 if(terrainCache?.key===key){ctx.drawImage(terrainCache.bmp,0,0);return}
 const W=canvas.width,H=canvas.height,size=W*H
 const points=Object.entries(anchors).map(([id,p])=>{
  let c=p.color
  return [p.x/w*W,p.y/h*H,1/(p.rx/w*W)**2,1/(p.ry/h*H)**2,...[1,3,5].map(k=>parseInt(c.slice(k,k+2),16))]
 })
 const rand=new Float32Array(65536)
 let state=503
 for(let i=0;i<rand.length;i++){state=(Math.imul(1664525,state)+1013904223)>>>0;rand[i]=state/2147483648-1}
 function noise(x,y){
  const a=Math.floor(x),b=Math.floor(y)
  let i=(a&255)+((b&255)<<8),u=x-a,v=y-b
  u=u*u*(3-2*u);v=v*v*(3-2*v)
  return (rand[i]*(1-u)+rand[(i+1)&65535]*u)*(1-v)+(rand[(i+256)&65535]*(1-u)+rand[(i+257)&65535]*u)*v
 }
 const z=new Float32Array(size),family=new Uint8Array(size),k=8/Math.min(W,H)
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const i=y*W+x,u=x*k,v=y*k
  let a=u+.38*noise(u*.8,v*.8)+.085*noise(u*3,v*3)
  let b=v+.34*noise(u*.82+43,v*.82)+.08*noise(u*3+31,v*3)
  const rough=.28*noise(a,b)+.136*noise(a*2.2,b*2.2)+.063*noise(a*4.5,b*4.5)+.035*noise(a*9,b*9)+.014*noise(a*20,b*20)
  let best=1e5,which=0
  for(let j=0;j<points.length;j++){
   let p=points[j],r=(x-p[0])**2*p[2]+(y-p[1])**2*p[3]
   if(r<best){best=r;which=j}
  }
  family[i]=which
  z[i]=.747-Math.sqrt(best)+rough
 }
 const img=ctx.createImageData(W,H),pixels=img.data
 for(let i=0;i<size;i++){
  const d=z[i],p=points[family[i]],dx=z[i+1]||d,dy=z[i+W]||d
  const slope=Math.max(-1,Math.min(1,(dx+dy-2*d)*.19/k))
  const contour=Math.floor(d*16)!==Math.floor(dx*16)||Math.floor(d*16)!==Math.floor(dy*16)
  const sun=(slope*18+rand[i&65535]*2.3)*(light?-1:1)
  const coast=d>0&&Math.min(dx,dy)<0||d<0&&Math.max(dx,dy)>0
  const c=coast?.61:d>0?.105+d*.16+(contour?.105:0):Math.max(0,.058+d*.22)+(contour?.043:0)*Math.max(0,1+d*1.3)
  for(let j=0;j<3;j++){
   const base=light?[229,238,241][j]:[8,19,32][j]
   pixels[i*4+j]=base+(light?p[4+j]*.74-base:p[4+j]-base)*c*(light?1.24:1)+sun*(d>0?1:.23)
  }
  pixels[4*i+3]=255
 }
 ctx.putImageData(img,0,0)
 const bmp=document.createElement('canvas');bmp.width=W;bmp.height=H
 bmp.getContext('2d').drawImage(canvas,0,0)
 terrainCache={key,bmp}
}
