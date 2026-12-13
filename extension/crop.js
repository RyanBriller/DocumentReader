'use strict';
// Find substantial connected areas on a reduced grid; discard scanner edges and specks.
function documentRegions(rgba, width, height) {
  const step = Math.max(1, Math.ceil(Math.max(width,height)/500));
  const w=Math.ceil(width/step), h=Math.ceil(height/step), mask=new Uint8Array(w*h);
  for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
    let ink=0,total=0;
    for(let dy=0;dy<step;dy++) for(let dx=0;dx<step;dx++) {
      const px=x*step+dx,py=y*step+dy;if(px>=width||py>=height)continue;
      const i=(py*width+px)*4; total++;
      if(Math.min(rgba[i],rgba[i+1],rgba[i+2])<215)ink++;
    }
    mask[y*w+x]=ink/total>.35?1:0;
  }
  // Remove narrow, nearly page-length scanner rules before grouping document pixels.
  function removeRules(vertical) {
    const length=vertical?h:w,count=vertical?w:h,lines=[];
    for(let a=0;a<count;a++){let ink=0;for(let b=0;b<length;b++)ink+=mask[vertical?b*w+a:a*w+b];lines[a]=ink/length>.75;}
    for(let a=0;a<count;){if(!lines[a]){a++;continue;}let end=a+1;while(end<count&&lines[end])end++;
      if(end-a<=Math.max(3,Math.ceil(count*.015)))for(let c=a;c<end;c++)for(let b=0;b<length;b++)mask[vertical?b*w+c:c*w+b]=0;
      a=end;
    }
  }
  removeRules(true);removeRules(false);
  // Join nearby print/color patches without allowing isolated scanner specks to grow.
  const joined=new Uint8Array(mask.length);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    let count=0;
    for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
      const nx=x+dx,ny=y+dy;if(nx>=0&&nx<w&&ny>=0&&ny<h)count+=mask[ny*w+nx];
    }
    joined[y*w+x]=count>=5?1:0;
  }
  mask.set(joined);
  const seen=new Uint8Array(w*h), components=[];
  for(let i=0;i<mask.length;i++) {
    if(!mask[i]||seen[i])continue;
    const queue=[i];seen[i]=1;let left=w,top=h,right=0,bottom=0;
    for(let k=0;k<queue.length;k++) {
      const n=queue[k],x=n%w,y=Math.floor(n/w);left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        const nx=x+dx,ny=y+dy,j=ny*w+nx;
        if(nx>=0&&nx<w&&ny>=0&&ny<h&&mask[j]&&!seen[j]){seen[j]=1;queue.push(j);}
      }
    }
    const bw=right-left+1,bh=bottom-top+1,area=bw*bh;
    if(area>w*h*.025&&queue.length/area>.22&&bw>w*.12&&bh>h*.08&&!(bw>w*.98&&bh>h*.98))components.push({left,top,right,bottom,area});
  }
  // Rejoin vertically fragmented print within a similarly wide document.
  // A smaller neighboring ID remains separate from a larger passport.
  for(let changed=true;changed;){changed=false;
    outer:for(let i=0;i<components.length;i++)for(let j=i+1;j<components.length;j++){
      const a=components[i],b=components[j],aw=a.right-a.left+1,bw=b.right-b.left+1;
      const overlap=Math.min(a.right,b.right)-Math.max(a.left,b.left)+1;
      const gap=Math.max(a.top,b.top)-Math.min(a.bottom,b.bottom)-1;
      if(Math.min(aw,bw)/Math.max(aw,bw)>.75&&overlap/Math.min(aw,bw)>.85&&gap<=Math.max(3,h*.012)){
        components[i]={left:Math.min(a.left,b.left),right:Math.max(a.right,b.right),top:Math.min(a.top,b.top),bottom:Math.max(a.bottom,b.bottom)};
        components.splice(j,1);changed=true;break outer;
      }
    }
  }
  // Return all substantial regions in reading order, not only the largest.
  components.sort((a,b)=>a.top-b.top||a.left-b.left);
  return components.map(b=>{
    const pad=Math.max(3,Math.ceil(Math.max(b.right-b.left,b.bottom-b.top)*.02));
    const box={x:Math.max(0,(b.left-pad)*step),y:Math.max(0,(b.top-pad)*step),right:Math.min(width,(b.right+pad+1)*step),bottom:Math.min(height,(b.bottom+pad+1)*step)};
    for(const other of components){
      if(other===b)continue;
      if(Math.min(b.right,other.right)>=Math.max(b.left,other.left)){
        if(other.top>b.bottom)box.bottom=Math.min(box.bottom,Math.floor((b.bottom+1+other.top)*step/2));
        if(other.bottom<b.top)box.y=Math.max(box.y,Math.floor((other.bottom+1+b.top)*step/2));
      }
      if(Math.min(b.bottom,other.bottom)>=Math.max(b.top,other.top)){
        if(other.left>b.right)box.right=Math.min(box.right,Math.floor((b.right+1+other.left)*step/2));
        if(other.right<b.left)box.x=Math.max(box.x,Math.floor((other.right+1+b.left)*step/2));
      }
    }
    return box;
  });
}
function documentBounds(rgba,width,height){const regions=documentRegions(rgba,width,height);return regions.length===1?regions[0]:null;}
if(typeof module!=='undefined')module.exports={documentBounds,documentRegions};
