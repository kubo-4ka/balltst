const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

// ===== パラメータ =====
let restitution = 0.7;
let airDrag = 0.1;
let gMag = 800;
let initSpeed = 200;
let gravity = { x: 0, y: gMag };
let mode = 1; // デフォルト = 下方向

const wall = { x: 0, y: 0, radius: 150 };
const ball = { x: 0, y: 0, r: 12, vx: 0, vy: 0 };

// ===== UI =====
function setupSlider(id, spanId, assign) {
  const input = document.getElementById(id);
  const span = document.getElementById(spanId);
  function update() {
    assign(+input.value);
    span.textContent = input.value;
    if (id === "gravInput" && mode === 1) gravity = { x: 0, y: gMag };
    if (id === "wallInput") {
      const maxR = Math.floor(Math.min(canvas.width, canvas.height) * 0.45);
      input.max = maxR; // 上限を動的更新
      if (wall.radius > maxR) wall.radius = maxR;
    }
  }
  input.addEventListener("input", update);
  update();
}
setupSlider("restInput","restVal",v=>restitution=v);
setupSlider("airInput","airVal",v=>airDrag=v);
setupSlider("gravInput","gravVal",v=>gMag=v);
setupSlider("speedInput","speedVal",v=>initSpeed=v);
setupSlider("radInput","radVal",v=>ball.r=v);
setupSlider("wallInput","wallVal",v=>wall.radius=v);

// メニュー開閉
document.getElementById("btnMenu").addEventListener("click",()=>{
  document.getElementById("menuPanel").classList.toggle("hidden");
});

// 重力モード切替
document.querySelectorAll("input[name=gravityMode]").forEach(radio=>{
  radio.addEventListener("change", async e=>{
    if(e.target.value==="down"){
      mode = 1;
      gravity = { x: 0, y: gMag };
    } else if(e.target.value==="tilt"){
      mode = 2;
      await enableTilt();
    }
  });
});

// ボタン
document.getElementById("btnLaunch").addEventListener("click",launchBall);

// スクロール無効
document.body.addEventListener("touchmove", e => e.preventDefault(), { passive: false });

// ===== デバイス傾き =====
function handleOrientation(e) {
  if(mode!==2)return;
  const g = gMag;
  const gx = (e.gamma ?? 0)/90;
  const gy = (e.beta ?? 0)/90;
  gravity.x = gx*g;
  gravity.y = gy*g;
}
async function enableTilt(){
  if(typeof DeviceMotionEvent!=="undefined" &&
     typeof DeviceMotionEvent.requestPermission==="function"){
    try {
      const res = await DeviceMotionEvent.requestPermission();
      if(res==="granted"){
        window.addEventListener("deviceorientation", handleOrientation);
        alert("センサーが有効になりました");
      } else {
        alert("センサーの利用が拒否されました");
      }
    } catch(e){ console.error(e); }
  } else {
    window.addEventListener("deviceorientation", handleOrientation);
  }
}

// ===== リサイズ =====
function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight - document.querySelector(".ui").offsetHeight - 20;
  wall.x = canvas.width/2;
  wall.y = canvas.height/2;
  const maxR = Math.min(canvas.width, canvas.height) * 0.45;
  wall.radius = Math.min(wall.radius, maxR);
  document.getElementById("wallInput").max = Math.floor(maxR);
}
window.addEventListener("resize", resizeCanvas);
resizeCanvas();

// ===== ボール発射 =====
function launchBall(){
  ball.x=wall.x; ball.y=wall.y;
  const ang=Math.random()*Math.PI*2; // 360度
  const spd=initSpeed+(Math.random()*0.3*initSpeed);
  ball.vx=Math.cos(ang)*spd;
  ball.vy=Math.sin(ang)*spd;
}
launchBall();

// ===== 物理 =====
let last=performance.now();
function stepOnce(dt){
  ball.vx+=gravity.x*dt;
  ball.vy+=gravity.y*dt;
  const k=Math.max(0,1-airDrag*dt);
  ball.vx*=k; ball.vy*=k;
  ball.x+=ball.vx*dt;
  ball.y+=ball.vy*dt;

  const dx=ball.x-wall.x, dy=ball.y-wall.y;
  const dist=Math.hypot(dx,dy);
  if(dist+ball.r>wall.radius){
    const nx=dx/dist, ny=dy/dist;
    const vn=ball.vx*nx+ball.vy*ny;
    const tx=-ny, ty=nx;
    const vt=ball.vx*tx+ball.vy*ty;
    const vnAfter=-restitution*vn;
    const vtAfter=vt;
    ball.vx=vnAfter*nx+vtAfter*tx;
    ball.vy=vnAfter*ny+vtAfter*ty;
    const overlap=dist+ball.r-wall.radius;
    ball.x-=overlap*nx;
    ball.y-=overlap*ny;
  }
}
function update(now){
  let dt=(now-last)/1000; last=now;
  dt=Math.min(dt,0.05);
  const steps=Math.max(1,Math.ceil(dt/0.012));
  const h=dt/steps;
  for(let i=0;i<steps;i++) stepOnce(h);
}
function draw(){
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.beginPath();
  ctx.arc(wall.x,wall.y,wall.radius,0,Math.PI*2);
  ctx.strokeStyle="#fff"; ctx.lineWidth=3; ctx.stroke();
  ctx.beginPath();
  ctx.arc(ball.x,ball.y,ball.r,0,Math.PI*2);
  ctx.fillStyle="#3fd14a"; ctx.fill();
  ctx.fillStyle="#9fe3ff"; ctx.font="14px monospace";
  ctx.fillText(`mode=${mode===1?"Down":"Tilt"}`,10,20);
  ctx.fillText(`pos=(${ball.x.toFixed(1)},${ball.y.toFixed(1)})`,10,40);
  ctx.fillText(`vel=(${ball.vx.toFixed(1)},${ball.vy.toFixed(1)})`,10,60);
  ctx.fillText(`g=(${gravity.x.toFixed(1)},${gravity.y.toFixed(1)})`,10,80);
}
function loop(now){ update(now); draw(); requestAnimationFrame(loop); }
requestAnimationFrame(loop);
