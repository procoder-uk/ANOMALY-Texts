// Deterministic authored illustration, not sensor data or a recorded measurement.
import fs from 'node:fs/promises';
import zlib from 'node:zlib';
const w=480,h=280;
const pixels=Buffer.alloc(h*(w*3+1));
for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*(w*3+1)+1+x*3;pixels[i]=16;pixels[i+1]=16;pixels[i+2]=18;}
function point(x,y,c){if(x<0||y<0||x>=w||y>=h)return;const i=y*(w*3+1)+1+x*3;pixels.set(c,i);}
function line(x1,y1,x2,y2,c){const n=Math.max(Math.abs(x2-x1),Math.abs(y2-y1));for(let s=0;s<=n;s++)for(let d=-2;d<=2;d++)point(Math.round(x1+(x2-x1)*s/n)+d,Math.round(y1+(y2-y1)*s/n),c);}
const orange=[255,121,0],grey=[160,160,165];
line(100,210,400,210,orange);line(100,210,100,40,orange);
line(400,210,382,200,orange);line(400,210,382,220,orange);
line(100,40,90,58,orange);line(100,40,110,58,orange);
for(let x=140;x<390;x+=40)line(x,206,x,214,grey);
for(let y=80;y<200;y+=40)line(96,y,104,y,grey);
function crc(bytes){let c=0xffffffff;for(const b of bytes){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;}
function chunk(type,data){const name=Buffer.from(type),length=Buffer.alloc(4),sum=Buffer.alloc(4);length.writeUInt32BE(data.length);sum.writeUInt32BE(crc(Buffer.concat([name,data])));return Buffer.concat([length,name,data,sum]);}
const header=Buffer.alloc(13);header.writeUInt32BE(w);header.writeUInt32BE(h,4);header[8]=8;header[9]=2;
const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',zlib.deflateSync(pixels)),chunk('IEND',Buffer.alloc(0))]);
await fs.mkdir('assets/diagrams',{recursive:true});
await fs.writeFile('assets/diagrams/measurement-axes.png',png);
