import * as THREE from 'three';
import { MindARThree } from 'mindar-image-three';

const params = new URLSearchParams(window.location.search);
const itemId = (params.get('id') || 'demo-hoian').replace(/[^a-zA-Z0-9_-]/g, '');
const itemBase = `./items/${itemId}`;

// DOM elements
const startOverlay = document.getElementById('startOverlay');
const startBtn = document.getElementById('startBtn');
const startThumb = document.getElementById('startThumb');
const startTitle = document.getElementById('startTitle');
const startDesc = document.getElementById('startDesc');
const startError = document.getElementById('startError');

const arContainer = document.getElementById('ar-container');
const reticle = document.getElementById('arReticle');
const reticleBox = document.getElementById('reticleBox');
const reticleTip = document.getElementById('reticleTip');
const statusDot = document.getElementById('statusDot');
const statusText = document.getElementById('statusText');

const muteBtn = document.getElementById('muteBtn');
const replayBtn = document.getElementById('replayBtn');
const fullscreenBtn = document.getElementById('fullscreenBtn');
const fsModal = document.getElementById('fsModal');
const fsVideo = document.getElementById('fsVideo');
const fsCloseBtn = document.getElementById('fsCloseBtn');

let meta = null;
let arVideo = null;
let isMuted = false;
let isFound = false;
let isRunning = false;

function showError(msg) {
  startError.textContent = msg;
  startError.className = 'status-banner error';
}

function updateMuteUi() {
  muteBtn.textContent = isMuted ? '🔇 Bật tiếng' : '🔊 Đang bật tiếng';
}

async function loadMetadata() {
  try {
    const res = await fetch(`${itemBase}/meta.json?t=${Date.now()}`);
    if (!res.ok) throw new Error(`Không tìm thấy ảnh AR "${itemId}".`);
    meta = await res.json();

    startTitle.textContent = meta.caption || meta.title || 'Ảnh AR Sống Động';
    startDesc.textContent =
      'Chạm nút bên dưới để mở camera & âm thanh, sau đó soi thẳng vào tấm ảnh Polaroid.';
    startThumb.src = `${itemBase}/${meta.photoFile || 'photo.jpg'}`;

    const aspect = meta.photoAspect || 0.75;
    reticleBox.style.aspectRatio = String(aspect);
    document.querySelector('.ar-thumb-wrap').style.aspectRatio = String(aspect);

    // Prepare hidden video element early so it buffers
    arVideo = document.createElement('video');
    arVideo.src = `${itemBase}/${meta.videoFile || 'video.mp4'}`;
    arVideo.crossOrigin = 'anonymous';
    arVideo.loop = true;
    arVideo.playsInline = true;
    arVideo.setAttribute('playsinline', '');
    arVideo.setAttribute('webkit-playsinline', '');
    arVideo.preload = 'auto';
    arVideo.load();

    fsVideo.src = arVideo.src;
    startBtn.disabled = false;
  } catch (err) {
    console.error(err);
    startTitle.textContent = 'Không tìm thấy ảnh AR';
    showError(err.message || 'Link QR không hợp lệ hoặc dữ liệu chưa được tải lên.');
    startBtn.disabled = true;
  }
}

function computeCoverUv(videoW, videoH, planeAspect) {
  if (!videoW || !videoH) return { scale: new THREE.Vector2(1, 1), offset: new THREE.Vector2(0, 0) };
  const videoAspect = videoW / videoH;
  if (videoAspect > planeAspect) {
    // Video is wider than photo -> crop left/right
    const sx = planeAspect / videoAspect;
    return {
      scale: new THREE.Vector2(sx, 1),
      offset: new THREE.Vector2((1 - sx) * 0.5, 0),
    };
  } else {
    // Video is taller than photo -> crop top/bottom
    const sy = videoAspect / planeAspect;
    return {
      scale: new THREE.Vector2(1, sy),
      offset: new THREE.Vector2(0, (1 - sy) * 0.5),
    };
  }
}

