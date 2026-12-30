// Läs endast rader med spelets mörka siffror på ljus bakgrund.
// Bilden skalas till en fast bredd för att samma mått ska fungera på olika mobiler.
function marchRows(canvas,createCanvas){
  const width=canvas.width, height=canvas.height
  const pixels=canvas.getContext('2d').getImageData(0,0,width,height).data
  function dark(x,y){const i=4*(width*y+x);return pixels[i]<130&&pixels[i+1]<110&&pixels[i+2]<105}
  const rows=[]
  let start=-1
  for(let y=0;y<height;y++){
    let ink=0
    for(let x=328;x<475;x++)if(dark(x,y))ink++
    if(ink>1){if(start<0)start=y;continue}
    if(start<0)continue
    const top=start
    start=-1
    if(y-top<15||y-top>38||top<45||y+44>height)continue
    // Ett snedstreck lutar uppåt åt höger och skiljer valt antal från lagret.
    let slash=-1
    for(let x=324;x<368;x++){
      let hits=0
      for(let j=0;j<20;j++)if(dark(x-Math.round(j*.32),top+j))hits++
      if(hits>=16){slash=x;break}
    }
    if(slash<0)continue
    const mid=Math.round((top+y)/2)
    // Porträttet är mörkare än den ljusa panelen. Hoppa över summeringar i sidfoten.
    let portrait=0
    for(let x=24;x<127;x++)if(dark(x,mid))portrait++
    if(portrait<8)continue
    const read=createCanvas(450,132),ctx=read.getContext('2d')
    ctx.fillStyle='white';ctx.fillRect(0,0,450,132);ctx.fillStyle='black'
    for(let x=slash+5;x<slash+143;x++)for(let yy=top-3;yy<y+3;yy++){
      if(dark(x,yy))ctx.fillRect(15+(x-slash-5)*3,15+(yy-top)*3,3,3)
    }
    const preview=createCanvas(600,118)
    preview.getContext('2d').drawImage(canvas,0,mid-38,600,118,0,0,600,118)
    // Sparar bara en liten färgsignatur av porträtt och nivå, aldrig skärmbilden.
    const icon=createCanvas(18,16)
    icon.getContext('2d').drawImage(canvas,13,mid-33,126,108,0,0,18,16)
    const signature=Array.from(icon.getContext('2d').getImageData(0,0,18,16).data)
    rows.push({read,preview,signature,mid})
  }
  return rows
}
function parseAmount(text){
 const raw=text.trim().replace(/\s/g,'')
 return /^(\d{1,9}|\d{1,3}([.,]\d{3}){1,2})$/.test(raw)?raw.replace(/[.,]/g,''):''
}
