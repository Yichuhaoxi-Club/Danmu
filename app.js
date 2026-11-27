// 壹出好戏剧团 - 大屏幕端与移动端核心互动逻辑
const MQTT_BROKER = 'wss://broker.emqx.io:8084/mqtt';
const TOPIC = 'apple/ea/danmu/yichuhaoxi_2026';

const urlParams = new URLSearchParams(window.location.search);
const isMobileMode = urlParams.get('room') !== null;

let danmuCount = 0;
let selectedColor = '#FFFFFF';

// 1. 手机端模式
if (isMobileMode) {
  document.getElementById('screen-view').style.display = 'none';
  const mobileView = document.getElementById('mobile-view');
  mobileView.style.display = 'flex';

  const statusText = document.getElementById('mobile-status');
  const nameInput = document.getElementById('mobile-name');
  const msgInput = document.getElementById('mobile-msg');
  const charNum = document.getElementById('char-num');
  const sendBtn = document.getElementById('mobile-send-btn');
  const colorBtns = document.querySelectorAll('.color-btn');
  const tagBtns = document.querySelectorAll('.tag-item');
  const shareBtn = document.getElementById('share-btn');

  const client = mqtt.connect(MQTT_BROKER, {
    clientId: 'mobile_' + Math.random().toString(16).substr(2, 8),
    clean: true,
    connectTimeout: 5000,
    reconnectPeriod: 2000
  });

  client.on('connect', () => {
    statusText.innerText = '已就绪 · 直连舞台大屏幕';
  });

  client.on('error', () => {
    statusText.innerText = '正在尝试重连...';
  });

  msgInput.addEventListener('input', () => {
    charNum.innerText = msgInput.value.length;
  });

  colorBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      colorBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      selectedColor = btn.dataset.color;
    });
  });

  tagBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      msgInput.value = btn.innerText;
      charNum.innerText = msgInput.value.length;
    });
  });

  function sendDanmuMobile() {
    const text = msgInput.value.trim();
    if (!text) return;
    const name = nameInput.value.trim() || '特邀剧评官';

    const payload = JSON.stringify({
      name: name,
      text: text,
      color: selectedColor,
      time: Date.now()
    });

    client.publish(TOPIC, payload, { qos: 0 }, (err) => {
      if (!err) {
        msgInput.value = '';
        charNum.innerText = '0';
        sendBtn.innerText = '✨ 上墙成功！为舞台添彩';
        sendBtn.style.background = 'linear-gradient(135deg, #55efc4 0%, #00b894 100%)';
        setTimeout(() => {
          sendBtn.innerText = '🚀 发射到大屏幕';
          sendBtn.style.background = '';
        }, 1200);
      } else {
        alert('发送遇到网络波动，请重试');
      }
    });
  }

  sendBtn.addEventListener('click', sendDanmuMobile);
  msgInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendDanmuMobile();
    }
  });

  if (shareBtn) {
    shareBtn.addEventListener('click', () => {
      const shareText = `🎭 我正在「壹出好戏剧团」大屏幕为精彩舞台互动喝彩，快来扫码一起发射专属弹幕！🌟`;
      if (navigator.clipboard) {
        navigator.clipboard.writeText(shareText + ' ' + window.location.href);
        shareBtn.innerHTML = '<span>✅ 文案已复制，可直接发朋友圈/群聊</span>';
        setTimeout(() => {
          shareBtn.innerHTML = '<span>✨ 复制朋友圈分享文案</span>';
        }, 2000);
      } else {
        alert(shareText);
      }
    });
  }

} else {
  // 2. 大屏幕端模式
  const stage = document.getElementById('danmu-stage');
  const danmuCountEl = document.getElementById('danmu-count');
  const connCountEl = document.getElementById('conn-count');
  const qrCard = document.getElementById('qr-card');
  const toggleQrBtn = document.getElementById('toggle-qr-btn');
  const idleBanner = document.getElementById('idle-banner');
  const particlesContainer = document.getElementById('ambient-particles');

  const DEFAULT_DANMUS = [
    { name: '壹出好戏剧团', text: '欢迎来到「壹出好戏剧团」荣耀舞台！🎉', color: '#FFEAA7' },
    { name: '剧团小助手', text: '📱 扫码发射弹幕，把你的祝福与夸赞留在舞台大屏上~', color: '#74B9FF' },
    { name: '壹出好戏剧团', text: '🌟 壹出好戏，因你更精彩！期待你的精彩发声！', color: '#FF7675' },
    { name: '剧团小助手', text: '🎬 聚光灯已就位，快拿起手机扫码互动吧！✨', color: '#55EFC4' },
    { name: '壹出好戏剧团', text: '👏 欢迎大家踊跃发言，为身边的伙伴喝彩！💖', color: '#A29BFE' },
    { name: '剧团小助手', text: '前程似锦，未来可期，一路繁花！🌸', color: '#FFEAA7' },
    { name: '壹出好戏剧团', text: '🎭 台前幕后，感谢每一位伙伴的全力以赴！👏', color: '#74B9FF' },
    { name: '剧团小助手', text: '✨ 点击快捷标签或输入文字，秒速同步大屏！🚀', color: '#55EFC4' },
    { name: '壹出好戏剧团', text: '💐 每一句祝福都是最珍贵的心意，为你点赞！🌟', color: '#FF7675' }
  ];

  const userDanmuHistory = [];
  let defaultDanmuIndex = 0;
  let historyLoopIndex = 0;

  const particleIcons = ['🎭', '🎬', '✨', '🌟', '🌸', '🍿', '💬', '🎉', '💐', '👏'];
  function createAmbientParticles() {
    for (let i = 0; i < 20; i++) {
      const p = document.createElement('div');
      p.className = 'particle';
      p.innerText = particleIcons[Math.floor(Math.random() * particleIcons.length)];
      p.style.left = `${Math.random() * 96}%`;
      p.style.animationDelay = `${Math.random() * 12}s`;
      p.style.animationDuration = `${9 + Math.random() * 8}s`;
      p.style.fontSize = `${18 + Math.random() * 16}px`;
      particlesContainer.appendChild(p);
    }
  }
  createAmbientParticles();

  let mobileUrl;
  if (window.location.protocol === 'file:') {
    mobileUrl = 'https://danmu-sender.surge.sh/?room=yichuhaoxi';
  } else {
    const currentUrl = new URL(window.location.href);
    currentUrl.searchParams.set('room', 'yichuhaoxi');
    mobileUrl = currentUrl.toString();
  }

  new QRCode(document.getElementById('qrcode'), {
    text: mobileUrl,
    width: 160,
    height: 160,
    colorDark: '#120d1c',
    colorLight: '#ffffff',
    correctLevel: QRCode.CorrectLevel.H
  });

  const client = mqtt.connect(MQTT_BROKER, {
    clientId: 'screen_' + Math.random().toString(16).substr(2, 8),
    clean: true,
    connectTimeout: 5000,
    reconnectPeriod: 2000
  });

  client.on('connect', () => {
    connCountEl.innerHTML = `<span class="pulse-dot"></span><span>剧团互动通道就绪</span>`;
    client.subscribe(TOPIC);
  });

  client.on('message', (topic, message) => {
    try {
      const data = JSON.parse(message.toString());
      onReceiveRealtimeDanmu(data);
    } catch (e) {
      console.error(e);
    }
  });

  const TRACK_ROW_HEIGHT = 54;
  let trackOccupied = [];
  let lastTrackUsed = -1;

  function getAvailableTrackTop() {
    const stageHeight = stage.clientHeight || (window.innerHeight - 130);
    const totalTracks = Math.max(6, Math.floor((stageHeight - 40) / TRACK_ROW_HEIGHT));

    while (trackOccupied.length < totalTracks) {
      trackOccupied.push(0);
    }
    if (trackOccupied.length > totalTracks) {
      trackOccupied = trackOccupied.slice(0, totalTracks);
    }

    const now = Date.now();
    const freeTracks = [];
    for (let i = 0; i < totalTracks; i++) {
      if (trackOccupied[i] <= now) {
        freeTracks.push(i);
      }
    }

    let chosenTrack;
    if (freeTracks.length > 0) {
      const filtered = freeTracks.filter(t => t !== lastTrackUsed);
      const candidates = filtered.length > 0 ? filtered : freeTracks;
      chosenTrack = candidates[Math.floor(Math.random() * candidates.length)];
    } else {
      let earliestTime = Infinity;
      let bestIdx = 0;
      for (let i = 0; i < totalTracks; i++) {
        if (trackOccupied[i] < earliestTime) {
          earliestTime = trackOccupied[i];
          bestIdx = i;
        }
      }
      chosenTrack = bestIdx;
    }

    lastTrackUsed = chosenTrack;
    trackOccupied[chosenTrack] = now + 1600 + Math.random() * 800;

    const availableHeight = stageHeight - 56;
    const step = totalTracks > 1 ? availableHeight / (totalTracks - 1) : 0;
    const topPosition = 16 + chosenTrack * step;

    return topPosition;
  }

  function renderDanmu(data, isRealtime = false) {
    if (!data || !data.text) return;

    const el = document.createElement('div');
    el.className = 'danmu-item' + (isRealtime ? ' danmu-highlight' : '');
    el.style.color = data.color || '#FFFFFF';

    const nameSpan = document.createElement('span');
    nameSpan.className = 'danmu-name';
    nameSpan.innerText = data.name || '特邀剧评官';

    const textSpan = document.createElement('span');
    textSpan.innerText = data.text;

    el.appendChild(nameSpan);
    el.appendChild(textSpan);
    stage.appendChild(el);

    const topPosition = getAvailableTrackTop();
    el.style.top = `${topPosition}px`;

    const stageWidth = stage.clientWidth || window.innerWidth;
    const duration = isRealtime ? (Math.random() * 2 + 7.5) : (Math.random() * 3.5 + 8.0);

    const startX = stageWidth + 20;
    el.style.transform = `translateX(${startX}px)`;
    el.getBoundingClientRect();

    const endX = -el.offsetWidth - 120;
    el.style.transition = `transform ${duration}s linear`;
    el.style.transform = `translateX(${endX}px)`;

    setTimeout(() => {
      if (el.parentNode) {
        el.parentNode.removeChild(el);
      }
    }, duration * 1000 + 400);
  }

  function onReceiveRealtimeDanmu(data) {
    danmuCount++;
    danmuCountEl.innerText = `💬 ${danmuCount} 条精彩发声`;

    userDanmuHistory.push(data);

    if (danmuCount === 1) {
      idleBanner.innerHTML = '<span class="bounce-icon">🎉</span><span>盛宴互动进行中！扫码继续上墙</span><span class="bounce-icon">✨</span>';
    }

    renderDanmu(data, true);
  }

  function loopDanmuScheduler() {
    let nextDanmu;

    if (userDanmuHistory.length === 0) {
      nextDanmu = DEFAULT_DANMUS[defaultDanmuIndex % DEFAULT_DANMUS.length];
      defaultDanmuIndex++;
    } else {
      let defaultRate = 0;
      if (userDanmuHistory.length <= 2) {
        defaultRate = 0.15;
      } else if (userDanmuHistory.length <= 5) {
        defaultRate = 0.05;
      } else {
        defaultRate = 0;
      }

      if (Math.random() < defaultRate) {
        nextDanmu = DEFAULT_DANMUS[defaultDanmuIndex % DEFAULT_DANMUS.length];
        defaultDanmuIndex++;
      } else {
        nextDanmu = userDanmuHistory[historyLoopIndex % userDanmuHistory.length];
        historyLoopIndex++;
      }
    }

    renderDanmu(nextDanmu, false);

    const nextInterval = Math.random() * 800 + 700;
    setTimeout(loopDanmuScheduler, nextInterval);
  }

  setTimeout(() => {
    for (let k = 0; k < Math.min(3, DEFAULT_DANMUS.length); k++) {
      setTimeout(() => {
        renderDanmu(DEFAULT_DANMUS[k], k === 0);
      }, k * 350);
    }
    setTimeout(loopDanmuScheduler, 1500);
  }, 400);

  const screenName = document.getElementById('screen-input-name');
  const screenText = document.getElementById('screen-input-text');
  const screenColor = document.getElementById('screen-color');
  const screenSend = document.getElementById('screen-send-btn');

  function sendFromScreen() {
    const text = screenText.value.trim();
    if (!text) return;
    const name = screenName.value.trim() || '壹出好戏剧团';
    const color = screenColor.value;

    const payload = {
      name: name,
      text: text,
      color: color,
      time: Date.now()
    };
    client.publish(TOPIC, JSON.stringify(payload));
    screenText.value = '';
  }

  screenSend.addEventListener('click', sendFromScreen);
  screenText.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') sendFromScreen();
  });

  document.querySelectorAll('.quick-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      screenText.value = btn.dataset.text;
      screenText.focus();
    });
  });

  toggleQrBtn.addEventListener('click', () => {
    qrCard.style.display = qrCard.style.display === 'none' ? 'flex' : 'none';
  });
}