async function startAR() {
  if (isRunning || !meta || !arVideo) return;
  isRunning = true;
  startBtn.disabled = true;
  startBtn.textContent = 'Đang khởi động Camera AR...';
  startError.className = 'status-banner';

  // Unlock unmuted audio inside user gesture (critical for iOS Safari & Android Chrome)
  arVideo.muted = false;
  isMuted = false;
  try {
    await arVideo.play();
    arVideo.pause();
    arVideo.currentTime = 0;
  } catch (e) {
    // Fallback: will retry on target found (and auto-mute if browser blocks)
    console.warn('Audio pre-unlock deferred:', e);
  }
  updateMuteUi();

  try {
    const mindarThree = new MindARThree({
      container: arContainer,
      imageTargetSrc: `${itemBase}/${meta.targetFile || 'target.mind'}`,
      filterMinCF: 0.0005,
      filterBeta: 0.002,
      warmupTolerance: 3,
      missTolerance: 6,
      uiLoading: 'no',
      uiScanning: 'no',
      uiError: 'no',
    });

    const { renderer, scene, camera } = mindarThree;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const photoAspect = meta.photoAspect || 0.75; // width / height
    const planeWidth = 1.015; // slight 1.5% bleed for crisp edge coverage
    const planeHeight = planeWidth / photoAspect;

    const videoTexture = new THREE.VideoTexture(arVideo);
    videoTexture.colorSpace = THREE.SRGBColorSpace;
    videoTexture.minFilter = THREE.LinearFilter;
    videoTexture.magFilter = THREE.LinearFilter;
    videoTexture.generateMipmaps = false;

    const initialUv = computeCoverUv(
      arVideo.videoWidth || meta.videoWidth || 540,
      arVideo.videoHeight || meta.videoHeight || 720,
      photoAspect
    );

    const material = new THREE.ShaderMaterial({
      transparent: true,
      uniforms: {
        uMap: { value: videoTexture },
        uOpacity: { value: 0.0 },
        uUvScale: { value: initialUv.scale },
        uUvOffset: { value: initialUv.offset },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        uniform float uOpacity;
        uniform vec2 uUvScale;
        uniform vec2 uUvOffset;
        varying vec2 vUv;
        void main() {
          vec2 coverUv = vUv * uUvScale + uUvOffset;
          vec4 col = texture2D(uMap, coverUv);
          gl_FragColor = vec4(col.rgb, uOpacity);
        }
      `,
    });

    // Update exact cover UV once video metadata arrives
    const syncCoverUv = () => {
      if (arVideo.videoWidth && arVideo.videoHeight) {
        const uv = computeCoverUv(arVideo.videoWidth, arVideo.videoHeight, photoAspect);
        material.uniforms.uUvScale.value.copy(uv.scale);
        material.uniforms.uUvOffset.value.copy(uv.offset);
      }
    };
    arVideo.addEventListener('loadedmetadata', syncCoverUv);
    syncCoverUv();

    const geometry = new THREE.PlaneGeometry(planeWidth, planeHeight);
    const plane = new THREE.Mesh(geometry, material);

    const anchor = mindarThree.addAnchor(0);
    anchor.group.add(plane);

    let targetOpacity = 0.0;

    anchor.onTargetFound = async () => {
      isFound = true;
      targetOpacity = 1.0;
      reticle.classList.add('hidden');
      statusDot.classList.add('found');
      statusText.textContent = 'Đang phát ảnh AR';

      try {
        arVideo.muted = isMuted;
        await arVideo.play();
      } catch (err) {
        // Browser blocked unmuted playback -> fallback to muted so video still plays smoothly
        isMuted = true;
        arVideo.muted = true;
        updateMuteUi();
        arVideo.play().catch(() => {});
      }
    };

    anchor.onTargetLost = () => {
      isFound = false;
      targetOpacity = 0.0;
      arVideo.pause();
      reticle.classList.remove('hidden');
      reticleTip.textContent = 'Đưa camera soi lại vào tấm ảnh để phát tiếp';
      statusDot.classList.remove('found');
      statusText.textContent = 'Đang tìm ảnh...';
    };

    await mindarThree.start();

    // Hide start overlay once camera is live
    startOverlay.classList.add('hidden');
    statusText.textContent = 'Soi camera vào tấm ảnh';

    let lastTime = performance.now();
    renderer.setAnimationLoop((now) => {
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;

      // Smooth fade-in (~320ms)
      const cur = material.uniforms.uOpacity.value;
      const speed = targetOpacity > cur ? 3.5 : 8.0;
      material.uniforms.uOpacity.value = cur + (targetOpacity - cur) * Math.min(1, dt * speed);

      renderer.render(scene, camera);
    });
  } catch (err) {
    console.error('MindAR start error:', err);
    isRunning = false;
    startBtn.disabled = false;
    startBtn.textContent = 'Thử mở lại Camera AR';
    showError(
      'Không thể mở camera. Vui lòng cấp quyền Camera cho trình duyệt (trên iPhone hãy mở bằng Safari, trên Android mở bằng Chrome).'
    );
  }
}

startBtn.addEventListener('click', startAR);

muteBtn.addEventListener('click', () => {
  if (!arVideo) return;
  isMuted = !isMuted;
  arVideo.muted = isMuted;
  if (!isMuted && isFound) {
    arVideo.play().catch(() => {});
  }
  updateMuteUi();
});

replayBtn.addEventListener('click', () => {
  if (!arVideo) return;
  arVideo.currentTime = 0;
  if (isFound) {
    arVideo.play().catch(() => {});
  }
});

fullscreenBtn.addEventListener('click', () => {
  if (!arVideo) return;
  arVideo.pause();
  fsModal.classList.add('open');
  fsVideo.currentTime = arVideo.currentTime || 0;
  fsVideo.muted = isMuted;
  fsVideo.play().catch(() => {});
});

fsCloseBtn.addEventListener('click', () => {
  fsVideo.pause();
  fsModal.classList.remove('open');
  if (arVideo && isFound) {
    arVideo.currentTime = fsVideo.currentTime;
    arVideo.play().catch(() => {});
  }
});

loadMetadata();
