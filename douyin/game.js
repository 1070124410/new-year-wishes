'use strict';

const createGame = require('./core.js');
const cfg = require('./config.js');
// Ephemeral rate-limit bucket only. Visitors at an event often share Wi-Fi.
const client = Array.from({length:32},()=>Math.floor(Math.random()*16).toString(16)).join('');
const canvas = tt.createCanvas();
const device = tt.getSystemInfoSync();
const width = device.windowWidth || device.screenWidth;
const height = device.windowHeight || device.screenHeight;
const dpr = Math.min(2, device.pixelRatio || 1);
const safe = device.safeArea || {};
const capsule = tt.getMenuButtonBoundingClientRect ? tt.getMenuButtonBoundingClientRect() : null;
canvas.width = Math.round(width * dpr);
canvas.height = Math.round(height * dpr);
const ctx = canvas.getContext('2d');
ctx.scale(dpr, dpr);

function request(method, body, done) {
  const options = {
    url: cfg.base + '/api/wishes',
    method,
    dataType: 'json',
    success(res) {
      const status = Number(res.statusCode);
      let payload = res.data;
      try {
        if (typeof payload === 'string') payload = JSON.parse(payload);
      } catch (_) {
        done('留言服务暂不可用');
        return;
      }
      if (status >= 200 && status < 300 && payload) done(null, payload);
      else done((payload && payload.error) || '加载失败，请再试一次');
    },
    fail() { done('暂未连上心愿墙，请稍后再试'); }
  };
  if (body) {
    options.header = {'content-type':'application/json'};
    options.data = {...body,client};
  }
  tt.request(options);
}

let input = null;
function updateKeyboard(e) {
  if (input && e && typeof e.value === 'string') input(e.value);
}
if (tt.onKeyboardInput) tt.onKeyboardInput(updateKeyboard);
if (tt.onKeyboardConfirm) tt.onKeyboardConfirm(updateKeyboard);
if (tt.onKeyboardComplete) tt.onKeyboardComplete(e => {
  updateKeyboard(e);
  input = null;
});
function shareOptions() {return {title:'来接星星，一起点亮新年心愿'};}
if (tt.showShareMenu) tt.showShareMenu({});
if (tt.onShareAppMessage) tt.onShareAppMessage(shareOptions);

const io = {
  width, height,
  top: Math.max(safe.top || 0, capsule && capsule.bottom || device.statusBarHeight || 0),
  bottom: Math.max(0, height - (safe.bottom || height)),
  get(done) {request('GET', null, done);},
  post(data, done) {request('POST', data, done);},
  write(key, value, limit, update) {
    function fail() {
      input = null;
      if(tt.showToast) tt.showToast({title:'键盘不可用，请在抖音客户端重试',icon:'none'});
    }
    if (!tt.showKeyboard || !tt.onKeyboardInput) return fail();
    input = update;
    tt.showKeyboard({
      defaultValue:value, maxLength:limit, multiple:key==='text',
      confirmType:'done', confirmHold:false, fail
    });
  },
  share(tip) {
    if (!tt.shareAppMessage) return tip('当前环境暂不支持分享');
    const opts=shareOptions();
    opts.fail=()=>tip('未完成分享');
    tt.shareAppMessage(opts);
  },
  getBest() {
    try {return Number(tt.getStorageSync('starBest')) || 0;}catch (_){return 0;}
  },
  setBest(score) {
    try {tt.setStorageSync('starBest',score);}catch (_){} // Best remains available in memory.
  }
};
if (tt.loadFont) {
  try {io.titleFont = tt.loadFont('ma.woff');}catch (_){ /* use system font */ }
}
const background = tt.createImage();
background.onload = () => {io.background = background;};
background.src = 'sky.jpg';
const app = createGame(ctx,io);

function touch(action) {
  return e => {
    const changed=e.changedTouches || e.touches || [];
    if(!changed.length && (action==='up'||action==='cancel'))app.cancel();
    for(let i=0;i<changed.length;i++) {
      const t=changed[i];
      if(action==='cancel')app.cancel(t.identifier);
      else app[action](t.clientX,t.clientY,t.identifier);
    }
  };
}
tt.onTouchStart(touch('down'));
tt.onTouchMove(touch('move'));
tt.onTouchEnd(touch('up'));
tt.onTouchCancel(touch('cancel'));
tt.onHide(app.hide);
tt.onShow(app.show);
function draw(){
  app.frame(Date.now());
  requestAnimationFrame(draw);
}
draw();
